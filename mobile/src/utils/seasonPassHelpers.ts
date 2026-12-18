import type { PassGrantedRewards, PassLevelMetrics, PassReward, SeasonPassTier } from '@shared';

export interface SeasonCountdownResult {
    label: string;
    isUrgent: boolean;
}

export interface RewardVisualMeta {
    icon: string;
    bgColor: string;
    accentColor: string;
}

export interface AvatarFrameStyleMeta {
    borderColor: string;
    label: string;
    badgeIcon: string;
}

/**
 * Format remaining season duration and signal 24h red urgency state.
 */
export function formatSeasonCountdown(
    endDateIso: string,
    now: Date = new Date()
): SeasonCountdownResult {
    const diffMs = new Date(endDateIso).getTime() - now.getTime();
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
        return { label: 'Đã kết thúc mùa', isUrgent: false };
    }
    const isUrgent = diffMs < 24 * 60 * 60 * 1000;
    const days = Math.floor(diffMs / 86_400_000);
    const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
    const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
    if (days >= 1) {
        return { label: `Còn ${days} ngày ${hours} giờ`, isUrgent };
    }
    return { label: `Còn ${hours}g ${minutes}p`, isUrgent };
}

/**
 * Build a concise Vietnamese summary string from a Season Pass reward grant payload.
 */
export function formatPassRewardSummary(granted: PassGrantedRewards): string {
    const parts: string[] = [];
    if (granted.coins > 0) parts.push(`+${granted.coins} Xu`);
    if (granted.xp > 0) parts.push(`+${granted.xp} EXP`);
    if (granted.gachaTickets > 0) parts.push(`+${granted.gachaTickets} Vé Gacha`);
    if (granted.mysteryBoxes > 0) parts.push(`+${granted.mysteryBoxes} Rương Bí Ẩn`);
    if (granted.passXpAdded > 0) parts.push(`+${granted.passXpAdded} Pass XP`);
    if (granted.vaultCoinsAdded > 0) parts.push(`+${granted.vaultCoinsAdded} Xu Két`);
    if (granted.avatarFrameIds.length > 0) parts.push('Khung Avatar Mùa');
    return parts.join(' • ') || 'Đã nhận phần thưởng';
}

/**
 * Resolve emoji icon and clay palette colors for any Season Pass tier reward.
 */
export function getRewardVisual(reward: PassReward | null): RewardVisualMeta {
    if (!reward) {
        return { icon: '·', bgColor: '#F3EAC0', accentColor: '#9CA3AF' };
    }
    switch (reward.type) {
        case 'coins':
            return { icon: '🪙', bgColor: '#FEF3C7', accentColor: '#D97706' };
        case 'xp':
            return { icon: '⚡', bgColor: '#DBEAFE', accentColor: '#2563EB' };
        case 'gacha_ticket':
            return { icon: '🎟️', bgColor: '#FCE7F3', accentColor: '#DB2777' };
        case 'mystery_box':
            return {
                icon: reward.boxRarity === 'legendary' ? '🌟' : reward.boxRarity === 'epic' ? '💎' : '🎁',
                bgColor: reward.boxRarity === 'legendary' ? '#FEF08A' : '#EDE9FE',
                accentColor: reward.boxRarity === 'legendary' ? '#CA8A04' : '#7C3AED',
            };
        case 'avatar_frame':
            return { icon: '🖼️', bgColor: '#FFEDD5', accentColor: '#EA580C' };
    }
}

/**
 * Map a seasonal `frameId` to its border color and Vietnamese display title.
 */
export function getAvatarFrameStyle(frameId?: string | null): AvatarFrameStyleMeta | null {
    if (!frameId) return null;

    // Pattern: frame_season_<N>_<tier>
    const match = frameId.match(/^frame_season_(\d+)(?:_(free|elite|prestige))?$/);
    if (match) {
        const seasonNum = match[1];
        const tier = match[2] || 'elite';

        if (tier === 'free') {
            return {
                borderColor: '#10B981',
                label: `Khung Mầm Xanh Mùa ${seasonNum}`,
                badgeIcon: '🌿',
            };
        }
        if (tier === 'prestige') {
            return {
                borderColor: '#F97316',
                label: `Khung Thánh Giả Mùa ${seasonNum}`,
                badgeIcon: '🌟',
            };
        }
        // Elite (default for frame_season_X or frame_season_X_elite)
        const eliteColors = ['#F59E0B', '#8B5CF6', '#3B82F6', '#EC4899'];
        const eliteIcons = ['👑', '🔮', '⚔️', '💎'];
        const idx = (parseInt(seasonNum, 10) - 1) % eliteColors.length;
        return {
            borderColor: eliteColors[idx],
            label: `Khung Tinh Anh Mùa ${seasonNum}`,
            badgeIcon: eliteIcons[idx],
        };
    }

    if (frameId.includes('season_1')) {
        return { borderColor: '#F59E0B', label: 'Khung Tinh Anh Mùa 1', badgeIcon: '👑' };
    }
    if (frameId.includes('season_2')) {
        return { borderColor: '#8B5CF6', label: 'Khung Tinh Anh Mùa 2', badgeIcon: '🔮' };
    }
    return { borderColor: '#EC4899', label: `Khung ${frameId}`, badgeIcon: '✨' };
}

const DEFAULT_XP_PER_LEVEL = 100;
const DEFAULT_MAX_LEVEL = 80;
const OVERCAP_XP_PER_CHEST = 500;
const OVERCAP_MAX_CHESTS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Purely derive Battle Pass level metrics from total Pass XP and season tiers.
 * @param totalPassXp - Accumulated seasonal Pass XP
 * @param tiers - Optional custom tier definitions with per-level xpRequired
 * @returns Derived current level, current level XP, next level target, and overcap stats
 */
export function recalculatePassMetrics(
    totalPassXp: number,
    tiers?: SeasonPassTier[]
): PassLevelMetrics {
    const safeXp = Math.max(0, Math.floor(totalPassXp));
    if (!tiers || tiers.length === 0) {
        const currentLevel = Math.floor(safeXp / DEFAULT_XP_PER_LEVEL) + 1;
        const currentLevelXp = safeXp % DEFAULT_XP_PER_LEVEL;
        const overcapXp = Math.max(0, safeXp - (DEFAULT_MAX_LEVEL - 1) * DEFAULT_XP_PER_LEVEL);
        return {
            currentLevel,
            currentLevelXp,
            xpForNextLevel: DEFAULT_XP_PER_LEVEL,
            overcapXp,
            overflowChestsEarned: Math.min(OVERCAP_MAX_CHESTS, Math.floor(overcapXp / OVERCAP_XP_PER_CHEST)),
        };
    }

    const sortedTiers = [...tiers].sort((a, b) => a.level - b.level);
    let remainingXp = safeXp;
    let currentLevel = 1;
    let currentLevelXp = 0;
    let xpForNextLevel = sortedTiers[0]?.xpRequired ?? DEFAULT_XP_PER_LEVEL;

    for (let i = 0; i < sortedTiers.length; i += 1) {
        const tier = sortedTiers[i];
        const req = tier.xpRequired ?? DEFAULT_XP_PER_LEVEL;
        if (i === sortedTiers.length - 1) {
            if (remainingXp >= req) {
                currentLevel = tier.level + 1;
                currentLevelXp = remainingXp - req;
                xpForNextLevel = req;
            } else {
                currentLevel = tier.level;
                currentLevelXp = remainingXp;
                xpForNextLevel = req;
            }
            break;
        }
        if (remainingXp >= req) {
            remainingXp -= req;
            currentLevel = tier.level + 1;
            xpForNextLevel = sortedTiers[i + 1]?.xpRequired ?? DEFAULT_XP_PER_LEVEL;
        } else {
            currentLevel = tier.level;
            currentLevelXp = remainingXp;
            xpForNextLevel = req;
            break;
        }
    }

    const totalReqToMax = sortedTiers
        .slice(0, sortedTiers.length - 1)
        .reduce((sum, t) => sum + (t.xpRequired ?? DEFAULT_XP_PER_LEVEL), 0);
    const overcapXp = Math.max(0, safeXp - totalReqToMax);
    return {
        currentLevel,
        currentLevelXp,
        xpForNextLevel,
        overcapXp,
        overflowChestsEarned: Math.min(OVERCAP_MAX_CHESTS, Math.floor(overcapXp / OVERCAP_XP_PER_CHEST)),
    };
}

/**
 * Evaluate whether Seasonal Vault withdrawal is currently unlocked.
 * @param currentLevel - Current Battle Pass level
 * @param endDateIso - Season end ISO timestamp
 * @param options - Optional custom withdrawLevel and lastDays thresholds
 * @param now - Reference date
 * @returns Unlock boolean and Vietnamese reason text
 */
export function evaluateVaultUnlock(
    currentLevel: number,
    endDateIso: string,
    options?: { withdrawLevel?: number; lastDays?: number },
    now: Date = new Date()
): { allowed: boolean; reason: string } {
    const withdrawLevel = options?.withdrawLevel ?? 60;
    const lastDays = options?.lastDays ?? 7;

    if (currentLevel >= withdrawLevel) {
        return { allowed: true, reason: `Đã mở khóa tại Cấp ${withdrawLevel}` };
    }
    const msRemaining = new Date(endDateIso).getTime() - now.getTime();
    if (msRemaining <= lastDays * DAY_MS) {
        return { allowed: true, reason: `Đã mở khóa trong ${lastDays} ngày cuối mùa` };
    }
    return {
        allowed: false,
        reason: `Đạt Cấp ${withdrawLevel} hoặc chờ ${lastDays} ngày cuối mùa để rút Két Sắt`,
    };
}

