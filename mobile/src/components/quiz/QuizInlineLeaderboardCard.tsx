import React, { memo, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Image,
    ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { QuizLeaderboardEntry, QuizLeaderboardResponse } from '@shared';
import { COLORS, SHADOWS, SPACING } from '../../theme';
import { ensureAvatarFrameCatalog } from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';

export interface QuizInlineLeaderboardCardProps {
    data: QuizLeaderboardResponse | null;
    loading: boolean;
    onOpenFull: () => void;
}

const RANK_BADGE_COLORS: Record<number, string> = {
    1: '#F59E0B',
    2: '#94A3B8',
    3: '#D97706',
};

const RANK_MEDALS: Record<number, string> = {
    1: '🥇',
    2: '🥈',
    3: '🥉',
};

/**
 * Compact warm-claymorphism Top 3 live leaderboard card displayed prominently at the top of the Quiz lobby.
 */
export const QuizInlineLeaderboardCard: React.FC<QuizInlineLeaderboardCardProps> = memo(({
    data,
    loading,
    onOpenFull,
}) => {
    useEffect(() => {
        void ensureAvatarFrameCatalog();
    }, []);

    const entries = data?.entries ?? [];
    const currentUser = data?.currentUser ?? null;
    const topThree = entries.slice(0, 3);
    const participantCount = Math.max(entries.length, currentUser?.rank ?? 0);
    const isCurrentUserOutsideTopThree = Boolean(
        currentUser && !topThree.some((e) => e.userId === currentUser.userId)
    );

    const renderEntryRow = (entry: QuizLeaderboardEntry) => {
        const isCurrent = Boolean(currentUser && entry.userId === currentUser.userId);
        const badgeColor = RANK_BADGE_COLORS[entry.rank] || '#A1887F';
        const medal = RANK_MEDALS[entry.rank];

        return (
            <View
                key={entry.userId}
                style={[styles.entryRow, isCurrent && styles.entryRowCurrent]}
            >
                <View style={[styles.rankBadge, { backgroundColor: badgeColor }]}>
                    <Text style={styles.rankText}>{medal ?? entry.rank}</Text>
                </View>

                <View style={styles.avatarWrap}>
                    <AvatarFrameRing frameId={entry.avatarFrame} size={38} ringWidth={3} hideBadge>
                        {entry.avatarUrl ? (
                            <Image source={{ uri: entry.avatarUrl }} style={styles.avatarImg} />
                        ) : (
                            <View style={styles.avatarFallback}>
                                <Text style={styles.avatarFallbackText}>
                                    {(entry.username || '?').charAt(0).toUpperCase()}
                                </Text>
                            </View>
                        )}
                    </AvatarFrameRing>
                </View>

                <View style={styles.nameCol}>
                    <Text style={styles.username} numberOfLines={1}>
                        {entry.username}{isCurrent ? ' (Bạn)' : ''}
                    </Text>
                    <Text style={styles.streakText}>🔥 x{entry.bestStreak}</Text>
                </View>

                <View style={styles.scoreCol}>
                    <Text style={styles.scoreValue}>{entry.totalScore.toLocaleString()}</Text>
                    <Text style={styles.scoreUnit}>điểm</Text>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <View style={styles.titleBlock}>
                    <Text style={styles.headerTitle}>🏆 Bảng Xếp Hạng Trực Tiếp</Text>
                    <View style={styles.countPill}>
                        <MaterialIcons name="groups" size={13} color={COLORS.clayText} />
                        <Text style={styles.countText}>{participantCount} người chơi</Text>
                    </View>
                </View>
                <TouchableOpacity activeOpacity={0.75} onPress={onOpenFull} style={styles.viewAllBtn}>
                    <Text style={styles.viewAllText}>Xem tất cả ›</Text>
                </TouchableOpacity>
            </View>

            {loading && !data ? (
                <View style={styles.loadingWrap}>
                    <ActivityIndicator size="small" color={COLORS.clayAccent2} />
                    <Text style={styles.loadingText}>Đang cập nhật bảng xếp hạng...</Text>
                </View>
            ) : topThree.length === 0 ? (
                <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                        Chưa có ai ghi điểm tuần này — hãy là người đầu tiên chiếm Top 1!
                    </Text>
                </View>
            ) : (
                <View style={styles.listWrap}>
                    {topThree.map(renderEntryRow)}

                    {isCurrentUserOutsideTopThree && currentUser && (
                        <View style={styles.myRankDivider}>
                            <MaterialIcons name="person-pin" size={16} color={COLORS.clayAccent2} />
                            <Text style={styles.myRankText} numberOfLines={1}>
                                Hạng của bạn: #{currentUser.rank} · {currentUser.totalScore.toLocaleString()} điểm
                            </Text>
                        </View>
                    )}
                </View>
            )}
        </View>
    );
});

QuizInlineLeaderboardCard.displayName = 'QuizInlineLeaderboardCard';

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.clayCard, borderRadius: 22, padding: SPACING.md, marginBottom: SPACING.lg,
        borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.65)', ...SHADOWS.clay,
    },
    header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.sm, marginBottom: SPACING.md },
    titleBlock: { flex: 1, gap: 6 },
    headerTitle: { fontSize: 15, fontWeight: '900', color: COLORS.clayText },
    countPill: {
        flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4,
        backgroundColor: COLORS.warmBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
    },
    countText: { fontSize: 11, fontWeight: '700', color: COLORS.clayText },
    viewAllBtn: {
        backgroundColor: COLORS.tileBg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
        borderWidth: 1, borderColor: 'rgba(245, 119, 153, 0.35)',
    },
    viewAllText: { fontSize: 12, fontWeight: '800', color: COLORS.clayAccent2 },
    loadingWrap: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm,
        paddingVertical: SPACING.lg, backgroundColor: COLORS.tileBg, borderRadius: 14,
    },
    loadingText: { fontSize: 13, fontWeight: '600', color: 'rgba(93, 64, 55, 0.72)' },
    emptyBox: { backgroundColor: COLORS.tileBg, borderRadius: 14, paddingVertical: SPACING.lg, paddingHorizontal: SPACING.md, alignItems: 'center' },
    emptyText: { fontSize: 13, fontWeight: '700', color: COLORS.clayText, textAlign: 'center', lineHeight: 19 },
    listWrap: { gap: SPACING.sm },
    entryRow: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.tileBg, borderRadius: 14,
        paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(93, 64, 55, 0.1)',
    },
    entryRowCurrent: { backgroundColor: '#FFE8DD', borderWidth: 1.5, borderColor: COLORS.clayAccent2 },
    rankBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
    rankText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
    avatarWrap: { marginRight: 10 },
    avatarImg: { width: '100%', height: '100%', borderRadius: 18 },
    avatarFallback: {
        width: '100%', height: '100%', borderRadius: 18, backgroundColor: COLORS.clayAccent2,
        alignItems: 'center', justifyContent: 'center',
    },
    avatarFallbackText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    nameCol: { flex: 1, marginRight: 8 },
    username: { fontSize: 14, fontWeight: '800', color: COLORS.clayText },
    streakText: { fontSize: 11, fontWeight: '700', color: '#EA580C', marginTop: 1 },
    scoreCol: { alignItems: 'flex-end' },
    scoreValue: { fontSize: 15, fontWeight: '900', color: COLORS.clayAccent2 },
    scoreUnit: { fontSize: 10, fontWeight: '600', color: 'rgba(93, 64, 55, 0.65)' },
    myRankDivider: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2,
        paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12,
        backgroundColor: COLORS.warmBg, borderWidth: 1, borderColor: COLORS.clayAccent2,
    },
    myRankText: { fontSize: 12, fontWeight: '800', color: COLORS.clayText },
});
