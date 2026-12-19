import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import * as SecureStore from '../utils/storage';
import Constants from 'expo-constants';
import { DailyPlan, GrantedRewards, Journal, OpenMysteryBoxResult, User, Voucher } from '../types';
import type {
    AccountNotificationItem,
    AvatarFrameConversionRewardDTO,
    AvatarFrameDTO,
    AvatarFrameDuplicateConfigDTO,
    AvatarFrameRarity,
    BossCollectionWithProgress,
    EquipAvatarFramePayload,
    PassTrackType,
    SeasonPassActionResponse,
    SeasonPassDTO,
    SeasonPassLeaderboardResponse,
    SeasonPassMyProgressResponse,
} from '@shared';
import {
    isNetworkOrServerSleepError,
    isServerReachable,
    setServerReachable,
    wakeServerInBackground,
} from './serverReachability';
import { setGlobalSyncState } from './offlineSnapshotStore';
import { flushOfflineQueue } from './offlineSyncService';
import { isHardTimeoutOrAbortError, runWithHardTimeout } from './hardTimeout';

const RENDER_API_URL = 'https://growary-backend-vb86.onrender.com/api';

const getApiUrl = (): string => {
    const extraUrl =
        typeof Constants.expoConfig?.extra?.apiUrl === 'string'
            ? Constants.expoConfig.extra.apiUrl
            : undefined;
    return process.env.EXPO_PUBLIC_API_URL ?? extraUrl ?? RENDER_API_URL;
};

const API_URL = getApiUrl();

type ClaimCollectionResponse = {
    success: boolean;
    ticketsGranted: number;
    frameReward?: AvatarFrameDTO | null;
    duplicateConversion?: {
        frameName: string;
        rarity: AvatarFrameRarity;
        reward: AvatarFrameConversionRewardDTO;
    } | null;
};

type AvatarFramesResponse = {
    frames: AvatarFrameDTO[];
    unlockedFrameIds: string[];
    equippedFrameId: string | null;
    duplicateConfig: AvatarFrameDuplicateConfigDTO;
};

type RescueStreakResponse = {
    message: string;
    currentStreak: number;
    coinsSpent: number;
    remainingCoins: number;
};

class ApiService {
    private api: AxiosInstance;

    constructor() {
        this.api = axios.create({
            baseURL: API_URL,
            timeout: 35000,
            headers: { 'Content-Type': 'application/json' },
        });

        // Add auth token & RV-09 3-tier timeout (GET=35s, writes=5s/2.5s unless caller sets explicit timeout or AbortSignal)
        this.api.interceptors.request.use(
            async (config) => {
                const method = (config.method || 'get').toLowerCase();
                const isRead = method === 'get' || method === 'head';
                const hasCustomTimeout = config.timeout !== undefined && config.timeout !== 35000;
                if (!isRead && !config.signal && !hasCustomTimeout) {
                    config.timeout = isServerReachable() ? 5000 : 2500;
                }
                const token = await SecureStore.getItemAsync('authToken');
                if (token) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => Promise.reject(error)
        );

        // Handle response errors & automatic server wake on sleep
        this.api.interceptors.response.use(
            (response) => {
                if (!isServerReachable()) {
                    setServerReachable(true);
                    setGlobalSyncState({ isOffline: false });
                }
                return response;
            },
            (error: AxiosError<{ code?: string }>) => {
                if (isNetworkOrServerSleepError(error)) {
                    this.markOfflineAndWake();
                }
                const errCode = error.response?.data?.code;
                if (error.response?.status === 401 && errCode === 'TOKEN_INVALID') {
                    SecureStore.deleteItemAsync('authToken');
                }
                return Promise.reject(error);
            }
        );
    }

    private markOfflineAndWake(): void {
        setServerReachable(false);
        setGlobalSyncState({ isOffline: true });
        wakeServerInBackground(
            () => axios.get(`${API_URL}/health`, { timeout: 60000 }),
            async () => {
                await flushOfflineQueue();
            }
        );
    }

    /**
     * Executes a non-GET write request under a JS-level hard AbortController timeout
     * so stalled Android sockets never hang past the deadline.
     */
    private async writeRequest<T>(
        method: 'post' | 'patch' | 'put' | 'delete',
        path: string,
        data?: unknown,
        config?: AxiosRequestConfig
    ): Promise<T> {
        if (config?.signal) {
            const response = await this.api.request<T>({ ...config, method, url: path, data });
            return response.data;
        }
        const hardTimeoutMs = config?.timeout ?? (isServerReachable() ? 8000 : 3000);
        try {
            return await runWithHardTimeout(async (signal) => {
                const response = await this.api.request<T>({
                    ...config,
                    method,
                    url: path,
                    data,
                    timeout: hardTimeoutMs,
                    signal,
                });
                return response.data;
            }, hardTimeoutMs);
        } catch (error: unknown) {
            if (isHardTimeoutOrAbortError(error)) {
                this.markOfflineAndWake();
            }
            throw error;
        }
    }

    // ============ GENERIC ============
    async get<T = any>(path: string, params?: Record<string, unknown>): Promise<T> {
        const response = await this.api.get<T>(path, { params });
        return response.data;
    }

    async post<T = any>(path: string, data?: unknown, timeout?: number): Promise<T> {
        return this.writeRequest<T>('post', path, data, timeout ? { timeout } : undefined);
    }

    // ============ AUTH ============
    async register(username: string, email: string, password: string): Promise<{ token?: string; user: User }> {
        const data = await this.writeRequest<{ token?: string; user: User }>(
            'post',
            '/auth/register',
            { username, email, password },
            { timeout: 35000 }
        );
        if (data.token) await SecureStore.setItemAsync('authToken', data.token);
        return data;
    }

    async login(email: string, password: string): Promise<{ token?: string; user: User }> {
        const data = await this.writeRequest<{ token?: string; user: User }>(
            'post',
            '/auth/login',
            { email, password },
            { timeout: 35000 }
        );
        if (data.token) await SecureStore.setItemAsync('authToken', data.token);
        return data;
    }

    async logout() {
        await SecureStore.deleteItemAsync('authToken');
    }

    getProfile() { return this.get('/auth/me'); }

    async sessionHeartbeat(): Promise<{ token?: string; user: User }> {
        const data = await this.writeRequest<{ token?: string; user: User }>(
            'post',
            '/auth/session/heartbeat',
            {}
        );
        if (data.token) await SecureStore.setItemAsync('authToken', data.token);
        return data;
    }

    updateProfile(data: {
        username?: string;
        email?: string;
        currentPassword?: string;
        newPassword?: string;
        avatar?: string;
    }) { return this.writeRequest('put', '/auth/me', data); }

    clearPendingPenalties() { return this.writeRequest('delete', '/auth/me/penalties'); }

    // ============ NOTIFICATIONS ============
    getNotifications(
        page = 1,
        limit = 20,
        type?: AccountNotificationItem['type'] | string
    ): Promise<{ notifications: AccountNotificationItem[]; totalPages: number; currentPage: number }> {
        return this.get('/notifications', { page, limit, ...(type ? { type } : {}) });
    }

    markNotificationAsRead(id: string): Promise<{ notification: AccountNotificationItem }> {
        return this.writeRequest('patch', `/notifications/${id}/read`);
    }

    markAllNotificationsAsRead(): Promise<{ success: boolean }> {
        return this.writeRequest('post', '/notifications/read-all');
    }

    getUnreadNotificationCount(): Promise<{ count: number }> {
        return this.get('/notifications/unread-count');
    }

    // ============ TASKS ============
    getTaskTemplates() { return this.get('/tasks'); }

    createTaskTemplate(data: { title: string; description?: string; pointsReward?: number; category?: string }) {
        return this.writeRequest('post', '/tasks', data);
    }

    // ============ DAILY PLANS ============
    getPenaltyConfig() { return this.get('/plans/penalty-config'); }
    getTodayPlan() { return this.get('/plans/today'); }
    getTomorrowPlan() { return this.get('/plans/tomorrow'); }

    addTaskToPlan(
        planId: string,
        data: {
            templateId?: string;
            customTitle?: string;
            scheduledTime?: string;
            durationMinutes?: number;
            description?: string;
            category?: string;
        }
    ): Promise<{ plan: DailyPlan }> { return this.writeRequest('post', `/plans/${planId}/tasks`, data); }

    /**
     * Marks a task completed/uncompleted on the backend, forwarding optional idempotencyKey and AbortSignal.
     */
    async completeTask(
        planId: string,
        taskIndex: number,
        isCompleted: boolean,
        proofImageUrl?: string,
        options?: { idempotencyKey?: string; signal?: AbortSignal; timeout?: number }
    ): Promise<{ plan: DailyPlan; grantedRewards?: GrantedRewards; alreadyProcessed?: boolean }> {
        const body: { isCompleted: boolean; proofImageUrl?: string; idempotencyKey?: string } = {
            isCompleted,
            proofImageUrl,
            ...(options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : {}),
        };
        return this.writeRequest('patch', `/plans/${planId}/tasks/${taskIndex}/complete`, body, {
            signal: options?.signal,
            timeout: options?.timeout,
        });
    }

    /**
     * Uploads a base64 proof image with a hard JS timeout (default 8000ms standalone or caller's shared signal).
     */
    async uploadProofImage(
        base64Image: string,
        options?: { signal?: AbortSignal; timeout?: number }
    ): Promise<{ url?: string }> {
        const timeoutMs = options?.timeout ?? (isServerReachable() ? 8000 : 2500);
        return this.writeRequest('post', '/upload/proof', { image: base64Image }, {
            signal: options?.signal,
            timeout: timeoutMs,
        });
    }

    /**
     * Option B: Completes a task (plus optional proof upload) inside a strict 2000ms wall-clock
     * AbortController deadline. On timeout, abort, or network/5xx failure, marks offline, wakes
     * the server in background, and returns `{ offlineQueued: true, taskIndex }`.
     */
    async completeTaskWithProofOfflineSafe(
        planId: string,
        taskIndex: number,
        base64Image?: string,
        options?: { idempotencyKey?: string; deadlineMs?: number }
    ): Promise<{
        plan?: DailyPlan;
        grantedRewards?: GrantedRewards;
        offlineQueued: boolean;
        taskIndex: number;
    }> {
        const deadlineMs = options?.deadlineMs ?? 2000;
        try {
            return await runWithHardTimeout(async (signal) => {
                let proofUrl: string | undefined;
                if (base64Image) {
                    const uploadRes = await this.uploadProofImage(base64Image, {
                        signal,
                        timeout: deadlineMs,
                    });
                    proofUrl = uploadRes?.url;
                }
                const res = await this.completeTask(planId, taskIndex, true, proofUrl, {
                    idempotencyKey: options?.idempotencyKey,
                    signal,
                    timeout: deadlineMs,
                });
                return {
                    plan: res.plan,
                    grantedRewards: res.grantedRewards,
                    offlineQueued: false,
                    taskIndex,
                };
            }, deadlineMs);
        } catch (error: unknown) {
            const isAxios = axios.isAxiosError(error);
            const status = isAxios ? error.response?.status : undefined;
            const isNetworkOrServerDown =
                isHardTimeoutOrAbortError(error) ||
                !isAxios ||
                !error.response ||
                status === 502 ||
                status === 503 ||
                status === 504 ||
                error.code === 'ECONNABORTED' ||
                error.code === 'ERR_CANCELED' ||
                Boolean(error.message && error.message.includes('Network Error'));

            if (isNetworkOrServerDown) {
                this.markOfflineAndWake();
                return { offlineQueued: true, taskIndex };
            }
            throw error;
        }
    }

    // --- INVENTORY & FRAGMENTS ---
    getInventory() { return this.get('/rewards/inventory'); }
    openMysteryBox(boxId: string): Promise<OpenMysteryBoxResult> { return this.writeRequest('post', '/rewards/inventory/open-box', { boxId }); }
    exchangeFragment(specialItemId: string): Promise<{ message?: string }> { return this.writeRequest('post', '/rewards/inventory/exchange-fragment', { specialItemId }); }
    useItem(specialItemId: string): Promise<{ message?: string }> { return this.writeRequest('post', '/rewards/inventory/use-item', { specialItemId }); }
    updateTaskDetails(planId: string, taskIndex: number, data: { scheduledTime?: string; durationMinutes?: number; customTitle?: string }): Promise<{ plan: DailyPlan }> {
        return this.writeRequest('patch', `/plans/${planId}/tasks/${taskIndex}`, data);
    }
    removeTaskFromPlan(planId: string, taskIndex: number): Promise<{ plan: DailyPlan }> { return this.writeRequest('delete', `/plans/${planId}/tasks/${taskIndex}`); }
    reorderTasks(planId: string, taskOrder: number[]): Promise<{ plan: DailyPlan }> { return this.writeRequest('patch', `/plans/${planId}/reorder`, { taskOrder }); }
    getCompletedHistory(days = 30) { return this.get(`/plans/history?days=${days}`); }

    // ============ JOURNALS ============
    getJournals(page = 1, limit = 10) { return this.get(`/journals?page=${page}&limit=${limit}`); }
    getJournalByDate(date: string) { return this.get(`/journals/date/${date}`); }
    updateJournal(date: string, data: { manualContent?: string; mood?: string }): Promise<{ journal: Journal }> { return this.writeRequest('put', `/journals/date/${date}`, data); }
    getJournalStats() { return this.get('/journals/stats'); }

    // ============ REWARDS ============
    getRewards() { return this.get('/rewards'); }
    getVipStatus() { return this.get('/rewards/vip-status'); }
    purchaseReward(rewardId: string, couponTypes?: string[]): Promise<{ voucher: Voucher; grantedRewards?: GrantedRewards }> { return this.writeRequest('post', `/rewards/${rewardId}/purchase`, { couponTypes }); }
    getMyVouchers() { return this.get('/rewards/vouchers/my'); }
    useVoucher(code: string) { return this.writeRequest('patch', `/rewards/vouchers/${code}/use`); }
    getUnreadVouchers() { return this.get('/rewards/vouchers/unread'); }
    markVoucherAsRead(code: string) { return this.writeRequest('patch', `/rewards/vouchers/${code}/read`); }

    // ============ BOSS COLLECTIONS ============
    getMyBossCollections(): Promise<{ collections: BossCollectionWithProgress[] }> { return this.get('/events/boss/collections'); }
    claimCollectionReward(collectionId: string): Promise<ClaimCollectionResponse> { return this.writeRequest('post', `/events/boss/collections/${collectionId}/claim`); }

    // ============ LEVELS ============
    getLevels() { return this.get('/levels'); }

    // ============ GACHA ============
    getGachaItems() { return this.get('/gacha/items'); }
    spinGacha() { return this.writeRequest('post', '/gacha/spin'); }
    getGachaWeeklyEvent() { return this.get('/gacha/weekly-event'); }
    getGachaLeaderboard(weekStart?: string) { return this.get('/gacha/leaderboard', weekStart ? { weekStart } : undefined); }
    getGachaHistory(params?: { rarity?: string; page?: number; limit?: number }) { return this.get('/gacha/history', params); }

    // ============ SHOP EVENTS & WAREHOUSE ============
    getActiveShopEvent() { return this.get('/shop-events/active'); }
    getWarehouseBoxes() { return this.get('/warehouse/boxes'); }
    openWarehouseBox(boxId: string): Promise<OpenMysteryBoxResult> { return this.writeRequest('post', '/warehouse/open-box', { boxId }); }

    // ============ SEASON PASS ============
    getCurrentSeasonPass(): Promise<{ season: SeasonPassDTO }> { return this.get('/season-pass/current'); }
    getSeasonPassProgress(): Promise<SeasonPassMyProgressResponse> { return this.get('/season-pass/my-progress'); }
    getSeasonPassLeaderboard(limit = 50, seasonId?: string): Promise<SeasonPassLeaderboardResponse> {
        return this.get('/season-pass/leaderboard', { limit, ...(seasonId ? { seasonId } : {}) });
    }
    unlockElitePass(): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/unlock-elite', undefined, { timeout: 15000 }); }
    claimPassTierReward(level: number, track: PassTrackType): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/claim-reward', { level, track }); }
    claimAllPassRewards(): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/claim-all'); }
    claimPassQuest(questCode: string): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/claim-quest', { questCode }); }
    claimPassOvercap(): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/claim-overcap'); }
    withdrawPassVault(): Promise<SeasonPassActionResponse> { return this.writeRequest('post', '/season-pass/withdraw-vault', undefined, { timeout: 15000 }); }
    equipPassAvatarFrame(payload: EquipAvatarFramePayload): Promise<{ avatarFrame: string | null }> { return this.writeRequest('post', '/season-pass/equip-frame', payload); }

    // ============ AVATAR FRAMES ============
    getAvatarFrames(): Promise<AvatarFramesResponse> { return this.get('/avatar-frames'); }
    equipAvatarFrame(frameId: string | null): Promise<{ avatarFrame: string | null }> { return this.writeRequest('post', '/avatar-frames/equip', { frameId }); }

    // ============ STREAK SHIELD ============
    rescueStreakWithCoins(): Promise<RescueStreakResponse> { return this.writeRequest('post', '/streak/rescue'); }
    abandonStreak(): Promise<{ message: string; currentStreak: number }> { return this.writeRequest('post', '/streak/abandon'); }
}

export const apiService = new ApiService();
