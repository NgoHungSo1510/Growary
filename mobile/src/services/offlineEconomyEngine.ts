import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    getCachedSnapshot,
    setCachedSnapshot,
    recordPendingDelta,
    clearPendingDelta,
    getPendingDeltasSummary,
    SNAPSHOT_KEYS,
} from './offlineSnapshotStore';
import { enqueueOfflineAction, generateIdempotencyKey } from './offlineSyncService';
import { cancelTaskNotificationsOnComplete } from './notifications';
import { DailyPlan, DailyTask, PenaltyConfig, SeasonPassMyProgressResponse, User } from '../types';
import { evaluateVaultUnlock, recalculatePassMetrics } from '../utils/seasonPassHelpers';

export { clearPendingDelta };

export const PASS_TASK_XP = 12;
export const PASS_TASK_XP_DAILY_CAP = 10;

export interface OptimisticTaskRewards {
    coins: number;
    xp: number;
    isLate: boolean;
    latePercentage: number;
    attackPointsAdded: number;
}

/**
 * Returns sum of all currently un-synced currency deltas (RV-01).
 */
export function getPendingCurrencyDeltas(): { coins: number; xp: number } {
    return getPendingDeltasSummary();
}

/**
 * Calculates late penalty deduction according to penalty config thresholds.
 */
function calculateTaskLatePenalty(
    task: DailyTask,
    currentTime: Date,
    penaltyConfig: PenaltyConfig | null
): { isLate: boolean; latePercentage: number } {
    if (!task.scheduledTime || !penaltyConfig?.lateThresholds?.length) {
        return { isLate: false, latePercentage: 0 };
    }

    const [hours, minutes] = task.scheduledTime.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) {
        return { isLate: false, latePercentage: 0 };
    }

    const scheduledDate = new Date(currentTime);
    scheduledDate.setHours(hours, minutes, 0, 0);
    const duration = task.durationMinutes && task.durationMinutes > 0 ? task.durationMinutes : 15;
    scheduledDate.setMinutes(scheduledDate.getMinutes() + duration);

    const diffMinutes = Math.floor((currentTime.getTime() - scheduledDate.getTime()) / 60000);
    if (diffMinutes < 15) {
        return { isLate: false, latePercentage: 0 };
    }

    let highestDeduction = 0;
    for (const t of penaltyConfig.lateThresholds) {
        if (diffMinutes >= t.thresholdMinutes && t.deductionPercentage > highestDeduction) {
            highestDeduction = t.deductionPercentage;
        }
    }

    return {
        isLate: highestDeduction > 0,
        latePercentage: highestDeduction,
    };
}

/**
 * Applies optimistic task completion offline: calculates XP/coins with late penalty,
 * adds Boss attack points, increments Season Pass XP, manages proof photos safely,
 * and enqueues the action for background sync.
 */
export async function applyOfflineTaskCompletion(params: {
    plan: DailyPlan;
    taskIndex: number;
    proofImageBase64?: string;
    userId?: string;
    idempotencyKey?: string;
}): Promise<{
    updatedPlan: DailyPlan;
    updatedUser: User | null;
    optimisticRewards: OptimisticTaskRewards;
}> {
    const { plan, taskIndex, proofImageBase64, userId } = params;
    const task = plan.tasks[taskIndex];
    if (!task) {
        throw new Error('Task not found at index');
    }

    const now = new Date();
    const penaltyConfig = await getCachedSnapshot<PenaltyConfig>(SNAPSHOT_KEYS.PENALTY_CONFIG);
    const { isLate, latePercentage } = calculateTaskLatePenalty(task, now, penaltyConfig);

    const baseCoins = task.coinReward ?? 5;
    const baseXp = task.pointsReward;
    const penaltyMultiplier = isLate ? Math.max(0, 1 - latePercentage / 100) : 1;

    const finalCoins = Math.max(1, Math.floor(baseCoins * penaltyMultiplier));
    const finalXp = Math.max(1, Math.floor(baseXp * penaltyMultiplier));
    const attackPointsAdded = finalXp;

    // Merge with cached plan so fields like backlogFromPreviousDay, date, user are never lost
    const cachedPlan = await getCachedSnapshot<DailyPlan>(SNAPSHOT_KEYS.TODAY_PLAN);
    const basePlan: DailyPlan = {
        ...(cachedPlan || {}),
        ...plan,
        backlogFromPreviousDay: Array.isArray(plan.backlogFromPreviousDay)
            ? plan.backlogFromPreviousDay
            : Array.isArray(cachedPlan?.backlogFromPreviousDay)
            ? cachedPlan.backlogFromPreviousDay
            : [],
    };

    // Update DailyPlan
    const nextTasks = [...basePlan.tasks];
    nextTasks[taskIndex] = {
        ...task,
        isCompleted: true,
        completedAt: now.toISOString(),
    };
    const updatedPlan: DailyPlan = {
        ...basePlan,
        tasks: nextTasks,
    };
    await setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, updatedPlan);

    // Update User profile snapshot (sync both snapshot store & AuthContext cache)
    let updatedUser = await getCachedSnapshot<User>(SNAPSHOT_KEYS.USER_PROFILE);
    if (!updatedUser) {
        try {
            const rawAuthUser = await AsyncStorage.getItem('cachedUserProfile');
            if (rawAuthUser) {
                updatedUser = JSON.parse(rawAuthUser) as User;
            }
        } catch {
            // ignore
        }
    }
    if (updatedUser) {
        updatedUser = {
            ...updatedUser,
            coins: (updatedUser.coins || 0) + finalCoins,
            xp: (updatedUser.xp || 0) + finalXp,
            currentPoints: (updatedUser.currentPoints || 0) + finalXp,
            totalPointsEarned: (updatedUser.totalPointsEarned || 0) + finalXp,
        };
        await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, updatedUser);
        await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(updatedUser)).catch(() => {});
    }

    // Update Boss attack points snapshot
    const activeBosses = await getCachedSnapshot<Record<string, unknown>>(SNAPSHOT_KEYS.BOSS_ACTIVE);
    if (activeBosses && Array.isArray((activeBosses as { userRecords?: { attackPoints: number }[] }).userRecords)) {
        for (const record of (activeBosses as { userRecords: { attackPoints: number }[] }).userRecords) {
            record.attackPoints = (record.attackPoints || 0) + attackPointsAdded;
        }
        await setCachedSnapshot(SNAPSHOT_KEYS.BOSS_ACTIVE, activeBosses);
    }

    // Update Season Pass snapshot (RV-06: 12 XP per task, cap at 10 + task_complete quest progress)
    const cachedPass = await getCachedSnapshot<
        SeasonPassMyProgressResponse & { _offlineTaskXpDay?: string; _offlineTaskXpCount?: number }
    >(SNAPSHOT_KEYS.SEASON_PASS);
    if (cachedPass && typeof cachedPass === 'object' && cachedPass.progress) {
        const vnDayKey = new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const dayCount = cachedPass._offlineTaskXpDay === vnDayKey ? (cachedPass._offlineTaskXpCount ?? 0) : 0;
        let changed = false;

        if (dayCount < PASS_TASK_XP_DAILY_CAP) {
            cachedPass._offlineTaskXpDay = vnDayKey;
            cachedPass._offlineTaskXpCount = dayCount + 1;
            const nextTotalXp = (cachedPass.progress.totalPassXp ?? 0) + PASS_TASK_XP;
            const metrics = recalculatePassMetrics(nextTotalXp, cachedPass.season?.tiers);
            cachedPass.progress = {
                ...cachedPass.progress,
                ...metrics,
                totalPassXp: nextTotalXp,
                highestLevelReached: Math.max(cachedPass.progress.highestLevelReached ?? 1, metrics.currentLevel),
            };
            if (cachedPass.season?.endDate) {
                const vaultCheck = evaluateVaultUnlock(metrics.currentLevel, cachedPass.season.endDate, {
                    withdrawLevel: cachedPass.season.vaultWithdrawLevel,
                    lastDays: cachedPass.season.vaultLastDays,
                });
                cachedPass.canWithdrawVault = vaultCheck.allowed;
                cachedPass.vaultUnlockReason = vaultCheck.reason;
            }
            changed = true;
        }

        if (Array.isArray(cachedPass.quests)) {
            for (const quest of cachedPass.quests) {
                if (quest.activityType === 'task_complete') {
                    quest.progress = quest.progressMode === 'max'
                        ? Math.max(quest.progress, 1)
                        : quest.progress + 1;
                    quest.isCompleted = quest.progress >= quest.targetCount;
                    changed = true;
                }
            }
        }

        if (changed) {
            await setCachedSnapshot(SNAPSHOT_KEYS.SEASON_PASS, cachedPass);
        }
    }

    // RV-07: Store proof image under a separate key ONLY if safe size & <= 5 pending proofs.
    // Never embed raw base64 inside the queue JSON! If storage fails or exceeds cap,
    // gracefully fall back to timestamp-only confirmation so the task is never marked late.
    const idempotencyKey = params.idempotencyKey || generateIdempotencyKey();
    const MAX_OFFLINE_PROOF_CHARS = 350_000;
    const MAX_PENDING_PROOFS = 5;
    let proofStorageKey: string | undefined;

    if (proofImageBase64 && proofImageBase64.length <= MAX_OFFLINE_PROOF_CHARS) {
        try {
            const allKeys = await AsyncStorage.getAllKeys();
            const existingProofs = allKeys.filter((k) => k.startsWith('@growary:offline_proof:'));
            if (existingProofs.length < MAX_PENDING_PROOFS) {
                const candidateKey = `@growary:offline_proof:${userId || 'default'}:${idempotencyKey}`;
                await AsyncStorage.setItem(candidateKey, proofImageBase64);
                proofStorageKey = candidateKey;
            }
        } catch {
            // Gracefully skip image cache on storage error; completion timestamp is still preserved
            proofStorageKey = undefined;
        }
    }

    // Record pending delta
    recordPendingDelta(idempotencyKey, {
        coins: finalCoins,
        xp: finalXp,
    });

    // Enqueue offline action (timestamp preserved in clientTimestamp for late-penalty check)
    await enqueueOfflineAction({
        type: 'COMPLETE_TASK',
        idempotencyKey,
        payload: {
            planId: basePlan._id,
            taskIndex,
            ...(proofStorageKey ? { proofStorageKey } : {}),
            completedAt: now.toISOString(),
        },
        userId,
    });

    // Cancel notification for this task
    await cancelTaskNotificationsOnComplete(task._id);

    return {
        updatedPlan,
        updatedUser,
        optimisticRewards: {
            coins: finalCoins,
            xp: finalXp,
            isLate,
            latePercentage,
            attackPointsAdded,
        },
    };
}

/**
 * Updates cached user currency directly from offline engine events.
 */
export async function applyOfflineCurrencyDelta(delta: {
    coinsDelta?: number;
    xpDelta?: number;
    ticketsDelta?: number;
}): Promise<User | null> {
    const user = await getCachedSnapshot<User>(SNAPSHOT_KEYS.USER_PROFILE);
    if (!user) return null;

    const updated: User = {
        ...user,
        coins: Math.max(0, (user.coins || 0) + (delta.coinsDelta || 0)),
        currentPoints: Math.max(0, (user.currentPoints || 0) + (delta.xpDelta || 0)),
        gachaTickets: Math.max(0, (user.gachaTickets || 0) + (delta.ticketsDelta || 0)),
    };

    await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, updated);
    return updated;
}
