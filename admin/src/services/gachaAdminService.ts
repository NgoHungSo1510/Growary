import {
    GachaItemDTO,
    GachaItemType,
    GachaRarity,
    GachaTierDecayCandidateDTO,
    GachaTierDecayRunResultDTO,
    GachaTierKeyConfigDTO,
} from '@shared';
import { httpClient } from './client';

export interface GachaItemPayload {
    name: string;
    description?: string;
    type: GachaItemType;
    value?: number;
    quantity?: number;
    rewardId?: string;
    mysteryBoxId?: string;
    specialItemId?: string;
    rewardForm?: 'full' | 'fragment';
    rarity: GachaRarity;
    probability: number;
    tier: number;
    imageUrl?: string;
    isTierKey?: boolean;
    rewardFrameId?: string | null;
    isActive: boolean;
}

export interface GachaRewardOption {
    _id: string;
    title: string;
    stock: number | null;
    isActive: boolean;
}

export interface GachaMysteryBoxOption {
    _id: string;
    name: string;
    rarity: string;
    isActive: boolean;
}

export interface GachaSpecialItemOption {
    _id: string;
    name: string;
    type: string;
    value?: number;
    isFragmentable: boolean;
    isActive: boolean;
}

export const gachaAdminService = {
    /**
     * Fetches configured gacha wheel items, optionally filtered by tier.
     * @param tier - Optional wheel tier (1..12)
     * @returns List of populated GachaItemDTO records
     */
    async getGachaItems(tier?: number): Promise<{ items: GachaItemDTO[] }> {
        const query = tier !== undefined ? `?tier=${tier}` : '';
        return httpClient.get<{ items: GachaItemDTO[] }>(`/admin/gacha${query}`);
    },

    /**
     * Creates a new gacha wheel item.
     * @param data - Gacha item payload
     * @returns Created GachaItemDTO wrapper
     */
    async createGachaItem(data: GachaItemPayload): Promise<{ item: GachaItemDTO }> {
        return httpClient.post<{ item: GachaItemDTO }>('/admin/gacha', data);
    },

    /**
     * Updates an existing gacha wheel item by ID.
     * @param id - GachaItem ID
     * @param data - Partial gacha item payload
     * @returns Updated GachaItemDTO wrapper
     */
    async updateGachaItem(id: string, data: Partial<GachaItemPayload>): Promise<{ item: GachaItemDTO }> {
        return httpClient.put<{ item: GachaItemDTO }>(`/admin/gacha/${id}`, data);
    },

    /**
     * Deletes a gacha wheel item by ID.
     * @param id - GachaItem ID
     * @returns Confirmation message
     */
    async deleteGachaItem(id: string): Promise<{ message: string }> {
        return httpClient.delete<{ message: string }>(`/admin/gacha/${id}`);
    },

    /**
     * Fetches the Gacha tier-key unlock & hard-pity configuration.
     * @returns Active GachaTierKeyConfigDTO wrapped in `{ config }`
     */
    async getTierKeyConfig(): Promise<{ config: GachaTierKeyConfigDTO }> {
        return httpClient.get<{ config: GachaTierKeyConfigDTO }>('/admin/gacha/key-config');
    },

    /**
     * Updates the Gacha tier-key unlock & hard-pity configuration.
     * @param data - Updated tier-key rules for tiers 1..11 and maxTier
     * @returns Persisted GachaTierKeyConfigDTO wrapped in `{ config }`
     */
    async updateTierKeyConfig(data: GachaTierKeyConfigDTO): Promise<{ config: GachaTierKeyConfigDTO }> {
        return httpClient.put<{ config: GachaTierKeyConfigDTO }>('/admin/gacha/key-config', data);
    },

    /**
     * Previews users eligible for 14-day gacha tier decay without mutating data.
     * @returns Candidate list for manual inspection
     */
    async previewTierDecay(): Promise<{ candidates: GachaTierDecayCandidateDTO[] }> {
        return httpClient.get<{ candidates: GachaTierDecayCandidateDTO[] }>('/admin/gacha/tier-decay/preview');
    },

    /**
     * Runs batch gacha tier decay across eligible users and backfills missing timestamps.
     * @returns Summary of checked, decayed, and backfilled users
     */
    async runTierDecay(): Promise<GachaTierDecayRunResultDTO> {
        return httpClient.post<GachaTierDecayRunResultDTO>('/admin/gacha/tier-decay/run');
    },

    /**
     * Fetches active shop rewards for item-type gacha entries.
     * @returns Shop reward options
     */
    async getRewardOptions(): Promise<{ rewards: GachaRewardOption[] }> {
        return httpClient.get<{ rewards: GachaRewardOption[] }>('/admin/rewards');
    },

    /**
     * Fetches warehouse mystery boxes for gacha wheel configuration.
     * @returns Mystery box options
     */
    async getMysteryBoxOptions(): Promise<{ boxes: GachaMysteryBoxOption[] }> {
        return httpClient.get<{ boxes: GachaMysteryBoxOption[] }>('/admin/mystery-boxes');
    },

    /**
     * Fetches warehouse special items for gacha wheel configuration.
     * @returns Special item options
     */
    async getSpecialItemOptions(): Promise<{ items: GachaSpecialItemOption[] }> {
        return httpClient.get<{ items: GachaSpecialItemOption[] }>('/admin/special-items');
    },
};
