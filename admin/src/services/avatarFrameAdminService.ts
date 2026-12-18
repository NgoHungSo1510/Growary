import type {
    AvatarFrameAnimationType,
    AvatarFrameDTO,
    AvatarFrameDuplicateConfigDTO,
    AvatarFrameRarity,
    AvatarFrameSourcePool,
    AvatarFrameVisualMode,
    GrantAvatarFrameResultDTO,
} from '@shared';
import { httpClient } from './client';

export interface CreateAvatarFramePayload {
    frameId: string;
    name: string;
    description?: string;
    rarity: AvatarFrameRarity;
    sourcePool: AvatarFrameSourcePool;
    visualMode: AvatarFrameVisualMode;
    colors: string[];
    animationType?: AvatarFrameAnimationType;
    badgeIcon?: string;
    themeTag?: string;
    exclusiveBoxId?: string | null;
    isActive?: boolean;
    order?: number;
}

export type UpdateAvatarFramePayload = Partial<Omit<CreateAvatarFramePayload, 'frameId' | 'badgeIcon' | 'themeTag'>> & {
    badgeIcon?: string | null;
    themeTag?: string | null;
};

export interface AdminAvatarFrameListResponse {
    frames: AvatarFrameDTO[];
    totalUsers: number;
    duplicateConfig: AvatarFrameDuplicateConfigDTO;
}

export interface AdminFrameUserSummary {
    _id: string;
    username: string;
    email: string;
}

export const avatarFrameAdminService = {
    /**
     * Fetches all avatar frames for Admin along with ownership statistics and duplicate conversion rules.
     * @param params - Optional sourcePool, rarity, and search filters
     * @returns Frame catalog list, total standard user count, and duplicate conversion config
     */
    async listFrames(params?: {
        sourcePool?: AvatarFrameSourcePool;
        rarity?: AvatarFrameRarity;
        search?: string;
    }): Promise<AdminAvatarFrameListResponse> {
        const searchParams = new URLSearchParams();
        if (params?.sourcePool) searchParams.set('sourcePool', params.sourcePool);
        if (params?.rarity) searchParams.set('rarity', params.rarity);
        if (params?.search?.trim()) searchParams.set('search', params.search.trim());
        const query = searchParams.toString();
        return httpClient.get<AdminAvatarFrameListResponse>(`/admin/avatar-frames${query ? `?${query}` : ''}`);
    },

    /**
     * Creates a new avatar frame entry in the Admin catalog.
     * @param payload - Frame creation payload (omit exclusiveBoxId if sourcePool !== 'chest')
     * @returns Created frame wrapper
     */
    async createFrame(payload: CreateAvatarFramePayload): Promise<{ message: string; frame: AvatarFrameDTO }> {
        return httpClient.post<{ message: string; frame: AvatarFrameDTO }>('/admin/avatar-frames', payload);
    },

    /**
     * Updates an existing avatar frame catalog entry by MongoDB ID.
     * @param id - Frame document ObjectId
     * @param payload - Partial frame update payload
     * @returns Updated frame wrapper
     */
    async updateFrame(
        id: string,
        payload: UpdateAvatarFramePayload
    ): Promise<{ message: string; frame: AvatarFrameDTO }> {
        return httpClient.put<{ message: string; frame: AvatarFrameDTO }>(`/admin/avatar-frames/${id}`, payload);
    },

    /**
     * Deletes an avatar frame from the catalog and cleans user ownership references.
     * @param id - Frame document ObjectId
     * @returns Deleted frameId summary
     */
    async deleteFrame(id: string): Promise<{ message: string; deletedFrameId: string }> {
        return httpClient.delete<{ message: string; deletedFrameId: string }>(`/admin/avatar-frames/${id}`);
    },

    /**
     * Retrieves the duplicate frame conversion configuration per rarity.
     * @returns Duplicate conversion config wrapper
     */
    async getDuplicateConfig(): Promise<{ config: AvatarFrameDuplicateConfigDTO }> {
        return httpClient.get<{ config: AvatarFrameDuplicateConfigDTO }>('/admin/avatar-frames/duplicate-config');
    },

    /**
     * Persists updated duplicate frame conversion rewards per rarity.
     * @param config - Per-rarity coins, tickets, and XP conversion values
     * @returns Normalized duplicate conversion config wrapper
     */
    async updateDuplicateConfig(
        config: AvatarFrameDuplicateConfigDTO
    ): Promise<{ message: string; config: AvatarFrameDuplicateConfigDTO }> {
        return httpClient.put<{ message: string; config: AvatarFrameDuplicateConfigDTO }>(
            '/admin/avatar-frames/duplicate-config',
            config
        );
    },

    /**
     * Grants an avatar frame to a user resolved by ID, email, or username (auto-converts duplicates).
     * @param payload - Target userIdOrEmail, frameId, and optional reason
     * @returns Recipient summary and grant/conversion outcome
     */
    async grantFrame(payload: {
        userIdOrEmail: string;
        frameId: string;
        reason?: string;
    }): Promise<{ message: string; user: AdminFrameUserSummary; result: GrantAvatarFrameResultDTO }> {
        return httpClient.post<{ message: string; user: AdminFrameUserSummary; result: GrantAvatarFrameResultDTO }>(
            '/admin/avatar-frames/grant',
            payload
        );
    },

    /**
     * Revokes an avatar frame from a user and unequips it if currently active.
     * @param payload - Target userIdOrEmail and frameId
     * @returns Recipient summary and unequipped status
     */
    async revokeFrame(payload: {
        userIdOrEmail: string;
        frameId: string;
    }): Promise<{ message: string; user: AdminFrameUserSummary; frameId: string; unequipped: boolean }> {
        return httpClient.post<{ message: string; user: AdminFrameUserSummary; frameId: string; unequipped: boolean }>(
            '/admin/avatar-frames/revoke',
            payload
        );
    },
};
