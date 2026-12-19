import { httpClient } from './client';
import {
    QuizDifficulty,
    QuizEventDTO,
    QuizEventStatus,
    QuizRewardQueueSlotDTO,
    QuizTopicAdminDTO,
    QuizTopicDTO,
    QuizQuestionAdminDTO,
    QuizWeeklyAutoConfigDTO,
    QuizStreakRewardConfigDTO,
    QuizScheduleThreeMonthsResponseDTO,
} from '@shared';

export type CreateWeeklyQuizEventResponse =
    | { requiresConfirmation?: false; message?: string; event: QuizEventDTO; consumedSlotId?: string }
    | { requiresConfirmation: true; message: string; pendingSlot: QuizRewardQueueSlotDTO };

export interface QuizEventStatsDTO {
    totalPlayers: number;
    totalAttempts: number;
    avgCorrect: string;
    totalCoinsDistributed: number;
}

export interface WeeklyQuizWinnerDTO {
    rank: number;
    userId: string;
    score: number;
    boxName: string;
}

export interface DistributeQuizRewardsResponse {
    alreadyDistributed: boolean;
    result: {
        eventId: string;
        distributedCount: number;
        winners: WeeklyQuizWinnerDTO[];
    };
}

export interface GetQuizQuestionsParams {
    page?: number;
    limit?: number;
    topicId?: string;
    difficulty?: QuizDifficulty | '';
    grade?: number | '';
    search?: string;
}

export interface PaginatedQuizQuestionsResponse {
    questions: QuizQuestionAdminDTO[];
    total: number;
    page: number;
    totalPages: number;
}

/**
 * Admin API service for quiz event, topic, and question management.
 */
export const quizService = {
    /**
     * Lists all quiz events.
     *
     * @returns Object containing array of quiz event DTOs
     */
    async getQuizEvents(): Promise<{ events: QuizEventDTO[] }> {
        return httpClient.get<{ events: QuizEventDTO[] }>('/admin/quiz/events');
    },

    /**
     * Creates a new quiz event.
     *
     * @param data Partial quiz event fields
     * @returns Created quiz event DTO
     */
    async createQuizEvent(data: Partial<QuizEventDTO>): Promise<{ event: QuizEventDTO }> {
        return httpClient.post<{ event: QuizEventDTO }>('/admin/quiz/events', data);
    },

    /**
     * Updates an existing quiz event.
     *
     * @param id Quiz event ID
     * @param data Partial quiz event fields to update
     * @returns Updated quiz event DTO
     */
    async updateQuizEvent(id: string, data: Partial<QuizEventDTO>): Promise<{ event: QuizEventDTO }> {
        return httpClient.put<{ event: QuizEventDTO }>(`/admin/quiz/events/${id}`, data);
    },

    /**
     * Deletes a quiz event by ID.
     *
     * @param id Quiz event ID
     * @returns Deletion confirmation
     */
    async deleteQuizEvent(id: string): Promise<{ success: boolean }> {
        return httpClient.delete<{ success: boolean }>(`/admin/quiz/events/${id}`);
    },

    /**
     * Lists all quiz topics with their aggregated question counts.
     *
     * @returns Object containing array of admin topic DTOs
     */
    async getQuizTopics(): Promise<{ topics: QuizTopicAdminDTO[] }> {
        return httpClient.get<{ topics: QuizTopicAdminDTO[] }>('/admin/quiz/topics');
    },

    /**
     * Creates a new quiz topic.
     *
     * @param data Partial quiz topic fields
     * @returns Created quiz topic DTO
     */
    async createQuizTopic(data: Partial<QuizTopicDTO>): Promise<{ topic: QuizTopicDTO }> {
        return httpClient.post<{ topic: QuizTopicDTO }>('/admin/quiz/topics', data);
    },

    /**
     * Updates an existing quiz topic.
     *
     * @param id Quiz topic ID
     * @param data Partial quiz topic fields to update
     * @returns Updated quiz topic DTO
     */
    async updateQuizTopic(id: string, data: Partial<QuizTopicDTO>): Promise<{ topic: QuizTopicDTO }> {
        return httpClient.put<{ topic: QuizTopicDTO }>(`/admin/quiz/topics/${id}`, data);
    },

    /**
     * Lists quiz questions with server-side filtering and pagination.
     *
     * @param params Optional topicId string or structured filter/pagination params
     * @returns Paginated quiz questions response
     */
    async getQuizQuestions(
        params?: string | GetQuizQuestionsParams
    ): Promise<PaginatedQuizQuestionsResponse> {
        const normalized: GetQuizQuestionsParams =
            typeof params === 'string' ? { topicId: params } : (params ?? {});
        const searchParams = new URLSearchParams();
        if (normalized.page) searchParams.set('page', String(normalized.page));
        if (normalized.limit) searchParams.set('limit', String(normalized.limit));
        if (normalized.topicId) searchParams.set('topicId', normalized.topicId);
        if (normalized.difficulty) searchParams.set('difficulty', normalized.difficulty);
        if (normalized.grade !== undefined && normalized.grade !== '') {
            searchParams.set('grade', String(normalized.grade));
        }
        if (normalized.search?.trim()) searchParams.set('search', normalized.search.trim());

        const qs = searchParams.toString();
        return httpClient.get<PaginatedQuizQuestionsResponse>(
            `/admin/quiz/questions${qs ? `?${qs}` : ''}`
        );
    },

    /**
     * Creates a new quiz question.
     *
     * @param data Partial quiz question fields
     * @returns Created quiz question DTO
     */
    async createQuizQuestion(
        data: Partial<QuizQuestionAdminDTO>
    ): Promise<{ question: QuizQuestionAdminDTO }> {
        return httpClient.post<{ question: QuizQuestionAdminDTO }>('/admin/quiz/questions', data);
    },

    /**
     * Updates an existing quiz question.
     *
     * @param id Quiz question ID
     * @param data Partial quiz question fields to update
     * @returns Updated quiz question DTO
     */
    async updateQuizQuestion(
        id: string,
        data: Partial<QuizQuestionAdminDTO>
    ): Promise<{ question: QuizQuestionAdminDTO }> {
        return httpClient.put<{ question: QuizQuestionAdminDTO }>(`/admin/quiz/questions/${id}`, data);
    },

    /**
     * Deletes a quiz question by ID.
     *
     * @param id Quiz question ID
     * @returns Deletion confirmation
     */
    async deleteQuizQuestion(id: string): Promise<{ success: boolean }> {
        return httpClient.delete<{ success: boolean }>(`/admin/quiz/questions/${id}`);
    },

    /**
     * Gets aggregated statistics for a quiz event.
     *
     * @param eventId Quiz event ID
     * @returns Event stats summary
     */
    async getQuizEventStats(eventId: string): Promise<QuizEventStatsDTO> {
        return httpClient.get<QuizEventStatsDTO>(`/admin/quiz/events/${eventId}/stats`);
    },

    /**
     * Transitions the lifecycle status of a quiz event (upcoming, active, paused, completed).
     *
     * @param id Quiz event ID
     * @param status Target lifecycle status
     * @returns Updated quiz event DTO
     */
    async updateEventStatus(id: string, status: QuizEventStatus): Promise<{ event: QuizEventDTO }> {
        return httpClient.patch<{ event: QuizEventDTO }>(`/admin/quiz/events/${id}/status`, { status });
    },

    /**
     * Reads the weekly quiz auto-rotation configuration.
     *
     * @returns Object containing normalized weekly auto-rotation config
     */
    async getWeeklyConfig(): Promise<{ config: QuizWeeklyAutoConfigDTO }> {
        return httpClient.get<{ config: QuizWeeklyAutoConfigDTO }>('/admin/quiz/weekly-config');
    },

    /**
     * Updates the weekly quiz auto-rotation configuration.
     *
     * @param data Weekly auto-rotation config payload
     * @returns Object containing saved weekly auto-rotation config
     */
    async updateWeeklyConfig(data: QuizWeeklyAutoConfigDTO): Promise<{ config: QuizWeeklyAutoConfigDTO }> {
        return httpClient.put<{ config: QuizWeeklyAutoConfigDTO }>('/admin/quiz/weekly-config', data);
    },

    /**
     * Reads the Admin-configurable quiz streak milestones and perfect/speed bonus configuration.
     *
     * @returns Object containing normalized QuizStreakRewardConfigDTO
     */
    async getStreakConfig(): Promise<{ config: QuizStreakRewardConfigDTO }> {
        return httpClient.get<{ config: QuizStreakRewardConfigDTO }>('/admin/quiz/streak-config');
    },

    /**
     * Updates the Admin-configurable quiz streak milestones and perfect/speed bonus configuration.
     *
     * @param data Validated QuizStreakRewardConfigDTO payload
     * @returns Confirmation message and normalized saved config
     */
    async updateStreakConfig(
        data: QuizStreakRewardConfigDTO
    ): Promise<{ message: string; config: QuizStreakRewardConfigDTO }> {
        return httpClient.put<{ message: string; config: QuizStreakRewardConfigDTO }>(
            '/admin/quiz/streak-config',
            data
        );
    },

    /**
     * Manually creates the current VN week's quiz contest using the oldest queued reward slot (201)
     * or returns a pending_confirm preview slot when the reward queue is empty (202).
     *
     * @returns Created weekly quiz event or pending confirmation slot payload
     */
    async createWeeklyEvent(): Promise<CreateWeeklyQuizEventResponse> {
        return httpClient.post<CreateWeeklyQuizEventResponse>('/admin/quiz/events/create-weekly');
    },

    /**
     * Schedules up to 12 consecutive weekly quiz contests (3 months, 3 attempts/day) idempotently.
     *
     * @param payload Optional startDate and override questionsPerAttempt / rewardPerCorrect
     * @returns Created and skipped weeks summary with created events
     */
    async scheduleThreeMonthQuiz(payload?: {
        startDate?: string;
        questionsPerAttempt?: number;
        rewardPerCorrect?: number;
    }): Promise<QuizScheduleThreeMonthsResponseDTO> {
        return httpClient.post<QuizScheduleThreeMonthsResponseDTO>(
            '/admin/quiz/events/schedule-3-months',
            payload ?? {}
        );
    },

    /**
     * Triggers idempotent Top 1-2-3 reward distribution for a quiz event.
     *
     * @param id Quiz event ID
     * @returns Distribution summary and alreadyDistributed flag
     */
    async distributeEventRewards(id: string): Promise<DistributeQuizRewardsResponse> {
        return httpClient.post<DistributeQuizRewardsResponse>(`/admin/quiz/events/${id}/distribute-rewards`);
    },
};
