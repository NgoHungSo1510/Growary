import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../services/api';
import {
    getCachedSnapshot,
    getCachedSnapshotSync,
    setCachedSnapshot,
    subscribeSyncStatus,
    SNAPSHOT_KEYS,
} from '../services/offlineSnapshotStore';
import type { Reward, Voucher, VipStatus, InventoryItem } from '../types';

interface ShopSnapshot {
    rewards: Reward[];
    vipStatus: VipStatus | null;
}

interface InventorySnapshot {
    inventory: InventoryItem[];
    vouchers: Voucher[];
}

export interface UseShopDataReturn {
    rewards: Reward[];
    vouchers: Voucher[];
    inventory: InventoryItem[];
    vipStatus: VipStatus | null;
    isLoading: boolean;
    isRefreshing: boolean;
    fetchError: boolean;
    setVouchers: React.Dispatch<React.SetStateAction<Voucher[]>>;
    setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
    setVipStatus: React.Dispatch<React.SetStateAction<VipStatus | null>>;
    setIsRefreshing: React.Dispatch<React.SetStateAction<boolean>>;
    fetchRewards: () => Promise<void>;
    fetchVouchers: () => Promise<void>;
    fetchInventory: () => Promise<void>;
    refreshAll: () => Promise<void>;
}

/**
 * Custom hook quản lý dữ liệu Cửa hàng (Shop) theo mô hình Cache-First (<50ms),
 * tự động đồng bộ nền và tự tải lại khi máy chủ Render thức dậy.
 * @returns State danh sách vật phẩm, kho đồ, voucher, VIP và các hàm làm mới dữ liệu
 */
export function useShopData(): UseShopDataReturn {
    const initialShop = getCachedSnapshotSync<ShopSnapshot>(SNAPSHOT_KEYS.SHOP_DATA);
    const initialInv = getCachedSnapshotSync<InventorySnapshot>(SNAPSHOT_KEYS.INVENTORY);

    const [rewards, setRewards] = useState<Reward[]>(() => initialShop?.rewards || []);
    const [vouchers, setVouchers] = useState<Voucher[]>(() => initialInv?.vouchers || []);
    const [inventory, setInventory] = useState<InventoryItem[]>(() => initialInv?.inventory || []);
    const [vipStatus, setVipStatus] = useState<VipStatus | null>(() => initialShop?.vipStatus || null);
    const [isLoading, setIsLoading] = useState(() => !(initialShop?.rewards?.length));
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [fetchError, setFetchError] = useState(false);

    const rewardsCountRef = useRef(rewards.length);
    rewardsCountRef.current = rewards.length;

    const fetchRewards = useCallback(async () => {
        try {
            const [res, vipRes] = await Promise.all([
                apiService.getRewards(),
                apiService.getVipStatus().catch(() => null),
            ]);
            const rList = Array.isArray(res?.rewards) ? res.rewards : [];
            const prevCache = await getCachedSnapshot<ShopSnapshot>(SNAPSHOT_KEYS.SHOP_DATA);
            const nextVip = vipRes?.status || prevCache?.vipStatus || null;
            setRewards(rList);
            if (nextVip) setVipStatus(nextVip);
            setFetchError(false);
            if (rList.length > 0 || !prevCache?.rewards?.length) {
                await setCachedSnapshot(SNAPSHOT_KEYS.SHOP_DATA, {
                    rewards: rList,
                    vipStatus: nextVip,
                });
            }
        } catch {
            setFetchError(true);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    const fetchVouchers = useCallback(async () => {
        try {
            const res = await apiService.getMyVouchers();
            const nextVouchers = Array.isArray(res?.vouchers) ? res.vouchers : [];
            setVouchers(nextVouchers);
            const prevInv = await getCachedSnapshot<InventorySnapshot>(SNAPSHOT_KEYS.INVENTORY);
            await setCachedSnapshot(SNAPSHOT_KEYS.INVENTORY, {
                inventory: prevInv?.inventory || [],
                vouchers: nextVouchers,
            });
        } catch {
            // Silently keep cached vouchers
        }
    }, []);

    const fetchInventory = useCallback(async () => {
        try {
            const res = await apiService.getInventory();
            const inv = Array.isArray(res?.inventory) ? res.inventory : [];
            setInventory(inv);
            const prevInv = await getCachedSnapshot<InventorySnapshot>(SNAPSHOT_KEYS.INVENTORY);
            await setCachedSnapshot(SNAPSHOT_KEYS.INVENTORY, {
                inventory: inv,
                vouchers: prevInv?.vouchers || [],
            });
        } catch {
            // Silently keep cached inventory
        }
    }, []);

    const refreshAll = useCallback(async () => {
        await Promise.all([fetchRewards(), fetchVouchers(), fetchInventory()]);
    }, [fetchRewards, fetchVouchers, fetchInventory]);

    useEffect(() => {
        let isMounted = true;
        const loadCache = async () => {
            const [cachedShop, cachedInv] = await Promise.all([
                getCachedSnapshot<ShopSnapshot>(SNAPSHOT_KEYS.SHOP_DATA),
                getCachedSnapshot<InventorySnapshot>(SNAPSHOT_KEYS.INVENTORY),
            ]);
            if (!isMounted) return;
            if (cachedShop) {
                if (cachedShop.rewards?.length) {
                    setRewards(cachedShop.rewards);
                    setIsLoading(false);
                }
                if (cachedShop.vipStatus) setVipStatus(cachedShop.vipStatus);
            }
            if (cachedInv) {
                if (cachedInv.inventory) setInventory(cachedInv.inventory);
                if (cachedInv.vouchers) setVouchers(cachedInv.vouchers);
            }
        };
        void loadCache();

        let wasOffline = false;
        const unsub = subscribeSyncStatus((state) => {
            if (wasOffline && !state.isOffline && rewardsCountRef.current === 0) {
                void refreshAll();
            }
            wasOffline = state.isOffline;
        });

        return () => {
            isMounted = false;
            unsub();
        };
    }, [refreshAll]);

    return {
        rewards,
        vouchers,
        inventory,
        vipStatus,
        isLoading,
        isRefreshing,
        fetchError,
        setVouchers,
        setInventory,
        setVipStatus,
        setIsRefreshing,
        fetchRewards,
        fetchVouchers,
        fetchInventory,
        refreshAll,
    };
}

