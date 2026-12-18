import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Alert } from 'react-native';
import type {
    AvatarFrameConversionRewardDTO,
    AvatarFrameDTO,
    AvatarFrameRarity,
    BossCollectionWithProgress,
} from '@shared';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
    getCachedSnapshot,
    getCachedSnapshotSync,
    setCachedSnapshot,
    getGlobalSyncState,
    SNAPSHOT_KEYS,
} from '../services/offlineSnapshotStore';
import { isNetworkOrServerSleepError } from '../services/serverReachability';
import { showApiError } from '../utils/errorHandler';

/**
 * Optional configuration for {@link useBossCollections}.
 */
export interface UseBossCollectionsOptions {
    autoLoad?: boolean;
}

/**
 * Reward payload returned when claiming a completed Boss Collection reward.
 */
export interface ClaimCollectionRewardResult {
    bonusTickets: number;
    frameReward?: AvatarFrameDTO | null;
    duplicateConversion?: {
        frameName: string;
        rarity: AvatarFrameRarity;
        reward: AvatarFrameConversionRewardDTO;
    } | null;
}

/**
 * Return contract for {@link useBossCollections}.
 */
export interface UseBossCollectionsReturn {
    collections: BossCollectionWithProgress[];
    loading: boolean;
    refreshing: boolean;
    totalUnlocked: number;
    totalBosses: number;
    refresh: (silent?: boolean) => Promise<void>;
    claimCollectionReward: (collectionId: string) => Promise<ClaimCollectionRewardResult | null>;
}

/**
 * Manages boss collections state with instant offline snapshot hydration (`SNAPSHOT_KEYS.BOSS_COLLECTIONS`),
 * background API synchronization, and online-guarded reward claiming.
 * @param options - Hook options; set `autoLoad: false` when caller drives initial fetch via `useFocusEffect`
 * @returns Boss collections list, loading/refreshing flags, aggregate counts, and action handlers
 */
export function useBossCollections(options?: UseBossCollectionsOptions): UseBossCollectionsReturn {
    const autoLoad = options?.autoLoad ?? true;
    const { user, refreshUser } = useAuth();
    const initialSnap = getCachedSnapshotSync<BossCollectionWithProgress[]>(SNAPSHOT_KEYS.BOSS_COLLECTIONS);

    const [collections, setCollections] = useState<BossCollectionWithProgress[]>(() => initialSnap ?? []);
    const [loading, setLoading] = useState<boolean>(() => !initialSnap);
    const [refreshing, setRefreshing] = useState<boolean>(false);

    const isMountedRef = useRef<boolean>(true);
    const claimingRef = useRef<boolean>(false);
    const inflightRefreshRef = useRef<Promise<void> | null>(null);
    const collectionsRef = useRef<BossCollectionWithProgress[]>(collections);
    collectionsRef.current = collections;

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const refresh = useCallback(async (silent = false): Promise<void> => {
        if (inflightRefreshRef.current) {
            return inflightRefreshRef.current;
        }

        const run = (async () => {
            const cached = await getCachedSnapshot<BossCollectionWithProgress[]>(SNAPSHOT_KEYS.BOSS_COLLECTIONS);
            if (cached && isMountedRef.current) {
                setCollections(cached);
                setLoading(false);
            }

            if (!silent && (cached || collectionsRef.current.length > 0)) {
                setRefreshing(true);
            }

            try {
                const res = await apiService.getMyBossCollections();
                if (res?.collections && Array.isArray(res.collections) && isMountedRef.current) {
                    setCollections(res.collections);
                    await setCachedSnapshot(SNAPSHOT_KEYS.BOSS_COLLECTIONS, res.collections);
                }
            } catch {
                // Preserve offline snapshot silently when network or server is unavailable
            } finally {
                inflightRefreshRef.current = null;
                if (isMountedRef.current) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        })();

        inflightRefreshRef.current = run;
        return run;
    }, []);

    useEffect(() => {
        if (autoLoad) {
            void refresh(true);
        }
    }, [autoLoad, user?._id, refresh]);

    const { totalUnlocked, totalBosses } = useMemo(
        () =>
            collections.reduce(
                (acc, item) => ({
                    totalUnlocked: acc.totalUnlocked + (item.userProgress?.unlockedCount || 0),
                    totalBosses: acc.totalBosses + (item.userProgress?.totalCount ?? item.bosses?.length ?? 0),
                }),
                { totalUnlocked: 0, totalBosses: 0 }
            ),
        [collections]
    );

    const claimCollectionReward = useCallback(
        async (collectionId: string): Promise<ClaimCollectionRewardResult | null> => {
            if (claimingRef.current) return null;

            if (getGlobalSyncState().isOffline) {
                Alert.alert('Cần kết nối mạng', 'Cần kết nối mạng để nhận thưởng bộ sưu tập');
                return null;
            }

            claimingRef.current = true;
            try {
                const res = await apiService.claimCollectionReward(collectionId);
                const target = collectionsRef.current.find((c) => c.collection._id === collectionId);
                const bonusTickets =
                    typeof res?.ticketsGranted === 'number'
                        ? res.ticketsGranted
                        : target?.collection.bonusTickets ?? 0;

                const nextCollections = collectionsRef.current.map((c) =>
                    c.collection._id === collectionId
                        ? { ...c, userProgress: { ...c.userProgress, bonusTicketsClaimed: true } }
                        : c
                );

                if (isMountedRef.current) {
                    setCollections(nextCollections);
                }
                await setCachedSnapshot(SNAPSHOT_KEYS.BOSS_COLLECTIONS, nextCollections);
                void refreshUser();
                return {
                    bonusTickets,
                    frameReward: res?.frameReward ?? null,
                    duplicateConversion: res?.duplicateConversion ?? null,
                };
            } catch (error: unknown) {
                if (isNetworkOrServerSleepError(error)) {
                    Alert.alert('Cần kết nối mạng', 'Cần kết nối mạng để nhận thưởng bộ sưu tập');
                    return null;
                }
                showApiError(error, 'Không thể nhận thưởng');
                return null;
            } finally {
                claimingRef.current = false;
            }
        },
        [refreshUser]
    );

    return {
        collections,
        loading,
        refreshing,
        totalUnlocked,
        totalBosses,
        refresh,
        claimCollectionReward,
    };
}
