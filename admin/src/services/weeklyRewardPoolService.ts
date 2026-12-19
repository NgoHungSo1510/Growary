import type {
    GachaWeeklyScheduleItemDTO,
    GachaWeeklyScheduleResponseDTO,
    QuizEventDTO,
    QuizRewardQueueAndHistoryResponseDTO,
    QuizRewardQueueSlotDTO,
    QuizWeeklyRewardsDTO,
    WeeklyRewardPoolConfigDTO,
} from '@shared';
import { httpClient } from './client';

/**
 * Admin API service for configuring the shared two-layer weekly reward pool
 * (used by both Weekly Gacha and Weekly Quiz), managing Gacha next-week previews,
 * Quiz 3-slot FIFO reward queues, and viewing historical distributed rewards/winners.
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

    /**
     * Fetches the Weekly Gacha next-week preview, current locked week, and past history with winners.
     *
     * @param limit - Maximum number of historical weeks to return (default 20)
     * @returns GachaWeeklyScheduleResponseDTO
     */
    async getGachaSchedule(limit = 20): Promise<GachaWeeklyScheduleResponseDTO> {
        return httpClient.get<GachaWeeklyScheduleResponseDTO>(
            `/admin/weekly-reward-pool/gacha/schedule?limit=${limit}`
        );
    },

    /**
     * Rerolls all Top 1–2–3 rewards for next week's Gacha preview using the active pool config.
     *
     * @returns Confirmation message and updated nextWeek schedule item
     */
    async rerollNextWeekGacha(): Promise<{ message: string; nextWeek: GachaWeeklyScheduleItemDTO }> {
        return httpClient.post<{ message: string; nextWeek: GachaWeeklyScheduleItemDTO }>(
            '/admin/weekly-reward-pool/gacha/reroll-next',
            {}
        );
    },

    /**
     * Fetches the Quiz 3-slot FIFO reward queue, optional pending-confirm slot, and past Quiz reward history.
     *
     * @param limit - Maximum number of historical Quiz contests to return (default 20)
     * @returns QuizRewardQueueAndHistoryResponseDTO
     */
    async getQuizSchedule(limit = 20): Promise<QuizRewardQueueAndHistoryResponseDTO> {
        return httpClient.get<QuizRewardQueueAndHistoryResponseDTO>(
            `/admin/weekly-reward-pool/quiz/schedule?limit=${limit}`
        );
    },

    /**
     * Manually enqueues 1 new Quiz reward slot into the FIFO queue (capped at 3 queued slots).
     *
     * @returns Confirmation message and newly queued slot
     */
    async enqueueQuizSlot(): Promise<{ message: string; slot: QuizRewardQueueSlotDTO }> {
        return httpClient.post<{ message: string; slot: QuizRewardQueueSlotDTO }>(
            '/admin/weekly-reward-pool/quiz/queue',
            {}
        );
    },

    /**
     * Rerolls all Top 1–2–3 rewards (and pending contest profile if pending) for a Quiz queue slot.
     *
     * @param id - MongoDB ObjectId of the queued or pending_confirm slot
     * @returns Confirmation message and updated slot
     */
    async rerollQuizSlot(id: string): Promise<{ message: string; slot: QuizRewardQueueSlotDTO }> {
        return httpClient.post<{ message: string; slot: QuizRewardQueueSlotDTO }>(
            `/admin/weekly-reward-pool/quiz/slots/${id}/reroll`,
            {}
        );
    },

    /**
     * Confirms a pending_confirm Quiz slot and atomically creates the weekly Quiz contest.
     *
     * @param id - MongoDB ObjectId of the pending_confirm slot
     * @returns Confirmation message, created QuizEventDTO, and consumed slot
     */
    async confirmPendingQuizSlot(
        id: string
    ): Promise<{ message: string; event: QuizEventDTO; slot: QuizRewardQueueSlotDTO }> {
        return httpClient.post<{ message: string; event: QuizEventDTO; slot: QuizRewardQueueSlotDTO }>(
            `/admin/weekly-reward-pool/quiz/slots/${id}/confirm`,
            {}
        );
    },

    /**
     * Cancels and deletes a pending_confirm Quiz reward slot without creating a contest.
     *
     * @param id - MongoDB ObjectId of the pending_confirm slot
     * @returns Confirmation message
     */
    async cancelPendingQuizSlot(id: string): Promise<{ success?: boolean; message: string }> {
        return httpClient.delete<{ success?: boolean; message: string }>(
            `/admin/weekly-reward-pool/quiz/slots/${id}`
        );
    },
};
