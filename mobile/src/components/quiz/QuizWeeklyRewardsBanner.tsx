import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { QuizWeeklyRewardsDTO, QuizWeeklyRewardTierDTO } from '@shared';
import { COLORS, FONT_SIZES, SPACING } from '../../theme';
import { getFrameRarityMeta } from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';

export interface QuizWeeklyRewardsBannerProps {
    weeklyRewards: QuizWeeklyRewardsDTO;
    compact?: boolean;
}

const TIER_CONFIGS: {
    key: keyof QuizWeeklyRewardsDTO;
    rankLabel: string;
    medal: string;
    badgeBg: string;
    accentColor: string;
}[] = [
    { key: 'top1', rankLabel: 'TOP 1', medal: '🥇', badgeBg: '#FEF3C7', accentColor: '#F59E0B' },
    { key: 'top2', rankLabel: 'TOP 2', medal: '🥈', badgeBg: '#F1F5F9', accentColor: '#64748B' },
    { key: 'top3', rankLabel: 'TOP 3', medal: '🥉', badgeBg: '#FFEDD5', accentColor: '#D97706' },
];

const RARITY_COLOR_MAP: Record<string, string> = {
    legendary: '#F59E0B',
    legend: '#F59E0B',
    epic: '#A855F7',
    rare: '#3B82F6',
    common: '#94A3B8',
    normal: '#94A3B8',
};

function resolveBoxColor(tier: QuizWeeklyRewardTierDTO): string {
    return tier.box?.color || RARITY_COLOR_MAP[tier.box?.rarity || 'common'] || '#94A3B8';
}

/**
 * Displays Top 1-2-3 weekly quiz chest and currency rewards in warm claymorphism style.
 */
export const QuizWeeklyRewardsBanner: React.FC<QuizWeeklyRewardsBannerProps> = memo(({
    weeklyRewards,
    compact = false,
}) => (
    <View style={[styles.container, compact && styles.compactContainer]}>
        <LinearGradient colors={['#FFF9F2', '#FFF3E0']} style={styles.gradient}>
            <View style={styles.headerRow}>
                <MaterialCommunityIcons name="gift-outline" size={18} color="#D97706" />
                <Text style={styles.headerTitle}>Phần Thưởng Rương Top 1–2–3 Tuần</Text>
            </View>

            <View style={styles.tierList}>
                {TIER_CONFIGS.map(({ key, rankLabel, medal, badgeBg, accentColor }) => {
                    const tier = weeklyRewards[key];
                    if (!tier) return null;
                    const boxColor = resolveBoxColor(tier);
                    const frameMeta = tier.frame?.frameId ? getFrameRarityMeta(tier.frame.rarity) : null;

                    return (
                        <View key={key} style={[styles.tierCard, { borderLeftColor: accentColor }]}>
                            <View style={[styles.rankBadge, { backgroundColor: badgeBg }]}>
                                <Text style={styles.medalText}>{medal}</Text>
                                <Text style={styles.rankText}>{rankLabel}</Text>
                            </View>

                            <View style={styles.tierBody}>
                                <View style={[styles.boxChip, { borderColor: boxColor }]}>
                                    <MaterialCommunityIcons name="treasure-chest" size={14} color={boxColor} />
                                    <Text style={[styles.boxName, { color: boxColor }]} numberOfLines={1}>
                                        {tier.box?.name || 'Rương Thưởng'}
                                    </Text>
                                </View>

                                <View style={styles.payoutRow}>
                                    <Text style={styles.payoutText}>🪙 +{tier.coins.toLocaleString()}</Text>
                                    <Text style={styles.payoutText}>⚡ +{tier.xp} XP</Text>
                                    {tier.tickets > 0 && (
                                        <Text style={styles.payoutText}>🎟️ +{tier.tickets} Vé</Text>
                                    )}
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
                })}
            </View>
        </LinearGradient>
    </View>
));

QuizWeeklyRewardsBanner.displayName = 'QuizWeeklyRewardsBanner';

const styles = StyleSheet.create({
    container: {
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: '#FDE68A',
        marginBottom: SPACING.lg,
        elevation: 3,
        shadowColor: '#D97706',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
    },
    compactContainer: { marginBottom: SPACING.md },
    gradient: { padding: SPACING.md },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
    headerTitle: { fontSize: FONT_SIZES.body, fontWeight: '800', color: '#92400E' },
    tierList: { gap: SPACING.sm },
    tierCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderRadius: 12,
        padding: SPACING.sm,
        borderWidth: 1,
        borderColor: 'rgba(217, 119, 6, 0.14)',
        borderLeftWidth: 4,
        gap: SPACING.sm,
    },
    rankBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.xs,
        paddingHorizontal: SPACING.sm,
        paddingVertical: SPACING.xs,
        borderRadius: 8,
    },
    medalText: { fontSize: 13 },
    rankText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#78350F' },
    tierBody: { flex: 1, gap: SPACING.xs },
    boxChip: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: SPACING.xs,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        borderRadius: 6,
        borderWidth: 1,
        backgroundColor: '#FFFFFF',
    },
    boxName: { fontSize: 12, fontWeight: '700', maxWidth: 190 },
    payoutRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    payoutText: { fontSize: FONT_SIZES.caption, fontWeight: '700', color: COLORS.clayText },
    framePill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: SPACING.sm, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
    frameSwatchInner: { flex: 1, borderRadius: 999, backgroundColor: COLORS.tileBg },
    frameText: { fontSize: FONT_SIZES.caption, fontWeight: '700', maxWidth: 185 },
});
