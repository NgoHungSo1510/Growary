import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
    AvatarFrameDTO,
    GachaItem,
    GachaKeyProgressDTO,
    GachaWeeklyEvent,
    GachaLeaderboardResponse,
    GrantAvatarFrameResultDTO,
    InventoryItem,
} from '@shared';
import { registerAvatarFrameCatalog } from '../utils/avatarFrameMeta';
import { getCachedSnapshot, setCachedSnapshot, SNAPSHOT_KEYS } from '../services/offlineSnapshotStore';
import { enqueueOfflineAction } from '../services/offlineSyncService';
import { applyOfflineCurrencyDelta } from '../services/offlineEconomyEngine';
import { isNetworkOrServerSleepError } from '../services/serverReachability';

export interface CountdownState {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    formatted: string;
    totalMs: number;
}

export interface GachaSpinResult {
    success: boolean;
    wonItem: GachaItem;
    grantedItemDetails?: unknown;
    tierUpgraded?: boolean;
    triggeredPity?: boolean;
    newGachaTier?: number;
    scoreGained?: number;
    keyProgress?: GachaKeyProgressDTO;
    frameGrant?: GrantAvatarFrameResultDTO | null;
    newStats?: {
        coins: number;
        xp: number;
        gachaTickets: number;
        gachaTier: number;
        gachaSpinsInTier?: number;
    };
}

/**
 * Calculates remaining time until Sunday 23:59:59 Vietnam time (UTC+7).
 * @returns Countdown components and formatted label
 */
export function getRemainingTimeUntilSundayVN(): CountdownState {
    const now = new Date();
    const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const day = vnNow.getUTCDay();
    const daysUntilSunday = day === 0 ? 0 : 7 - day;

    const sundayEnd = new Date(vnNow);
    sundayEnd.setUTCDate(vnNow.getUTCDate() + daysUntilSunday);
    sundayEnd.setUTCHours(23, 59, 59, 999);

    const totalMs = Math.max(0, sundayEnd.getTime() - vnNow.getTime());
    const totalSeconds = Math.floor(totalMs / 1000);

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (n: number) => String(n).padStart(2, '0');
    const formatted =
        days > 0
            ? `${days} ngày ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
            : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

    return { totalMs, days, hours, minutes, seconds, formatted };
}

async function refreshInventoryCache(): Promise<void> {
    try {
        const invRes = await apiService.getInventory();
        const validItems = ((invRes?.inventory || []) as InventoryItem[]).filter(
            (it) => it.quantity > 0
        );
        const prev = await getCachedSnapshot<Record<string, unknown>>(SNAPSHOT_KEYS.INVENTORY);
        await setCachedSnapshot(SNAPSHOT_KEYS.INVENTORY, {
            ...(prev || {}),
            inventory: validItems,
        });
    } catch {
        // Ignore background cache refresh errors
    }
}

/**
 * Custom hook managing Gacha wheel items, countdown, leaderboard, and online/offline spin state.
 * @returns Gacha state and action handlers
 */
export function useGacha() {
    const { user, refreshUser } = useAuth();
    const [items, setItems] = useState<GachaItem[]>([]);
    const [currentTier, setCurrentTier] = useState<number>(1);
    const [keyProgress, setKeyProgress] = useState<GachaKeyProgressDTO | null>(null);
    const [weeklyEvent, setWeeklyEvent] = useState<GachaWeeklyEvent | null>(null);
    const [leaderboard, setLeaderboard] = useState<GachaLeaderboardResponse | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [spinning, setSpinning] = useState<boolean>(false);
    const [lastSpinResult, setLastSpinResult] = useState<GachaSpinResult | null>(null);
    const [countdown, setCountdown] = useState<CountdownState>(getRemainingTimeUntilSundayVN());
    const [isUrgent, setIsUrgent] = useState<boolean>(false);

    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        const updateTimer = () => {
            const rem = getRemainingTimeUntilSundayVN();
            setCountdown(rem);
            setIsUrgent(rem.totalMs <= 3600 * 1000 && rem.totalMs > 0);
        };

        updateTimer();
        timerRef.current = setInterval(updateTimer, 1000);

        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
        };
    }, []);

    const gachaStateRef = useRef({ items, currentTier, keyProgress, weeklyEvent, leaderboard });
    gachaStateRef.current = { items, currentTier, keyProgress, weeklyEvent, leaderboard };

    const fetchGachaData = useCallback(async (options?: { silent?: boolean }) => {
        try {
            if (!options?.silent && gachaStateRef.current.items.length === 0) {
                const cached = await getCachedSnapshot<{
                    items: GachaItem[];
                    currentTier: number;
                    keyProgress?: GachaKeyProgressDTO | null;
                    weeklyEvent: GachaWeeklyEvent | null;
                    leaderboard: GachaLeaderboardResponse | null;
                }>(SNAPSHOT_KEYS.GACHA_DATA);
                if (cached) {
                    if (cached.items) setItems(cached.items);
                    if (cached.currentTier) setCurrentTier(cached.currentTier);
                    if (cached.keyProgress !== undefined) setKeyProgress(cached.keyProgress);
                    if (cached.weeklyEvent) setWeeklyEvent(cached.weeklyEvent);
                    if (cached.leaderboard) setLeaderboard(cached.leaderboard);
                    setLoading(false);
                } else {
                    setLoading(true);
                }
            }
            const [itemsRes, eventRes, leaderboardRes] = await Promise.allSettled([
                apiService.getGachaItems(),
                apiService.getGachaWeeklyEvent(),
                apiService.getGachaLeaderboard(),
            ]);

            let nextItems = gachaStateRef.current.items;
            let nextTier = gachaStateRef.current.currentTier;
            let nextKeyProgress = gachaStateRef.current.keyProgress;
            let nextEvent = gachaStateRef.current.weeklyEvent;
            let nextLeaderboard = gachaStateRef.current.leaderboard;

            if (itemsRes.status === 'fulfilled' && itemsRes.value) {
                nextItems = itemsRes.value.items || [];
                nextTier = itemsRes.value.currentTier || 1;
                nextKeyProgress = itemsRes.value.keyProgress ?? null;
                const embeddedFrames = nextItems
                    .map((it) => it.rewardFrame)
                    .filter((f): f is AvatarFrameDTO => Boolean(f));
                if (embeddedFrames.length > 0) {
                    registerAvatarFrameCatalog(embeddedFrames);
                }
                setItems(nextItems);
                setCurrentTier(nextTier);
                setKeyProgress(nextKeyProgress);
            }

            if (eventRes.status === 'fulfilled' && eventRes.value) {
                nextEvent = eventRes.value.event || null;
                setWeeklyEvent(nextEvent);
            }

            if (leaderboardRes.status === 'fulfilled' && leaderboardRes.value) {
                nextLeaderboard = leaderboardRes.value;
                setLeaderboard(nextLeaderboard);
            }

            await setCachedSnapshot(SNAPSHOT_KEYS.GACHA_DATA, {
                items: nextItems,
                currentTier: nextTier,
                keyProgress: nextKeyProgress,
                weeklyEvent: nextEvent,
                leaderboard: nextLeaderboard,
            });
        } catch (error) {
            console.error('Error fetching gacha data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchGachaData();
    }, [fetchGachaData]);

    const spin = async (): Promise<GachaSpinResult | null> => {
        if (spinning) return null;
        try {
            setSpinning(true);
            let result: GachaSpinResult;
            try {
                result = (await apiService.spinGacha()) as GachaSpinResult;
            } catch (err: unknown) {
                if (isNetworkOrServerSleepError(err)) {
                    if ((user?.gachaTickets ?? 0) < 1) {
                        throw new Error('Bạn không có đủ vé Gacha để quay');
                    }
                    if (items.length === 0) {
                        throw new Error('Chưa có danh sách vật phẩm gacha');
                    }
                    const nextSpin = (keyProgress?.spinsInTier ?? 0) + 1;
                    const keyBlocked = keyProgress
                        ? keyProgress.isMaxTier || nextSpin < keyProgress.minSpinsRequired
                        : false;
                    const eligible = keyBlocked ? items.filter((it) => !it.isTierKey) : items;
                    const pool = eligible.length > 0 ? eligible : items;
                    const totalProb = pool.reduce((acc, it) => acc + (it.probability || 1), 0);
                    let rand = Math.random() * totalProb;
                    let selected = pool[0];
                    for (const it of pool) {
                        rand -= it.probability || 1;
                        if (rand <= 0) {
                            selected = it;
                            break;
                        }
                    }

                    const amount = selected.value ?? selected.rewardAmount ?? selected.quantity ?? 1;
                    const coinsWon = selected.type === 'coins' ? amount : 0;
                    const xpWon = selected.type === 'xp' || selected.type === 'exp' ? amount : 0;
                    const ticketsWon = selected.type === 'tickets' || selected.type === 'ticket' ? amount : 0;

                    await applyOfflineCurrencyDelta({
                        ticketsDelta: ticketsWon - 1,
                        coinsDelta: coinsWon,
                        xpDelta: xpWon,
                    });

                    await enqueueOfflineAction({
                        type: 'GACHA_OFFLINE_SPIN',
                        payload: {
                            count: 1,
                            wonItemId: selected._id,
                            wonItemName: selected.name,
                            rarity: selected.rarity,
                        },
                        userId: user?._id,
                    });

                    if (keyProgress && !keyProgress.isMaxTier) {
                        const updatedSpins = keyProgress.spinsInTier + 1;
                        const remaining = Math.max(0, keyProgress.minSpinsRequired - updatedSpins);
                        setKeyProgress({
                            ...keyProgress,
                            spinsInTier: updatedSpins,
                            spinsRemainingToUnlock: remaining,
                            isKeyUnlocked: remaining === 0,
                        });
                    }

                    result = {
                        success: true,
                        wonItem: selected,
                        tierUpgraded: false,
                        scoreGained: 10,
                        newStats: {
                            coins: (user?.coins || 0) + coinsWon,
                            xp: (user?.currentPoints || 0) + xpWon,
                            gachaTickets: Math.max(0, (user?.gachaTickets || 0) - 1 + ticketsWon),
                            gachaTier: currentTier,
                        },
                    };
                } else {
                    throw err;
                }
            }

            if (result?.keyProgress) {
                setKeyProgress(result.keyProgress);
            }

            if (result?.frameGrant?.frame) {
                registerAvatarFrameCatalog([result.frameGrant.frame]);
                void apiService
                    .getAvatarFrames()
                    .then((res) => registerAvatarFrameCatalog(res.frames))
                    .catch(() => {});
            }

            if (result && (result.newStats || result.frameGrant)) {
                if (result.newStats) {
                    result.newGachaTier = result.newStats.gachaTier;
                    if (result.newStats.gachaTier && result.newStats.gachaTier !== currentTier) {
                        setCurrentTier(result.newStats.gachaTier);
                    }
                }
                if (refreshUser) {
                    void refreshUser();
                }
            }
            setLastSpinResult(result);

            if (
                result?.wonItem?.type === 'mystery_box' ||
                result?.wonItem?.type === 'special_item'
            ) {
                void refreshInventoryCache();
            }

            apiService
                .getGachaLeaderboard()
                .then((res) => {
                    if (res) setLeaderboard(res);
                })
                .catch(() => {});

            return result;
        } catch (error) {
            console.error('Spin gacha failed:', error);
            throw error;
        } finally {
            setSpinning(false);
        }
    };

    const refreshLeaderboard = useCallback(async () => {
        try {
            const res = await apiService.getGachaLeaderboard();
            if (res) setLeaderboard(res);
        } catch (error) {
            console.error('Refresh leaderboard failed:', error);
        }
    }, []);

    return {
        items,
        currentTier,
        keyProgress,
        weeklyEvent,
        leaderboard,
        loading,
        spinning,
        lastSpinResult,
        countdown,
        isUrgent,
        spin,
        fetchGachaData,
        refreshLeaderboard,
        userTickets: user?.gachaTickets ?? 0,
    };
}
