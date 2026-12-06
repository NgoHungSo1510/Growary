import AsyncStorage from '@react-native-async-storage/async-storage';

export const SNAPSHOT_KEYS = {
    TODAY_PLAN: '@growary:cached_today_plan',
    LEVELS: '@growary:cached_levels',
    PENALTY_CONFIG: '@growary:cached_penalty_config',
    USER_PROFILE: '@growary:cached_user_profile',
    SHOP_DATA: '@growary:cached_shop_data',
    INVENTORY: '@growary:cached_inventory',
    BOSS_ACTIVE: '@growary:cached_boss_active',
    BOSS_COLLECTIONS: '@growary:cached_boss_collections',
    SEASON_PASS: '@growary:cached_season_pass',
    QUIZ_STATUS: '@growary:cached_quiz_status',
    QUIZ_OFFLINE_PACK: '@growary:cached_quiz_pack',
    GACHA_DATA: '@growary:cached_gacha_data',
    NOTIFICATIONS: '@growary:cached_notifications',
} as const;

export type SnapshotKey = (typeof SNAPSHOT_KEYS)[keyof typeof SNAPSHOT_KEYS];

export interface GlobalSyncState {
    isSyncing: boolean;
    isOffline: boolean;
    pendingCount: number;
    lastSyncedAt?: string;
    serverWaking?: boolean;
}

const memoryStore = new Map<string, unknown>();
const listeners = new Set<(state: GlobalSyncState) => void>();

let activeSyncUserId: string | null = null;
const pendingCurrencyDeltas = new Map<string, { coins: number; xp: number; timestamp: number }>();

let globalSyncState: GlobalSyncState = {
    isSyncing: false,
    isOffline: false,
    pendingCount: 0,
    serverWaking: false,
};

/**
 * Thiết lập userId của tài khoản đang đăng nhập để đồng bộ đúng namespace hàng đợi Offline (RV-08).
 * @param userId - ID tài khoản hiện tại hoặc null khi đăng xuất
 */
export function setActiveSyncUserId(userId: string | null): void {
    activeSyncUserId = userId;
}

/**
 * Lấy userId của tài khoản hiện tại đang hoạt động trên thiết bị.
 * @returns userId hoặc null nếu chưa đăng nhập
 */
export function getActiveSyncUserId(): string | null {
    return activeSyncUserId;
}

/**
 * Ghi nhận khoản chênh lệch tiền tệ lạc quan theo idempotencyKey (RV-01).
 */
export function recordPendingDelta(idempotencyKey: string, delta: { coins: number; xp: number }): void {
    pendingCurrencyDeltas.set(idempotencyKey, {
        coins: delta.coins,
        xp: delta.xp,
        timestamp: Date.now(),
    });
}

/**
 * Xóa khoản chênh lệch tiền tệ tạm thời sau khi action đã được server đối soát xong (RV-01).
 * @param idempotencyKey - Khóa định danh duy nhất của action trong hàng đợi
 */
export function clearPendingDelta(idempotencyKey: string): void {
    pendingCurrencyDeltas.delete(idempotencyKey);
}

/**
 * Trả về tổng chênh lệch Xu/XP đang chờ đồng bộ lên server (RV-01).
 */
export function getPendingDeltasSummary(): { coins: number; xp: number } {
    let coins = 0;
    let xp = 0;
    for (const d of pendingCurrencyDeltas.values()) {
        coins += d.coins;
        xp += d.xp;
    }
    return { coins, xp };
}

/**
 * Returns current global synchronization state.
 */
export function getGlobalSyncState(): GlobalSyncState {
    return { ...globalSyncState };
}

/**
 * Updates global sync state and notifies all subscribed components (e.g. GlobalSyncStatusBar).
 */
export function setGlobalSyncState(patch: Partial<GlobalSyncState>): void {
    globalSyncState = {
        ...globalSyncState,
        ...patch,
    };
    listeners.forEach((listener) => {
        try {
            listener({ ...globalSyncState });
        } catch {
            // ignore subscriber errors
        }
    });
}

/**
 * Subscribes a listener to synchronization state changes.
 * @returns Cleanup function to unsubscribe
 */
export function subscribeSyncStatus(listener: (state: GlobalSyncState) => void): () => void {
    listeners.add(listener);
    listener({ ...globalSyncState });
    return () => {
        listeners.delete(listener);
    };
}

/**
 * Reads snapshot from in-memory L1 cache synchronously (< 1ms).
 */
export function getCachedSnapshotSync<T>(key: string): T | null {
    const mem = memoryStore.get(key);
    return mem !== undefined ? (mem as T) : null;
}

/**
 * Reads snapshot with two-tier strategy: L1 Memory (< 1ms) -> L2 AsyncStorage (< 30ms).
 */
export async function getCachedSnapshot<T>(key: string): Promise<T | null> {
    const cachedInMemory = memoryStore.get(key);
    if (cachedInMemory !== undefined) {
        return cachedInMemory as T;
    }

    try {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
            const parsed = JSON.parse(raw) as T;
            memoryStore.set(key, parsed);
            return parsed;
        }
    } catch {
        // storage read fallback
    }

    return null;
}

/**
 * Sets snapshot in both L1 Memory and L2 AsyncStorage immediately.
 */
export async function setCachedSnapshot<T>(key: string, data: T): Promise<void> {
    memoryStore.set(key, data);
    try {
        await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch {
        // storage write fallback
    }
}

/**
 * Removes snapshot from both L1 and L2 caches.
 */
export async function removeCachedSnapshot(key: string): Promise<void> {
    memoryStore.delete(key);
    try {
        await AsyncStorage.removeItem(key);
    } catch {
        // storage remove fallback
    }
}

/**
 * Clears entire in-memory snapshot cache (useful on user logout).
 */
export function clearMemorySnapshotCache(): void {
    memoryStore.clear();
}

/**
 * Clears all persisted offline snapshots (including `SNAPSHOT_KEYS.BOSS_COLLECTIONS`
 * and `'@growary:widget_snapshot'`) from both L1 memory and L2 AsyncStorage
 * (e.g. on logout, token invalidation, or account switch).
 */
export async function clearAllOfflineSnapshots(): Promise<void> {
    clearMemorySnapshotCache();
    pendingCurrencyDeltas.clear();
    const keysToRemove = [...Object.values(SNAPSHOT_KEYS), '@growary:widget_snapshot'];
    await Promise.all(
        keysToRemove.map((key) =>
            AsyncStorage.removeItem(key).catch(() => undefined)
        )
    );
}

