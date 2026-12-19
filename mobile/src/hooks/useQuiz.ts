import { useState, useEffect, useRef, useCallback } from 'react';
import {
    QuizStatusResponse,
    QuizSessionDTO,
    QuizAnswerResult,
    QuizCompleteResult,
    QuizLeaderboardResponse,
    OfflineQuizPackResponse,
    OfflineQuizTopicBundle,
    OfflineQuizAttemptSyncPayload,
    QuizStreakRewardConfigDTO,
} from '@shared';
import { quizService } from '../services/quizService';
import { showApiError } from '../utils/errorHandler';
import { isNetworkOrServerSleepError } from '../services/serverReachability';
import {
    getCachedSnapshot,
    getCachedSnapshotSync,
    setCachedSnapshot,
    removeCachedSnapshot,
    SNAPSHOT_KEYS,
} from '../services/offlineSnapshotStore';
import {
    initOfflineQuizSession,
    verifyOfflineAnswer,
    completeOfflineQuizAttempt,
} from '../utils/quizOfflineEngine';

export type QuizPhase = 'loading' | 'lobby' | 'countdown' | 'question' | 'answer_reveal' | 'result';

export interface UseQuizReturn {
    phase: QuizPhase;
    status: QuizStatusResponse | null;
    inactiveMessage: string | null;
    session: QuizSessionDTO | null;
    currentIndex: number;
    timeLeft: number;
    countdown: number;
    selectedIndex: number | null;
    lastAnswer: QuizAnswerResult | null;
    streakCount: number;
    result: QuizCompleteResult | null;
    leaderboard: QuizLeaderboardResponse | null;
    leaderboardLoading: boolean;
    isBusy: boolean;
    start: () => Promise<void>;
    answer: (index: number) => Promise<void>;
    backToLobby: () => Promise<void>;
    loadLeaderboard: (eventIdOverride?: string, silent?: boolean) => Promise<void>;
}

// Countdown 3s + Reveal 3s = 6s transition. Server grace is 5s.
const COUNTDOWN_SECONDS = 3;
const ANSWER_REVEAL_MS = 3000;
const DEFAULT_QUESTION_TIME_SEC = 30;
const QUIZ_INACTIVE_MESSAGE = 'Cuộc thi hiện đang tạm dừng hoặc chưa mở';

/**
 * Custom React Hook managing Quiz state machine, timing, and API orchestration.
 *
 * @returns Quiz state, active status message, and action handlers
 */
export function useQuiz(): UseQuizReturn {
    const initialCachedStatus = getCachedSnapshotSync<QuizStatusResponse>(SNAPSHOT_KEYS.QUIZ_STATUS);
    const [phase, setPhase] = useState<QuizPhase>(() => (initialCachedStatus ? 'lobby' : 'loading'));
    const [status, setStatus] = useState<QuizStatusResponse | null>(() => initialCachedStatus);
    const [session, setSession] = useState<QuizSessionDTO | null>(null);
    const [currentIndex, setCurrentIndex] = useState<number>(0);
    const [timeLeft, setTimeLeft] = useState<number>(DEFAULT_QUESTION_TIME_SEC);
    const [countdown, setCountdown] = useState<number>(COUNTDOWN_SECONDS);
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [lastAnswer, setLastAnswer] = useState<QuizAnswerResult | null>(null);
    const [streakCount, setStreakCount] = useState<number>(0);
    const [result, setResult] = useState<QuizCompleteResult | null>(null);
    const [leaderboard, setLeaderboard] = useState<QuizLeaderboardResponse | null>(null);
    const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(() => Boolean(initialCachedStatus?.hasActiveEvent));
    const [isBusy, setIsBusy] = useState<boolean>(false);

    const statusRef = useRef<QuizStatusResponse | null>(initialCachedStatus);
    statusRef.current = status;
    const isSubmittingRef = useRef<boolean>(false);
    const questionShownAtRef = useRef<number>(Date.now());
    const questionDeadlineRef = useRef<number>(0);
    const sessionRef = useRef<QuizSessionDTO | null>(null);
    const currentIndexRef = useRef<number>(0);
    const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isMountedRef = useRef<boolean>(true);
    const offlineContextRef = useRef<{
        packBundle: OfflineQuizTopicBundle;
        answers: OfflineQuizAttemptSyncPayload['answers'];
        startedAt: string;
        eventId: string;
        rewardPerCorrect: number;
        streakRewardConfig?: QuizStreakRewardConfigDTO;
    } | null>(null);

    const clearTimers = useCallback(() => {
        if (timerIntervalRef.current) { clearInterval(timerIntervalRef.current); timerIntervalRef.current = null; }
        if (transitionTimeoutRef.current) { clearTimeout(transitionTimeoutRef.current); transitionTimeoutRef.current = null; }
    }, []);

    const loadLeaderboard = useCallback(async (eventIdOverride?: string, silent = false) => {
        try {
            if (isMountedRef.current) setLeaderboardLoading(true);
            const data = await quizService.getLeaderboard(eventIdOverride ?? statusRef.current?.event?._id);
            if (isMountedRef.current) setLeaderboard(data);
        } catch (error) {
            if (isMountedRef.current && !silent) showApiError(error, 'Không thể tải Bảng Vàng');
        } finally {
            if (isMountedRef.current) setLeaderboardLoading(false);
        }
    }, []);

    const fetchStatus = useCallback(async () => {
        try {
            const cachedStatus = await getCachedSnapshot<QuizStatusResponse>(SNAPSHOT_KEYS.QUIZ_STATUS);
            if (cachedStatus && isMountedRef.current && !statusRef.current) {
                statusRef.current = cachedStatus;
                setStatus(cachedStatus);
                setPhase('lobby');
            }

            // Refresh status & offline pack in background without blocking the Start button if cached
            const [res, packRes] = await Promise.allSettled([quizService.getStatus(), quizService.getOfflinePack()]);

            if (res.status === 'fulfilled' && isMountedRef.current) {
                statusRef.current = res.value;
                setStatus(res.value);
                setPhase('lobby');
                if (res.value.hasActiveEvent) {
                    void loadLeaderboard(res.value.event?._id, true);
                    await setCachedSnapshot(SNAPSHOT_KEYS.QUIZ_STATUS, res.value);
                } else {
                    setLeaderboard(null);
                    setLeaderboardLoading(false);
                    await removeCachedSnapshot(SNAPSHOT_KEYS.QUIZ_STATUS);
                }
            } else if (res.status === 'rejected' && isMountedRef.current) {
                setPhase('lobby');
                setLeaderboardLoading(false);
                if (!statusRef.current) showApiError(res.reason, 'Không thể tải trạng thái trắc nghiệm');
            }

            if (packRes.status === 'fulfilled') {
                if (packRes.value.hasActiveEvent) await setCachedSnapshot(SNAPSHOT_KEYS.QUIZ_OFFLINE_PACK, packRes.value);
                else await removeCachedSnapshot(SNAPSHOT_KEYS.QUIZ_OFFLINE_PACK);
            }
        } catch (error) {
            if (isMountedRef.current) {
                setPhase('lobby');
                setLeaderboardLoading(false);
                if (!statusRef.current) showApiError(error, 'Không thể tải trạng thái trắc nghiệm');
            }
        }
    }, [loadLeaderboard]);

    useEffect(() => {
        isMountedRef.current = true;
        void fetchStatus();
        return () => { isMountedRef.current = false; clearTimers(); };
    }, [fetchStatus, clearTimers]);

    sessionRef.current = session;
    currentIndexRef.current = currentIndex;

    const startQuestion = useCallback((idx: number) => {
        clearTimers();
        const activeSession = sessionRef.current;
        const totalSec = activeSession?.questionTimeSec || DEFAULT_QUESTION_TIME_SEC;
        setCurrentIndex(idx);
        setSelectedIndex(null);
        setLastAnswer(null);
        setTimeLeft(totalSec);
        isSubmittingRef.current = false;

        const now = Date.now();
        questionShownAtRef.current = now;
        questionDeadlineRef.current = now + totalSec * 1000;
        setPhase('question');

        timerIntervalRef.current = setInterval(() => {
            const sec = Math.max(0, Math.ceil((questionDeadlineRef.current - Date.now()) / 1000));
            setTimeLeft(sec);
            if (sec <= 0) {
                if (timerIntervalRef.current) { clearInterval(timerIntervalRef.current); timerIntervalRef.current = null; }
                submitAnswerInternal(-1);
            }
        }, 1000);
    }, [clearTimers]);

    const submitAnswerInternal = useCallback(async (optionIndex: number) => {
        if (isSubmittingRef.current) return;
        isSubmittingRef.current = true;
        clearTimers();
        setSelectedIndex(optionIndex);

        const currentSession = sessionRef.current;
        if (!currentSession) { isSubmittingRef.current = false; return; }
        const currentQuestion = currentSession.questions[currentIndexRef.current];
        if (!currentQuestion) { isSubmittingRef.current = false; return; }

        const rawElapsed = Math.round((Date.now() - questionShownAtRef.current) / 1000);
        const timeSpent = Math.max(0, Math.min(DEFAULT_QUESTION_TIME_SEC, rawElapsed));

        try {
            let res: QuizAnswerResult;
            if (offlineContextRef.current) {
                const offCtx = offlineContextRef.current;
                const qItem = offCtx.packBundle.questions.find((q) => q._id === currentQuestion._id);
                const check = qItem
                    ? await verifyOfflineAnswer(qItem, optionIndex, timeSpent, streakCount, offCtx.streakRewardConfig)
                    : {
                          answerResult: {
                              isCorrect: optionIndex >= 0,
                              correctIndex: optionIndex >= 0 ? optionIndex : 0,
                              isTimeout: optionIndex === -1,
                              streakCount: optionIndex >= 0 ? streakCount + 1 : 0,
                              speedBonusCoins: 0,
                              streakBonusCoins: 0,
                              alreadyAnswered: false,
                          },
                          updatedStreak: optionIndex >= 0 ? streakCount + 1 : 0,
                      };
                offCtx.answers.push({
                    questionId: currentQuestion._id,
                    selectedIndex: optionIndex,
                    timeSpent,
                });
                res = check.answerResult;
            } else {
                res = await quizService.submitAnswer({
                    attemptId: currentSession.attemptId,
                    questionId: currentQuestion._id,
                    selectedIndex: optionIndex,
                    timeSpent,
                });
            }

            if (!isMountedRef.current) return;
            setLastAnswer(res);
            setStreakCount(res.streakCount);
            setPhase('answer_reveal');

            transitionTimeoutRef.current = setTimeout(async () => {
                if (!isMountedRef.current) return;
                const nextIdx = currentIndexRef.current + 1;
                if (nextIdx < currentSession.questions.length) {
                    startQuestion(nextIdx);
                } else {
                    try {
                        setIsBusy(true);
                        let completeRes: QuizCompleteResult;
                        if (offlineContextRef.current) {
                            const offCtx = offlineContextRef.current;
                            completeRes = await completeOfflineQuizAttempt({
                                eventId: offCtx.eventId,
                                topicId: offCtx.packBundle.topic._id,
                                answers: offCtx.answers,
                                packBundle: offCtx.packBundle,
                                startedAt: offCtx.startedAt,
                                rewardPerCorrect: offCtx.rewardPerCorrect,
                                streakRewardConfig: offCtx.streakRewardConfig,
                            });
                            offlineContextRef.current = null;
                        } else {
                            completeRes = await quizService.completeAttempt(currentSession.attemptId);
                            void loadLeaderboard(undefined, true);
                            quizService
                                .getStatus()
                                .then((st) => {
                                    if (isMountedRef.current) setStatus(st);
                                    if (!st.hasActiveEvent) void removeCachedSnapshot(SNAPSHOT_KEYS.QUIZ_STATUS);
                                })
                                .catch(() => undefined);
                        }
                        if (isMountedRef.current) {
                            setResult(completeRes);
                            setPhase('result');
                        }
                    } catch (err) {
                        if (isMountedRef.current) showApiError(err, 'Không thể hoàn thành lượt chơi');
                    } finally {
                        if (isMountedRef.current) { setIsBusy(false); isSubmittingRef.current = false; }
                    }
                }
            }, ANSWER_REVEAL_MS);
        } catch (error) {
            if (isMountedRef.current) { showApiError(error, 'Không thể gửi đáp án'); isSubmittingRef.current = false; }
        }
    }, [clearTimers, startQuestion, streakCount, loadLeaderboard]);

    const answer = useCallback(async (index: number) => {
        await submitAnswerInternal(index);
    }, [submitAnswerInternal]);

    const start = useCallback(async () => {
        if (isBusy) return;
        try {
            setIsBusy(true);
            let newSession: QuizSessionDTO;
            try {
                newSession = await quizService.startAttempt();
                offlineContextRef.current = null;
            } catch (netErr) {
                if (isNetworkOrServerSleepError(netErr)) {
                    const cachedPack = await getCachedSnapshot<OfflineQuizPackResponse>(SNAPSHOT_KEYS.QUIZ_OFFLINE_PACK);
                    if (cachedPack && cachedPack.bundles && cachedPack.bundles.length > 0) {
                        const offlineSetup = initOfflineQuizSession(cachedPack);
                        newSession = offlineSetup.session;
                        offlineContextRef.current = {
                            packBundle: offlineSetup.packBundle,
                            answers: [],
                            startedAt: new Date().toISOString(),
                            eventId: cachedPack.event?._id || 'offline_event',
                            rewardPerCorrect:
                                cachedPack.event?.rewardPerCorrect ??
                                statusRef.current?.event?.rewardPerCorrect ??
                                50,
                            streakRewardConfig:
                                offlineSetup.streakRewardConfig ??
                                statusRef.current?.streakRewardConfig,
                        };
                    } else {
                        throw netErr;
                    }
                } else {
                    throw netErr;
                }
            }

            sessionRef.current = newSession;
            setSession(newSession);
            setCurrentIndex(newSession.currentIndex);
            setStreakCount(newSession.streakCount);
            setLastAnswer(null);
            setResult(null);

            if (newSession.currentIndex >= newSession.questions.length) {
                const completeRes = await quizService.completeAttempt(newSession.attemptId);
                void loadLeaderboard(undefined, true);
                if (isMountedRef.current) { setResult(completeRes); setPhase('result'); }
                return;
            }

            setCountdown(COUNTDOWN_SECONDS);
            setPhase('countdown');
            let cd = COUNTDOWN_SECONDS;
            timerIntervalRef.current = setInterval(() => {
                cd -= 1;
                if (isMountedRef.current) setCountdown(cd);
                if (cd <= 0) {
                    if (timerIntervalRef.current) { clearInterval(timerIntervalRef.current); timerIntervalRef.current = null; }
                    if (isMountedRef.current) startQuestion(newSession.currentIndex);
                }
            }, 1000);
        } catch (error) {
            if (isMountedRef.current) showApiError(error, 'Không thể bắt đầu lượt chơi');
        } finally {
            if (isMountedRef.current) setIsBusy(false);
        }
    }, [isBusy, startQuestion, loadLeaderboard]);

    const backToLobby = useCallback(async () => {
        clearTimers();
        isSubmittingRef.current = false;
        offlineContextRef.current = null;
        setSession(null);
        setResult(null);
        setLastAnswer(null);
        setSelectedIndex(null);
        await fetchStatus();
    }, [clearTimers, fetchStatus]);

    const inactiveMessage = status && !status.hasActiveEvent ? QUIZ_INACTIVE_MESSAGE : null;

    return {
        phase, status, inactiveMessage, session, currentIndex, timeLeft, countdown,
        selectedIndex, lastAnswer, streakCount, result, leaderboard, leaderboardLoading,
        isBusy, start, answer, backToLobby, loadLeaderboard,
    };
}
