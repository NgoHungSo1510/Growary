import { httpClient } from './client';
import type { AdminUserProfileDetailDTO, User } from '@shared';
import type { DashboardStats, ActivityData } from '../types';

export type AdminUserListRow = User & { _id: string; createdAt: string; updatedAt?: string };

export interface AdminUserUpdatePayload {
    username?: string;
    email?: string;
    role?: 'admin' | 'user';
    coins?: number;
    xp?: number;
    level?: number;
    vipTier?: number;
    gachaTickets?: number;
    gachaTier?: number;
    totalCoinsSpent?: number;
    currentStreak?: number;
    longestStreak?: number;
    totalPointsEarned?: number;
    password?: string;
}

export const userService = {
    async login(email: string, password: string) {
        const data = await httpClient.post<{ token: string; user: any }>('/auth/login', { email, password });
        httpClient.setToken(data.token);
        return data;
    },

    logout() {
        httpClient.removeToken();
    },

    isLoggedIn() {
        return httpClient.isLoggedIn();
    },

    async getStats() {
        return httpClient.get<{
            stats: DashboardStats;
            activity: ActivityData;
        }>('/admin/stats');
    },

    /**
     * Fetches a paginated and searchable list of users for Admin management.
     * @param params - Optional search term and page number
     * @returns Paginated users list and total count
     */
    async getUsers(params?: { search?: string; page?: number }): Promise<{
        users: AdminUserListRow[];
        total: number;
        page: number;
        pages: number;
    }> {
        const query = new URLSearchParams();
        if (params?.search) query.set('search', params.search);
        if (params?.page) query.set('page', String(params.page));
        return httpClient.get<{ users: AdminUserListRow[]; total: number; page: number; pages: number }>(`/admin/users?${query}`);
    },

    /**
     * Fetches a single user's basic record by ID.
     * @param id - Target user ID
     * @returns User payload
     */
    async getUser(id: string): Promise<{ user: AdminUserListRow }> {
        return httpClient.get<{ user: AdminUserListRow }>(`/admin/users/${id}`);
    },

    /**
     * Fetches the full 6-section Admin Profile detail for a user.
     * @param userId - Target user ID
     * @returns Aggregated 6-section user profile DTO
     */
    async getUserProfileDetail(userId: string): Promise<AdminUserProfileDetailDTO> {
        return httpClient.get<AdminUserProfileDetailDTO>(`/admin/users/${userId}/profile`);
    },

    /**
     * Adjusts a user's Coins/XP balance by a positive or negative delta.
     * @param userId - Target user ID
     * @param amount - Delta amount
     * @param reason - Audit reason string
     * @returns Updated user and status message
     */
    async adjustPoints(userId: string, amount: number, reason?: string): Promise<{ user: AdminUserListRow; message: string }> {
        return httpClient.patch<{ user: AdminUserListRow; message: string }>(`/admin/users/${userId}/points`, { amount, reason });
    },

    /**
     * Updates editable player stats or resets password for a user.
     * @param id - Target user ID
     * @param data - Partial update fields
     * @returns Updated user and status message
     */
    async updateUser(id: string, data: AdminUserUpdatePayload): Promise<{ user: AdminUserListRow; message: string }> {
        return httpClient.put<{ user: AdminUserListRow; message: string }>(`/admin/users/${id}`, data);
    },

    async getVipConfig() {
        return httpClient.get<{ tiers: any[] }>('/admin/vip-config');
    },

    async updateVipConfig(tiers: any[]) {
        return httpClient.put<{ message: string }>('/admin/vip-config', { tiers });
    },

    async resetVip(userId: string, resetToTier: number = 0) {
        return httpClient.post<{ message: string; user: any }>('/admin/vip-config/reset', { userId, resetToTier });
    },

    async getUserInventory(userId: string) {
        return httpClient.get<{ inventory: any[] }>(`/admin/user-inventory/${userId}`);
    },

    async grantInventoryItem(data: {
        userId: string;
        itemType: string;
        specialItem?: string;
        mysteryBox?: string;
        rewardForm?: string;
        quantity: number;
        reason: string;
    }) {
        return httpClient.post<{ message: string; inventory: any }>('/admin/inventory/grant', data);
    },

    async revokeInventoryItem(data: {
        userId: string;
        itemType: string;
        specialItem?: string;
        mysteryBox?: string;
        itemId?: string;
        rewardForm?: string;
        quantity: number;
        reason?: string;
    }) {
        return httpClient.post<{ message: string; inventory: any }>('/admin/inventory/revoke', data);
    },
};
