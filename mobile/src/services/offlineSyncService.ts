import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { apiService } from './api';
import { getOfflineTaskQueue, clearOfflineTaskQueue } from '../utils/offlineQueue';
import { syncWidgetSnapshot } from '../utils/widgetSnapshot';
import {
    setCachedSnapshot,
    getCachedSnapshot,
    getActiveSyncUserId,
    clearPendingDelta,
    SNAPSHOT_KEYS,
    setGlobalSyncState,
} from './offlineSnapshotStore';
import type {
    DailyPlan,
    InventoryItem,
    OfflineQueueItem,
    OfflineActionType,
    User,
    Voucher,
} from '../types';

const OFFLINE_BATCH_QUEUE_KEY = '@growary:offline_batch_queue_v263';

function resolveUserId(userId?: string): string | undefined {
    return userId || getActiveSyncUserId() || undefined;
}

function getBatchQueueKey(userId?: string): string {
    const resolved = resolveUserId(userId);
    return resolved
        ? `@growary:offline_batch_queue_v263_${resolved}`
        : OFFLINE_BATCH_QUEUE_KEY;
}

/**
 * Generates a unique idempotency key shared across online attempts and offline sync batches.
 */
export function generateIdempotencyKey(): string {
    return `idem_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

/**
 * Đọc danh sách hành động Offline đang nằm trong hàng đợi cục bộ trên thiết bị.
 * Tự động gộp các action ở khóa theo userId, khóa legacy v263 và legacy offlineTaskQueue.
 * @returns Danh sách OfflineQueueItem theo thứ tự thời gian
 */
export async function getOfflineQueue(userId?: string): Promise<OfflineQueueItem[]> {
    try {
        const resolved = resolveUserId(userId);
        const key = getBatchQueueKey(resolved);
        const raw = await AsyncStorage.getItem(key);
        const list: OfflineQueueItem[] = raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];

        // Gộp thêm item ở khóa không hậu tố (legacy) nếu đang dùng khóa theo userId
        if (resolved && key !== OFFLINE_BATCH_QUEUE_KEY) {
            const legacyBatchRaw = await AsyncStorage.getItem(OFFLINE_BATCH_QUEUE_KEY);
            const legacyBatch: OfflineQueueItem[] = legacyBatchRaw
                ? (JSON.parse(legacyBatchRaw) as OfflineQueueItem[])
                : [];
            for (const item of legacyBatch) {
                if (!list.some((q) => q.idempotencyKey === item.idempotencyKey)) {
                    list.push(item);
                }
            }
        }

        // Gộp thêm các item từ legacy offlineTaskQueue (nếu có) để đồng bộ trong 1 batch
        const legacyTasks = await getOfflineTaskQueue();
        if (legacyTasks.length > 0) {
            for (const item of legacyTasks) {
                if (!list.some((q) => q.idempotencyKey === item.id)) {
                    list.push({
                        idempotencyKey: item.id,
                        type: item.isCompleted ? 'COMPLETE_TASK' : 'UNCOMPLETE_TASK',
                        clientTimestamp: item.queuedAt,
                        payload: {
                            planId: item.planId,
                            taskIndex: item.taskIndex,
                            proofImageUrl: item.proofImageUrl,
                            proofImageBase64: item.proofImageBase64,
                        },
                    });
                }
            }
        }

        return list;
    } catch {
        return [];
    }
}

/**
 * Lưu danh sách hàng đợi Offline xuống AsyncStorage.
 */
async function saveOfflineQueue(queue: OfflineQueueItem[], userId?: string): Promise<void> {
    try {
        const resolved = resolveUserId(userId);
        const key = getBatchQueueKey(resolved);
        await AsyncStorage.setItem(key, JSON.stringify(queue));
        if (resolved && key !== OFFLINE_BATCH_QUEUE_KEY) {
            await AsyncStorage.removeItem(OFFLINE_BATCH_QUEUE_KEY).catch(() => {});
        }
        setGlobalSyncState({ pendingCount: queue.length });
    } catch {
        // ignore storage error
    }
}

/**
 * Đưa một hành động vào hàng đợi Offline khi máy chủ ngủ đông.
 */
export async function enqueueOfflineAction(
    params: {
        type: OfflineActionType;
        payload: Record<string, unknown>;
        idempotencyKey?: string;
        userId?: string;
    },
    userIdArg?: string
): Promise<OfflineQueueItem> {
    const resolvedUserId = params.userId ?? userIdArg;
    const queue = await getOfflineQueue(resolvedUserId);
    const item: OfflineQueueItem = {
        idempotencyKey: params.idempotencyKey || generateIdempotencyKey(),
        type: params.type,
        payload: params.payload,
        clientTimestamp: new Date().toISOString(),
        retries: 0,
    };
    queue.push(item);
    await saveOfflineQueue(queue, resolvedUserId);
    return item;
}

/**
 * Áp dụng cập nhật lạc quan (Optimistic UI) lên DailyPlan trên máy khi hoàn thành task lúc Offline.
 */
export function applyOptimisticTaskToggle(
    plan: DailyPlan,
    taskIndex: number,
    isCompleted: boolean
): DailyPlan {
    const nextTasks = [...plan.tasks];
    if (nextTasks[taskIndex]) {
        nextTasks[taskIndex] = {
            ...nextTasks[taskIndex],
            isCompleted,
            completedAt: isCompleted ? new Date().toISOString() : undefined,
        };
    }
    return { ...plan, tasks: nextTasks };
}

/**
 * Hoàn lại 100% xu, vé giảm giá/freeship và xóa voucher tạm OFFLINE-XXXX khi đơn hàng offline bị từ chối (RV-02 / RV-13).
 */
async function handleShopRejectionRefund(action: OfflineQueueItem, reason?: string): Promise<void> {
    try {
        const cost = Number(action.payload.cost || 0);
        if (cost > 0) {
            const user = await getCachedSnapshot<User>(SNAPSHOT_KEYS.USER_PROFILE);
            if (user) {
                const refundedUser: User = { ...user, coins: (user.coins || 0) + cost };
                await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, refundedUser);
                await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(refundedUser)).catch(() => {});
            }
        }

        const invSnap = await getCachedSnapshot<{
            inventory?: InventoryItem[];
            vouchers?: Voucher[];
            vipStatus?: unknown;
        }>(SNAPSHOT_KEYS.INVENTORY);

        if (invSnap) {
            const nextInventory = Array.isArray(invSnap.inventory) ? [...invSnap.inventory] : [];
            const nextVouchers = Array.isArray(invSnap.vouchers) ? [...invSnap.vouchers] : [];
            const offlineCode = typeof action.payload.offlineVoucherCode === 'string' ? action.payload.offlineVoucherCode : undefined;
            const filteredVouchers = offlineCode ? nextVouchers.filter((v) => v.code !== offlineCode) : nextVouchers;
            const usedCoupons = Array.isArray(action.payload.usedCoupons)
                ? (action.payload.usedCoupons as { type?: string; label?: string }[])
                : [];
            for (const c of usedCoupons) {
                if (!c?.type) continue;
                const existingIdx = nextInventory.findIndex(
                    (it) => it.itemType === 'special_item' && it.rewardForm === 'full' && it.specialItem?.type === c.type
                );
                if (existingIdx !== -1) {
                    nextInventory[existingIdx] = { ...nextInventory[existingIdx], quantity: (nextInventory[existingIdx].quantity || 0) + 1 };
                } else {
                    nextInventory.push({
                        id: `refund_coupon_${c.type}_${Date.now()}`,
                        itemType: 'special_item',
                        rewardForm: 'full',
                        quantity: 1,
                        displayName: c.label || c.type,
                        color: '#F59E0B',
                        canExchange: false,
                        lastUpdated: new Date().toISOString(),
                        specialItem: {
                            _id: `refund_${c.type}`,
                            type: c.type,
                            name: c.label || c.type,
                            description: 'Hoàn trả từ đơn hàng offline bị từ chối',
                            icon: 'confirmation-number',
                            color: '#F59E0B',
                            requiredFragments: 1,
                        },
                    });
                }
            }
            await setCachedSnapshot(SNAPSHOT_KEYS.INVENTORY, { ...invSnap, inventory: nextInventory, vouchers: filteredVouchers });
        }

        Alert.alert(
            'Hoàn trả đơn hàng Offline',
            reason || 'Vật phẩm vừa hết hàng khi đồng bộ — Đã hoàn lại 100% Xu và Vé giảm giá.'
        );
    } catch {
        // ignore refund error
    }
}

export interface FlushOfflineResult {
    syncedCount: number;
    remainingCount: number;
    latestPlan?: DailyPlan;
}

let activeFlushPromise: Promise<FlushOfflineResult> | null = null;
let pendingReflush = false;
let pendingReflushUserId: string | undefined;

/**
 * Đẩy toàn bộ hàng đợi Offline lên endpoint batch `POST /api/plans/offline-sync` khi máy chủ thức dậy.
 * Bảo vệ bằng single-flight mutex (nếu có yêu cầu mới đến khi đang flush sẽ tự chạy thêm 1 lượt nối tiếp).
 */
export function flushOfflineQueue(userId?: string): Promise<FlushOfflineResult> {
    if (activeFlushPromise) {
        pendingReflush = true;
        if (userId !== undefined) pendingReflushUserId = userId;
        return activeFlushPromise;
    }

    const run = async (): Promise<FlushOfflineResult> => {
        let currentUserId = userId;
        let totalSynced = 0;
        let lastResult: FlushOfflineResult = { syncedCount: 0, remainingCount: 0 };
        try {
            while (true) {
                pendingReflush = false;
                pendingReflushUserId = undefined;
                const res = await executeSingleFlush(currentUserId);
                totalSynced += res.syncedCount;
                lastResult = {
                    syncedCount: totalSynced,
                    remainingCount: res.remainingCount,
                    latestPlan: res.latestPlan ?? lastResult.latestPlan,
                };
                if (!pendingReflush || (res.syncedCount === 0 && res.remainingCount > 0)) break;
                currentUserId = pendingReflushUserId ?? currentUserId;
            }
            return lastResult;
        } finally {
            activeFlushPromise = null;
            pendingReflush = false;
            pendingReflushUserId = undefined;
        }
    };

    activeFlushPromise = run();
    return activeFlushPromise;
}

async function executeSingleFlush(userId?: string): Promise<FlushOfflineResult> {
    const queue = await getOfflineQueue(userId);
    if (queue.length === 0) {
        setGlobalSyncState({ isSyncing: false, pendingCount: 0 });
        return { syncedCount: 0, remainingCount: 0 };
    }

    setGlobalSyncState({ isSyncing: true, pendingCount: queue.length });

    const batchToProcess = queue.slice(0, 50);
    const preparedActions: OfflineQueueItem[] = [];
    const uploadedProofKeys: string[] = [];

    for (const item of batchToProcess) {
        const clonedPayload = { ...item.payload };
        const proofStorageKey =
            typeof clonedPayload.proofStorageKey === 'string' && clonedPayload.proofStorageKey.length > 0
                ? clonedPayload.proofStorageKey
                : undefined;

        if (!clonedPayload.proofImageUrl) {
            let base64ToUpload =
                typeof clonedPayload.proofImageBase64 === 'string' && clonedPayload.proofImageBase64.length > 0
                    ? clonedPayload.proofImageBase64
                    : undefined;

            if (!base64ToUpload && proofStorageKey) {
                try {
                    const stored = await AsyncStorage.getItem(proofStorageKey);
                    if (stored) base64ToUpload = stored;
                } catch {
                    // Storage read failed — proceed with timestamp-only confirmation
                }
            }

            if (base64ToUpload) {
                try {
                    const uploadRes = await apiService.uploadProofImage(base64ToUpload);
                    if (uploadRes?.url) {
                        clonedPayload.proofImageUrl = uploadRes.url;
                        if (proofStorageKey) uploadedProofKeys.push(proofStorageKey);
                    }
                } catch {
                    // Proceed without image so task completion timestamp is never blocked
                }
            }
        }

        delete clonedPayload.proofImageBase64;
        delete clonedPayload.proofStorageKey;

        preparedActions.push({
            ...item,
            payload: clonedPayload,
        });
    }

    try {
        const res = await apiService.post<{
            results: { idempotencyKey: string; status: string; reason?: string }[];
            latestPlan?: DailyPlan;
            user?: User;
        }>('/plans/offline-sync', {
            actions: preparedActions,
        }, 35000);

        const resultMap = new Map(
            (res.results || []).map((r) => [r.idempotencyKey, r])
        );

        // RV-02: Per-item reconciliation
        const remainingQueue: OfflineQueueItem[] = [];
        let appliedCount = 0;

        for (const item of queue) {
            const result = resultMap.get(item.idempotencyKey);
            if (!result) {
                // Chưa được server xử lý trong batch này => giữ lại
                remainingQueue.push(item);
            } else if (result.status === 'applied' || result.status === 'duplicate_skipped') {
                appliedCount += 1;
                clearPendingDelta(item.idempotencyKey);
            } else if (result.status === 'rejected') {
                clearPendingDelta(item.idempotencyKey);
                // Bị reject do hết hàng hoặc lỗi logic => xử lý hoàn tiền + coupon + xóa voucher tạm nếu là shop
                if (item.type === 'PURCHASE_REWARD') {
                    await handleShopRejectionRefund(item, result.reason);
                }
            }
        }

        await saveOfflineQueue(remainingQueue, userId);
        await clearOfflineTaskQueue();

        // Clean up stored proof images for synced/settled actions (RV-07)
        for (const proofKey of uploadedProofKeys) {
            await AsyncStorage.removeItem(proofKey).catch(() => {});
        }
        for (const item of queue) {
            const resItem = resultMap.get(item.idempotencyKey);
            const storedKey = item.payload?.proofStorageKey;
            if (resItem && typeof storedKey === 'string' && storedKey.length > 0) {
                await AsyncStorage.removeItem(storedKey).catch(() => {});
            }
        }

        if (res.latestPlan) {
            await setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, res.latestPlan);
            await syncWidgetSnapshot(res.latestPlan, res.user ?? null, remainingQueue.length);
        }
        if (res.user) {
            await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, res.user);
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(res.user)).catch(() => {});
        }

        setGlobalSyncState({ isSyncing: false, pendingCount: remainingQueue.length, lastSyncedAt: new Date().toISOString() });
        return { syncedCount: appliedCount, remainingCount: remainingQueue.length, latestPlan: res.latestPlan };
    } catch {
        setGlobalSyncState({ isSyncing: false, isOffline: true, pendingCount: queue.length });
        return { syncedCount: 0, remainingCount: queue.length };
    }
}
