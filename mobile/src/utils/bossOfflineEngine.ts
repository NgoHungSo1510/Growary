import {
    BossAttackResultDTO,
    BossCollectionWithProgress,
    MiniGameType,
    BossStatus,
} from '../../../shared/types/boss';
import {
    getCachedSnapshot,
    setCachedSnapshot,
    SNAPSHOT_KEYS,
} from '../services/offlineSnapshotStore';
import { enqueueOfflineAction } from '../services/offlineSyncService';
import { buildEventCacheKey, setEventCache } from './eventCache';

export const MYSTERY_TITLES = [
    'Nhân vật bí ẩn nào đây?',
    'Liệu bạn có kịp mở khóa nhân vật lần này không?',
    'Một bóng đen bí ẩn đang chờ bạn...',
    'Hãy thu thập sức mạnh để giải mã!',
    'Bí ẩn sắp được hé lộ!',
];

/**
 * Formats the ISO week range label for an active boss week.
 * @param weekActivatedAt - ISO timestamp when the boss week became active
 * @returns Week label string (e.g. `W48 (30/11 - 6/12)` or `HOT EVENT`)
 */
export function getBossWeekLabel(weekActivatedAt?: string): string {
    if (!weekActivatedAt) return 'HOT EVENT';
    const d = new Date(weekActivatedAt);
    const dEnd = new Date(d);
    dEnd.setDate(dEnd.getDate() + 6);
    const utcDate = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - (utcDate.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
    const weekNumber = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `W${weekNumber} (${d.getDate()}/${d.getMonth() + 1} - ${dEnd.getDate()}/${dEnd.getMonth() + 1})`;
}

export interface OfflineBossTarget {
    _id: string;
    title: string;
    currentHp: number;
    status?: string;
}

export interface OfflineBossRecord {
    attackPoints: number;
    totalDamageDealt: number;
    accumulatedCoins: number;
    hasUnlockedStory: boolean;
}

export interface ExecuteOfflineBossAttackParams<
    TBoss extends OfflineBossTarget = OfflineBossTarget,
    TRecord extends OfflineBossRecord = OfflineBossRecord
> {
    bosses: TBoss[];
    records: TRecord[];
    targetBossId: string;
    miniGameType: Exclude<MiniGameType, 'random'>;
    miniGameResult: 'critical' | 'normal';
    usePercentage: 0.25 | 0.5 | 0.75 | 1.0;
    questionIndex?: number;
    answerIndex?: number;
    userId?: string;
}

export interface OfflineBossAttackResult<
    TBoss extends OfflineBossTarget = OfflineBossTarget,
    TRecord extends OfflineBossRecord = OfflineBossRecord
> {
    updatedBosses: TBoss[];
    updatedRecords: TRecord[];
    attackResult: BossAttackResultDTO;
}

/**
 * Updates cached boss collections when an offline boss attack defeats one or more bosses.
 * @param defeatedBossIds - Set of boss IDs whose HP reached 0 or below
 */
async function syncUnlockedBossesInCollectionCache(defeatedBossIds: Set<string>): Promise<void> {
    if (defeatedBossIds.size === 0) return;
    const cachedCollections = await getCachedSnapshot<BossCollectionWithProgress[]>(
        SNAPSHOT_KEYS.BOSS_COLLECTIONS
    );
    if (!Array.isArray(cachedCollections) || cachedCollections.length === 0) return;

    let anyUpdated = false;
    const nextCollections = cachedCollections.map((item) => {
        let collectionChanged = false;
        const nextBosses = item.bosses.map((boss) => {
            if (defeatedBossIds.has(String(boss._id)) && !boss.isUnlocked) {
                collectionChanged = true;
                return { ...boss, isUnlocked: true };
            }
            return boss;
        });

        if (!collectionChanged) return item;

        anyUpdated = true;
        const unlockedCount = nextBosses.filter((b) => b.isUnlocked).length;
        const totalCount = item.userProgress.totalCount || nextBosses.length;
        const isCompleted = totalCount > 0 && unlockedCount >= totalCount;

        return {
            ...item,
            bosses: nextBosses,
            userProgress: {
                ...item.userProgress,
                unlockedCount,
                totalCount,
                isCompleted,
            },
        };
    });

    if (anyUpdated) {
        await setCachedSnapshot(SNAPSHOT_KEYS.BOSS_COLLECTIONS, nextCollections);
    }
}

/**
 * Executes optimistic boss battle offline with damage overflow to sibling boss (A2 / RV-05 / AUD-06).
 * Also updates `SNAPSHOT_KEYS.BOSS_COLLECTIONS` immediately when any attacked boss reaches 0 HP.
 * @param params - Attack parameters including current bosses, records, target boss, and minigame outcome
 * @returns Updated bosses, updated records, and optimistic attack result DTO
 */
export async function executeOfflineBossAttack<
    TBoss extends OfflineBossTarget,
    TRecord extends OfflineBossRecord
>(
    params: ExecuteOfflineBossAttackParams<TBoss, TRecord>
): Promise<OfflineBossAttackResult<TBoss, TRecord>> {
    const {
        bosses,
        records,
        targetBossId,
        miniGameType,
        miniGameResult,
        usePercentage,
        questionIndex,
        answerIndex,
        userId,
    } = params;

    const targetIndex = bosses.findIndex((b) => b._id === targetBossId);
    if (targetIndex === -1) {
        throw new Error('Không tìm thấy nhân vật mục tiêu');
    }

    const bossA: TBoss = { ...bosses[targetIndex] };
    const userRecord: TRecord = records[targetIndex]
        ? { ...records[targetIndex] }
        : ({
              totalDamageDealt: 0,
              accumulatedCoins: 0,
              attackPoints: 0,
              hasUnlockedStory: false,
          } as TRecord);

    if (userRecord.attackPoints <= 0) {
        throw new Error('Bạn không còn điểm tấn công');
    }

    const pointsToUse = Math.floor(userRecord.attackPoints * usePercentage);
    const multiplier = miniGameResult === 'critical' ? 1.5 : 0.75;
    const potentialDamage = Math.floor(pointsToUse * multiplier);

    // Damage to Primary Boss
    const actualDamageOnBossA = Math.min(bossA.currentHp, potentialDamage);
    bossA.currentHp = Math.max(0, bossA.currentHp - actualDamageOnBossA);
    if (bossA.currentHp === 0) {
        bossA.status = 'completed';
    }

    // Damage Overflow to Sibling Boss of current week
    const overflow = potentialDamage - actualDamageOnBossA;
    let overflowDealt = 0;
    let siblingIndex = -1;
    let bossB: TBoss | null = null;

    if (overflow > 0) {
        siblingIndex = bosses.findIndex((b) => b._id !== bossA._id && b.currentHp > 0);
        if (siblingIndex !== -1) {
            bossB = { ...bosses[siblingIndex] };
            overflowDealt = Math.min(bossB.currentHp, overflow);
            bossB.currentHp = Math.max(0, bossB.currentHp - overflowDealt);
            if (bossB.currentHp === 0) {
                bossB.status = 'completed';
            }
        }
    }

    // Refund points if both bosses dead and overflow still leftover
    const leftover = overflow - overflowDealt;
    let refundPoints = 0;
    const bothDead = bossA.currentHp === 0 && (!bossB || bossB.currentHp === 0);
    if (bothDead && leftover > 0) {
        refundPoints = Math.round(leftover / multiplier);
    }

    const netPointsSpent = Math.max(0, pointsToUse - refundPoints);
    const remainingAttackPoints = Math.max(0, userRecord.attackPoints - netPointsSpent);
    userRecord.attackPoints = remainingAttackPoints;
    userRecord.totalDamageDealt = (userRecord.totalDamageDealt || 0) + actualDamageOnBossA;

    const nextBosses = [...bosses];
    nextBosses[targetIndex] = bossA;

    // Sync shared weekly attackPoints across all BossRecords (AUD-06)
    const nextRecords = records.map((rec) => ({
        ...rec,
        attackPoints: remainingAttackPoints,
    }));
    nextRecords[targetIndex] = userRecord;

    if (siblingIndex !== -1 && bossB) {
        nextBosses[siblingIndex] = bossB;
        if (nextRecords[siblingIndex]) {
            nextRecords[siblingIndex] = {
                ...nextRecords[siblingIndex],
                totalDamageDealt: (nextRecords[siblingIndex].totalDamageDealt || 0) + overflowDealt,
            };
        }
    }

    const totalDamageDealt = actualDamageOnBossA + overflowDealt;

    // Cache snapshots
    await setCachedSnapshot(SNAPSHOT_KEYS.BOSS_ACTIVE, {
        activeBosses: nextBosses,
        userRecords: nextRecords,
    });
    const payloadKey = buildEventCacheKey('active_bosses_payload', userId);
    await setEventCache(payloadKey, {
        activeBosses: nextBosses,
        userRecords: nextRecords,
    });

    const defeatedBossIds = new Set<string>();
    if (bossA.currentHp <= 0) {
        defeatedBossIds.add(String(bossA._id));
    }
    if (bossB && bossB.currentHp <= 0) {
        defeatedBossIds.add(String(bossB._id));
    }
    await syncUnlockedBossesInCollectionCache(defeatedBossIds);

    // Enqueue offline action
    await enqueueOfflineAction({
        type: 'BOSS_ATTACK',
        payload: {
            bossId: targetBossId,
            pointsSpent: netPointsSpent,
            earnedDamage: totalDamageDealt,
            miniGameType,
            isCritical: miniGameResult === 'critical',
            questionIndex,
            answerIndex,
        },
        userId,
    });

    const attackResult: BossAttackResultDTO = {
        success: true,
        actualDamage: totalDamageDealt,
        overflowDamageDealt: overflowDealt > 0 ? overflowDealt : undefined,
        overflowBossId: bossB?._id,
        overflowBossTitle: bossB?.title,
        overflowBossCurrentHp: bossB?.currentHp,
        refundPoints,
        isCritical: miniGameResult === 'critical',
        bossCurrentHp: bossA.currentHp,
        bossStatus: bossA.status as BossStatus,
        userAttackPoints: userRecord.attackPoints,
        userTotalDamage: userRecord.totalDamageDealt,
        isOfflineQueued: true,
    };

    return {
        updatedBosses: nextBosses,
        updatedRecords: nextRecords,
        attackResult,
    };
}

