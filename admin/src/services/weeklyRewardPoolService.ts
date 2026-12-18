import type { QuizWeeklyRewardsDTO, WeeklyRewardPoolConfigDTO } from '@shared';
import { httpClient } from './client';

/**
 * Admin API service for configuring the shared two-layer weekly reward pool
 * (used by both Weekly Gacha and Weekly Quiz) and preview-rolling Top 1–2–3 prizes.
 */
export const weeklyRewardPoolService = {
    /**
     * Loads the current two-layer weekly reward pool configuration.
     *
     * @returns Normalized WeeklyRewardPoolConfigDTO wrapped in `{ config }`
     */
    async getConfig(): Promise<{ config: WeeklyRewardPoolConfigDTO }> {
        return httpClient.get<{ config: WeeklyRewardPoolConfigDTO }>('/admin/weekly-reward-pool');
    },

    /**
     * Persists updated two-layer weekly reward pool rules (rarity weights, box candidates, ranges, frame drops).
     *
     * @param config - Full WeeklyRewardPoolConfigDTO payload
     * @returns Saved configuration and confirmation message
     */
    async updateConfig(
        config: WeeklyRewardPoolConfigDTO
    ): Promise<{ message: string; config: WeeklyRewardPoolConfigDTO }> {
        return httpClient.put<{ message: string; config: WeeklyRewardPoolConfigDTO }>(
            '/admin/weekly-reward-pool',
            config
        );
    },

    /**
     * Triggers a non-persistent Top 1–2–3 reward preview roll using optional unsaved draft rules.
     *
     * @param config - Optional draft WeeklyRewardPoolConfigDTO override
     * @returns Rolled Top 1–2–3 rewards preview
     */
    async previewRoll(config?: WeeklyRewardPoolConfigDTO): Promise<{ preview: QuizWeeklyRewardsDTO }> {
        return httpClient.post<{ preview: QuizWeeklyRewardsDTO }>(
            '/admin/weekly-reward-pool/preview-roll',
            config ? { config } : {}
        );
    },
};
