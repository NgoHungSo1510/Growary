import { ShopEvent } from '../types';

/**
 * Checks whether a specific reward is eligible for an active Flash Sale event.
 * Matches backend logic: if targetRewards is empty, all rewards qualify;
 * otherwise only IDs included in targetRewards qualify.
 *
 * @param rewardId - ID of the reward item
 * @param activeEvent - Currently active shop event, or null/undefined
 * @returns True if Flash Sale discount applies to this reward
 */
export function isRewardInFlashSale(
    rewardId: string,
    activeEvent?: ShopEvent | null
): boolean {
    if (!activeEvent || activeEvent.type !== 'flash_sale' || !activeEvent.isActive) {
        return false;
    }

    if (activeEvent.targetRewards && activeEvent.targetRewards.length > 0) {
        return activeEvent.targetRewards.some(
            (id) => id.toString() === rewardId.toString()
        );
    }

    return true;
}

export interface RewardPriceBreakdownResult {
    originalPrice: number;
    priceAfterFlashSale: number;
    finalPrice: number;
    flashDiscountPercent: number;
    vipDiscountPercent: number;
    isDiscounted: boolean;
}

/**
 * Computes the complete price breakdown of a reward after sequentially applying
 * Flash Sale and VIP tier discount using `Math.ceil` and a minimum floor of 1 coin
 * (0 when original price <= 0), matching backend `shopEventService.calculateDiscountedPrice`.
 *
 * @param pointCost - Original reward point cost
 * @param rewardId - ID of the reward item
 * @param activeEvent - Currently active shop event, or null/undefined
 * @param vipDiscountPercent - VIP tier discount percentage (0-100)
 * @param fallbackFlashDiscountPercent - Fallback Flash Sale discount percentage when activeEvent is absent
 * @returns Detailed price breakdown including originalPrice, finalPrice, and applied discount percents
 */
export function getRewardPriceBreakdown(
    pointCost: number,
    rewardId: string,
    activeEvent?: ShopEvent | null,
    vipDiscountPercent = 0,
    fallbackFlashDiscountPercent = 0
): RewardPriceBreakdownResult {
    if (pointCost <= 0) {
        return {
            originalPrice: 0,
            priceAfterFlashSale: 0,
            finalPrice: 0,
            flashDiscountPercent: 0,
            vipDiscountPercent: 0,
            isDiscounted: false,
        };
    }

    const inFlashSale = activeEvent
        ? isRewardInFlashSale(rewardId, activeEvent)
        : fallbackFlashDiscountPercent > 0;
    const rawFlashDiscount = inFlashSale
        ? (activeEvent ? activeEvent.discountPercent : fallbackFlashDiscountPercent)
        : 0;
    const flashDiscountPercent = Math.min(100, Math.max(0, rawFlashDiscount || 0));

    let priceAfterFlashSale = pointCost;
    if (flashDiscountPercent > 0) {
        priceAfterFlashSale = Math.max(
            1,
            Math.ceil(pointCost * (1 - flashDiscountPercent / 100))
        );
    }

    const clampedVipDiscount = Math.min(100, Math.max(0, vipDiscountPercent || 0));
    let finalPrice = priceAfterFlashSale;
    if (clampedVipDiscount > 0) {
        finalPrice = Math.max(
            1,
            Math.ceil(priceAfterFlashSale * (1 - clampedVipDiscount / 100))
        );
    }

    return {
        originalPrice: pointCost,
        priceAfterFlashSale,
        finalPrice,
        flashDiscountPercent,
        vipDiscountPercent: clampedVipDiscount,
        isDiscounted: finalPrice < pointCost,
    };
}

/**
 * Calculates the effective point price of a reward after applying an active Flash Sale
 * and optional VIP tier discount. Uses Math.ceil and a minimum floor of 1 coin
 * (0 when original price <= 0) to stay 100% consistent with backend
 * `shopEventService.calculateDiscountedPrice`.
 *
 * @param pointCost - Original reward point cost
 * @param rewardId - ID of the reward item
 * @param activeEvent - Currently active shop event, or null/undefined
 * @param vipDiscountPercent - Optional VIP tier discount percentage (default 0)
 * @returns Discounted base price in coins
 */
export function getEffectiveRewardPrice(
    pointCost: number,
    rewardId: string,
    activeEvent?: ShopEvent | null,
    vipDiscountPercent = 0
): number {
    return getRewardPriceBreakdown(pointCost, rewardId, activeEvent, vipDiscountPercent).finalPrice;
}

