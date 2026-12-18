import axios, { AxiosInstance, AxiosError } from 'axios';
import * as SecureStore from '../utils/storage';
import Constants from 'expo-constants';
import { DailyPlan, GrantedRewards } from '../types';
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

const RENDER_API_URL = 'https://growary-backend-vb86.onrender.com/api';

// Dynamic API URL pointing to Render Online backend (with optional env override)
const getApiUrl = (): string => {
    const extraUrl =
        typeof Constants.expoConfig?.extra?.apiUrl === 'string'
            ? Constants.expoConfig.extra.apiUrl
            : undefined;
    return (
        process.env.EXPO_PUBLIC_API_URL ??
        extraUrl ??
        RENDER_API_URL
    );
};

const API_URL = getApiUrl();

class ApiService {
    private api: AxiosInstance;

    constructor() {
        this.api = axios.create({
            baseURL: API_URL,
            timeout: 35000,
            headers: {
                'Content-Type': 'application/json',
            },
        });

        // Add auth token & RV-09 3-tier timeout (GET=35s, writes=5s/2.5s unless caller sets explicit timeout)
        this.api.interceptors.request.use(
            async (config) => {
                const method = (config.method || 'get').toLowerCase();
                const isRead = method === 'get' || method === 'head';
                const hasCustomTimeout = config.timeout !== undefined && config.timeout !== 35000;
                if (!isRead && !hasCustomTimeout) {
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
                    setServerReachable(false);
                    setGlobalSyncState({ isOffline: true });
                    wakeServerInBackground(
                        () =>
                            axios.get(
                                `${API_URL}/health`,
                                { timeout: 60000 }
                            ),
                        async () => {
                            await flushOfflineQueue();
                        }
                    );
                }
                const errCode = error.response?.data?.code;
                if (error.response?.status === 401 && errCode === 'TOKEN_INVALID') {
                    SecureStore.deleteItemAsync('authToken');
                }
                return Promise.reject(error);
            }
        );
    }

    // ============ GENERIC ============
    async get<T = any>(path: string, params?: any): Promise<T> {
        const response = await this.api.get<T>(path, { params });
        return response.data;
    }

    async post<T = any>(path: string, data?: any, timeout?: number): Promise<T> {
        const response = await this.api.post<T>(path, data, timeout ? { timeout } : undefined);
        return response.data;
    }

    // ============ AUTH ============
    async register(username: string, email: string, password: string) {
        const response = await this.api.post('/auth/register', { username, email, password }, { timeout: 35000 });
        if (response.data.token) {
            await SecureStore.setItemAsync('authToken', response.data.token);
        }
        return response.data;
    }

    async login(email: string, password: string) {
        const response = await this.api.post('/auth/login', { email, password }, { timeout: 35000 });
        if (response.data.token) {
            await SecureStore.setItemAsync('authToken', response.data.token);
        }
        return response.data;
    }

    async logout() {
        await SecureStore.deleteItemAsync('authToken');
    }

    async getProfile() {
        const response = await this.api.get('/auth/me');
        return response.data;
    }

    async sessionHeartbeat() {
        const response = await this.api.post('/auth/session/heartbeat', {});
        if (response.data.token) {
            await SecureStore.setItemAsync('authToken', response.data.token);
        }
        return response.data;
    }

    async updateProfile(data: { username?: string; email?: string; currentPassword?: string; newPassword?: string; avatar?: string }) {
        const response = await this.api.put('/auth/me', data);
        return response.data;
    }

    async clearPendingPenalties() {
        const response = await this.api.delete('/auth/me/penalties');
        return response.data;
    }

    // ============ NOTIFICATIONS ============
    async getNotifications(
        page = 1,
        limit = 20,
        type?: AccountNotificationItem['type'] | string
    ): Promise<{ notifications: AccountNotificationItem[]; totalPages: number; currentPage: number }> {
        const response = await this.api.get<{
            notifications: AccountNotificationItem[];
            totalPages: number;
            currentPage: number;
        }>('/notifications', {
            params: { page, limit, ...(type ? { type } : {}) },
        });
        return response.data;
    }

    async markNotificationAsRead(id: string): Promise<{ notification: AccountNotificationItem }> {
        const response = await this.api.patch<{ notification: AccountNotificationItem }>(`/notifications/${id}/read`);
        return response.data;
    }

    async markAllNotificationsAsRead(): Promise<{ success: boolean }> {
        const response = await this.api.post<{ success: boolean }>('/notifications/read-all');
        return response.data;
    }

    async getUnreadNotificationCount(): Promise<{ count: number }> {
        const response = await this.api.get<{ count: number }>('/notifications/unread-count');
        return response.data;
    }

    // ============ TASKS ============
    async getTaskTemplates() {
        const response = await this.api.get('/tasks');
        return response.data;
    }

    async createTaskTemplate(data: { title: string; description?: string; pointsReward?: number; category?: string }) {
        const response = await this.api.post('/tasks', data);
        return response.data;
    }

    // ============ DAILY PLANS ============
    async getPenaltyConfig() {
        const response = await this.api.get('/plans/penalty-config');
        return response.data;
    }

    async getTodayPlan() {
        const response = await this.api.get('/plans/today');
        return response.data;
    }

    async getTomorrowPlan() {
        const response = await this.api.get('/plans/tomorrow');
        return response.data;
    }

    async addTaskToPlan(planId: string, data: { templateId?: string; customTitle?: string; scheduledTime?: string; durationMinutes?: number; description?: string; category?: string }) {
        const response = await this.api.post(`/plans/${planId}/tasks`, data);
        return response.data;
    }

    async completeTask(planId: string, taskIndex: number, isCompleted: boolean, proofImageUrl?: string) {
        const response = await this.api.patch(`/plans/${planId}/tasks/${taskIndex}/complete`, { isCompleted, proofImageUrl });
        return response.data;
    }

    async uploadProofImage(base64Image: string) {
        const response = await this.api.post(
            '/upload/proof',
            { image: base64Image },
            { timeout: isServerReachable() ? 15000 : 2500 }
        );
        return response.data;
    }

    /**
     * Hoàn thành nhiệm vụ kèm ảnh chứng minh một cách an toàn ngoại tuyến.
     * Khi mất kết nối hoặc server gián đoạn (502/503/504/timeout), trả về offlineQueued=true
     * để tầng caller (applyOfflineTaskCompletion) lưu cục bộ và xếp hàng đợi 1 lần duy nhất.
     */
    async completeTaskWithProofOfflineSafe(
        planId: string,
        taskIndex: number,
        base64Image?: string
    ): Promise<{
        plan?: DailyPlan;
        grantedRewards?: GrantedRewards;
        offlineQueued: boolean;
        taskIndex: number;
    }> {
        try {
            let proofUrl: string | undefined;
            if (base64Image) {
                const uploadRes = await this.uploadProofImage(base64Image);
                proofUrl = uploadRes?.url;
            }
            const res = await this.completeTask(planId, taskIndex, true, proofUrl);
            return {
                plan: res.plan,
                grantedRewards: res.grantedRewards,
                offlineQueued: false,
                taskIndex,
            };
        } catch (error: unknown) {
            const isAxios = axios.isAxiosError(error);
            const status = isAxios ? error.response?.status : undefined;
            const isNetworkOrServerDown =
                !isAxios ||
                !error.response ||
                status === 502 ||
                status === 503 ||
                status === 504 ||
                error.code === 'ECONNABORTED' ||
                Boolean(error.message && error.message.includes('Network Error'));

            if (isNetworkOrServerDown) {
                return {
                    offlineQueued: true,
                    taskIndex,
                };
            }
            throw error;
        }
    }

    // --- INVENTORY & FRAGMENTS ---
    async getInventory() {
        const response = await this.api.get('/rewards/inventory');
        return response.data;
    }

    async openMysteryBox(boxId: string) {
        const response = await this.api.post('/rewards/inventory/open-box', { boxId });
        return response.data;
    }

    async exchangeFragment(specialItemId: string) {
        const response = await this.api.post('/rewards/inventory/exchange-fragment', { specialItemId });
        return response.data;
    }

    async useItem(specialItemId: string) {
        const response = await this.api.post('/rewards/inventory/use-item', { specialItemId });
        return response.data;
    }

    async updateTaskDetails(planId: string, taskIndex: number, data: { scheduledTime?: string; durationMinutes?: number; customTitle?: string }) {
        const response = await this.api.patch(`/plans/${planId}/tasks/${taskIndex}`, data);
        return response.data;
    }

    async removeTaskFromPlan(planId: string, taskIndex: number) {
        const response = await this.api.delete(`/plans/${planId}/tasks/${taskIndex}`);
        return response.data;
    }

    async reorderTasks(planId: string, taskOrder: number[]) {
        const response = await this.api.patch(`/plans/${planId}/reorder`, { taskOrder });
        return response.data;
    }

    async getCompletedHistory(days = 30) {
        const response = await this.api.get(`/plans/history?days=${days}`);
        return response.data;
    }

    // ============ JOURNALS ============
    async getJournals(page = 1, limit = 10) {
        const response = await this.api.get(`/journals?page=${page}&limit=${limit}`);
        return response.data;
    }

    async getJournalByDate(date: string) {
        const response = await this.api.get(`/journals/date/${date}`);
        return response.data;
    }

    async updateJournal(date: string, data: { manualContent?: string; mood?: string }) {
        const response = await this.api.put(`/journals/date/${date}`, data);
        return response.data;
    }

    async getJournalStats() {
        const response = await this.api.get('/journals/stats');
        return response.data;
    }

    // ============ REWARDS ============
    async getRewards() {
        const response = await this.api.get('/rewards');
        return response.data;
    }

    async getVipStatus() {
        const response = await this.api.get('/rewards/vip-status');
        return response.data;
    }

    async purchaseReward(rewardId: string, couponTypes?: string[]) {
        const response = await this.api.post(`/rewards/${rewardId}/purchase`, { couponTypes });
        return response.data;
    }

    async getMyVouchers() {
        const response = await this.api.get('/rewards/vouchers/my');
        return response.data;
    }

    async useVoucher(code: string) {
        const response = await this.api.patch(`/rewards/vouchers/${code}/use`);
        return response.data;
    }

    async getUnreadVouchers() {
        const response = await this.api.get('/rewards/vouchers/unread');
        return response.data;
    }

    async markVoucherAsRead(code: string) {
        const response = await this.api.patch(`/rewards/vouchers/${code}/read`);
        return response.data;
    }

    // ============ BOSS COLLECTIONS ============
    async getMyBossCollections(): Promise<{ collections: BossCollectionWithProgress[] }> {
        const response = await this.api.get<{ collections: BossCollectionWithProgress[] }>('/events/boss/collections');
        return response.data;
    }

    async claimCollectionReward(collectionId: string): Promise<{
        success: boolean;
        ticketsGranted: number;
        frameReward?: AvatarFrameDTO | null;
        duplicateConversion?: {
            frameName: string;
            rarity: AvatarFrameRarity;
            reward: AvatarFrameConversionRewardDTO;
        } | null;
    }> {
        const response = await this.api.post<{
            success: boolean;
            ticketsGranted: number;
            frameReward?: AvatarFrameDTO | null;
            duplicateConversion?: {
                frameName: string;
                rarity: AvatarFrameRarity;
                reward: AvatarFrameConversionRewardDTO;
            } | null;
        }>(`/events/boss/collections/${collectionId}/claim`);
        return response.data;
    }

    // ============ LEVELS ============
    async getLevels() {
        const response = await this.api.get('/levels');
        return response.data;
    }

    // ============ GACHA ============
    async getGachaItems() {
        const response = await this.api.get('/gacha/items');
        return response.data;
    }

    async spinGacha() {
        const response = await this.api.post('/gacha/spin');
        return response.data;
    }

    async getGachaWeeklyEvent() {
        const response = await this.api.get('/gacha/weekly-event');
        return response.data;
    }

    async getGachaLeaderboard(weekStart?: string) {
        const response = await this.api.get('/gacha/leaderboard', {
            params: weekStart ? { weekStart } : undefined,
        });
        return response.data;
    }

    async getGachaHistory(params?: { rarity?: string; page?: number; limit?: number }) {
        const response = await this.api.get('/gacha/history', { params });
        return response.data;
    }

    // ============ SHOP EVENTS & WAREHOUSE ============
    async getActiveShopEvent() {
        const response = await this.api.get('/shop-events/active');
        return response.data;
    }

    async getWarehouseBoxes() {
        const response = await this.api.get('/warehouse/boxes');
        return response.data;
    }

    async openWarehouseBox(boxId: string) {
        const response = await this.api.post('/warehouse/open-box', { boxId });
        return response.data;
    }

    // ============ SEASON PASS ============
    async getCurrentSeasonPass(): Promise<{ season: SeasonPassDTO }> {
        const response = await this.api.get<{ season: SeasonPassDTO }>('/season-pass/current');
        return response.data;
    }

    async getSeasonPassProgress(): Promise<SeasonPassMyProgressResponse> {
        const response = await this.api.get<SeasonPassMyProgressResponse>('/season-pass/my-progress');
        return response.data;
    }

    async getSeasonPassLeaderboard(limit = 50, seasonId?: string): Promise<SeasonPassLeaderboardResponse> {
        const response = await this.api.get<SeasonPassLeaderboardResponse>('/season-pass/leaderboard', {
            params: { limit, ...(seasonId ? { seasonId } : {}) },
        });
        return response.data;
    }

    async unlockElitePass(): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>(
            '/season-pass/unlock-elite',
            undefined,
            { timeout: 15000 }
        );
        return response.data;
    }

    async claimPassTierReward(level: number, track: PassTrackType): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>('/season-pass/claim-reward', {
            level,
            track,
        });
        return response.data;
    }

    async claimAllPassRewards(): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>('/season-pass/claim-all');
        return response.data;
    }

    async claimPassQuest(questCode: string): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>('/season-pass/claim-quest', {
            questCode,
        });
        return response.data;
    }

    async claimPassOvercap(): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>('/season-pass/claim-overcap');
        return response.data;
    }

    async withdrawPassVault(): Promise<SeasonPassActionResponse> {
        const response = await this.api.post<SeasonPassActionResponse>(
            '/season-pass/withdraw-vault',
            undefined,
            { timeout: 15000 }
        );
        return response.data;
    }

    async equipPassAvatarFrame(payload: EquipAvatarFramePayload): Promise<{ avatarFrame: string | null }> {
        const response = await this.api.post<{ avatarFrame: string | null }>('/season-pass/equip-frame', payload);
        return response.data;
    }

    // ============ AVATAR FRAMES ============
    async getAvatarFrames(): Promise<{
        frames: AvatarFrameDTO[];
        unlockedFrameIds: string[];
        equippedFrameId: string | null;
        duplicateConfig: AvatarFrameDuplicateConfigDTO;
    }> {
        const response = await this.api.get<{
            frames: AvatarFrameDTO[];
            unlockedFrameIds: string[];
            equippedFrameId: string | null;
            duplicateConfig: AvatarFrameDuplicateConfigDTO;
        }>('/avatar-frames');
        return response.data;
    }

    async equipAvatarFrame(frameId: string | null): Promise<{ avatarFrame: string | null }> {
        const response = await this.api.post<{ avatarFrame: string | null }>('/avatar-frames/equip', { frameId });
        return response.data;
    }

    // ============ STREAK SHIELD ============
    async rescueStreakWithCoins(): Promise<{
        message: string;
        currentStreak: number;
        coinsSpent: number;
        remainingCoins: number;
    }> {
        const response = await this.api.post<{
            message: string;
            currentStreak: number;
            coinsSpent: number;
            remainingCoins: number;
        }>('/streak/rescue');
        return response.data;
    }

    async abandonStreak(): Promise<{ message: string; currentStreak: number }> {
        const response = await this.api.post<{ message: string; currentStreak: number }>('/streak/abandon');
        return response.data;
    }
}

export const apiService = new ApiService();
