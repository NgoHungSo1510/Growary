import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { WeeklyRewardsConfig, WeeklyRewardTier } from '@shared';
import { COLORS, FONT_SIZES, SPACING } from '../../theme';
import { getFrameRarityMeta } from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';

interface WeeklyRewardsPreviewCardProps {
    rewards?: WeeklyRewardsConfig;
    expanded?: boolean;
    onToggleExpand?: () => void;
    style?: StyleProp<ViewStyle>;
}

export const DEFAULT_WEEKLY_REWARDS: WeeklyRewardsConfig = {
    top1: { box: { name: 'Rương Sử Thi Ma Thuật', rarity: 'epic', color: '#A855F7' }, coins: 1500, xp: 500, tickets: 3 },
    top2: { box: { name: 'Rương Thần Bí Hoàng Kim', rarity: 'rare', color: '#3B82F6' }, coins: 1000, xp: 250, tickets: 1 },
    top3: { box: { name: 'Rương Gỗ Rừng Sâu', rarity: 'normal', color: '#94A3B8' }, coins: 500, xp: 100, tickets: 0 },
};

const RARITY_FALLBACK_COLORS: Record<string, string> = {
    legend: '#F59E0B',
    epic: '#A855F7',
    rare: '#3B82F6',
};

export const WeeklyRewardsPreviewCard: React.FC<WeeklyRewardsPreviewCardProps> = ({
    rewards,
    expanded: controlledExpanded,
    onToggleExpand,
    style,
}) => {
    const [internalExpanded, setInternalExpanded] = useState(false);
    const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
    const activeRewards = rewards || DEFAULT_WEEKLY_REWARDS;

    const handleToggle = () => {
        if (onToggleExpand) onToggleExpand();
        else setInternalExpanded((prev) => !prev);
    };

    const renderTierRow = (tier: WeeklyRewardTier | undefined, rankLabel: string, rankColor: string, rankIcon: string) => {
        if (!tier) return null;
        const boxColor = tier.box?.color || RARITY_FALLBACK_COLORS[tier.box?.rarity || 'normal'] || '#94A3B8';
        const frameMeta = tier.frame?.frameId ? getFrameRarityMeta(tier.frame.rarity) : null;

        return (
            <View style={styles.tierRow}>
                <View style={[styles.rankBadge, { backgroundColor: rankColor }]}>
                    <Text style={styles.rankIconText}>{rankIcon}</Text>
                    <Text style={styles.rankLabelText}>{rankLabel}</Text>
                </View>

                <View style={styles.tierMain}>
                    <View style={styles.tierTopRow}>
                        <View style={[styles.boxChip, { borderColor: boxColor, backgroundColor: `${boxColor}15` }]}>
                            <MaterialCommunityIcons name="treasure-chest" size={14} color={boxColor} />
                            <Text style={[styles.boxName, { color: boxColor }]} numberOfLines={1}>
                                {tier.box?.name || 'Rương Thưởng'}
                            </Text>
                        </View>
                        <View style={styles.payoutList}>
                            <Text style={styles.payoutVal}>🪙 +{tier.coins.toLocaleString()}</Text>
                            <Text style={styles.payoutVal}>⚡ +{tier.xp} XP</Text>
                            {tier.tickets > 0 && <Text style={styles.payoutVal}>🎟️ +{tier.tickets} Vé</Text>}
                        </View>
                    </View>

                    {tier.frame?.frameId && frameMeta && (
                        <View style={[styles.framePill, { borderColor: frameMeta.color, backgroundColor: frameMeta.bgColor }]}>
                            <AvatarFrameRing frameId={tier.frame.frameId} frame={tier.frame} size={22} ringWidth={2} hideBadge>
                                <View style={styles.frameSwatchInner} />
                            </AvatarFrameRing>
                            <Text style={[styles.frameText, { color: frameMeta.color }]} numberOfLines={1}>
                                🖼️ {tier.frame.name}
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        );
    };

    return (
        <View style={[styles.container, style]}>
            <LinearGradient colors={['#FFF9F2', '#FFF3E0']} style={styles.gradientHeader}>
                <TouchableOpacity style={styles.headerRow} onPress={handleToggle} activeOpacity={0.8}>
                    <View style={styles.titleWrap}>
                        <MaterialCommunityIcons name="gift-outline" size={20} color="#D97706" />
                        <Text style={styles.headerTitle}>Cơ Cấu Giải Thưởng Tuần Này</Text>
                    </View>
                    <MaterialCommunityIcons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={22} color="#B45309" />
                </TouchableOpacity>

                {isExpanded && (
                    <View style={styles.body}>
                        {renderTierRow(activeRewards.top1, 'TOP 1', '#FEF3C7', '🥇')}
                        {renderTierRow(activeRewards.top2, 'TOP 2', '#F1F5F9', '🥈')}
                        {renderTierRow(activeRewards.top3, 'TOP 3', '#FFEDD5', '🥉')}
                    </View>
                )}
            </LinearGradient>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: '#FDE68A',
        shadowColor: '#D97706',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 3,
        marginHorizontal: SPACING.lg,
        marginBottom: SPACING.md,
    },
    gradientHeader: { padding: SPACING.md },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    titleWrap: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    headerTitle: { fontSize: FONT_SIZES.body, fontWeight: '800', color: '#92400E' },
    body: { marginTop: 10, gap: SPACING.sm },
    tierRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderRadius: 12,
        padding: SPACING.sm,
        borderWidth: 1,
        borderColor: 'rgba(217, 119, 6, 0.12)',
        gap: SPACING.sm,
    },
    rankBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: SPACING.sm,
        paddingVertical: SPACING.xs,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.06)',
    },
    rankIconText: { fontSize: 13 },
    rankLabelText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#78350F' },
    tierMain: { flex: 1, gap: 5 },
    tierTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
    boxChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, maxWidth: 150 },
    boxName: { fontSize: FONT_SIZES.caption, fontWeight: '700' },
    payoutList: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    payoutVal: { fontSize: FONT_SIZES.caption, fontWeight: '700', color: COLORS.clayText },
    framePill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 6,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        borderRadius: 999,
        borderWidth: 1,
    },
    frameSwatchInner: { flex: 1, borderRadius: 999, backgroundColor: COLORS.tileBg },
    frameText: { fontSize: FONT_SIZES.caption, fontWeight: '700', maxWidth: 175 },
});

export default WeeklyRewardsPreviewCard;
