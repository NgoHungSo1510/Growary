import React, { memo, useEffect } from 'react';
import {
    Modal,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    Image,
    SafeAreaView,
    StatusBar,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type {
    QuizLeaderboardResponse,
    QuizLeaderboardEntry,
    QuizWeeklyRewardsDTO,
} from '@shared';
import { COLORS, SHADOWS } from '../../theme';
import { ensureAvatarFrameCatalog } from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';
import { QuizWeeklyRewardsBanner } from './QuizWeeklyRewardsBanner';

export interface QuizLeaderboardModalProps {
    visible: boolean;
    data: QuizLeaderboardResponse | null;
    weeklyRewards?: QuizWeeklyRewardsDTO | null;
    onClose: () => void;
}

interface RowProps {
    entry: QuizLeaderboardEntry;
    isCurrentUser?: boolean;
}

const LeaderboardRow: React.FC<RowProps> = memo(({ entry, isCurrentUser }) => {
    let rankBadgeColor = '#A1887F';
    if (entry.rank === 1) {
        rankBadgeColor = '#F59E0B';
    } else if (entry.rank === 2) {
        rankBadgeColor = '#94A3B8';
    } else if (entry.rank === 3) {
        rankBadgeColor = '#D97706';
    }

    return (
        <View
            style={[
                styles.rowContainer,
                isCurrentUser && styles.currentUserHighlight,
            ]}
        >
            <View style={[styles.rankBadge, { backgroundColor: rankBadgeColor }]}>
                <Text style={styles.rankText}>{entry.rank}</Text>
            </View>

            <View style={styles.avatarContainer}>
                <AvatarFrameRing frameId={entry.avatarFrame} size={46} ringWidth={3.5} hideBadge>
                    {entry.avatarUrl ? (
                        <Image source={{ uri: entry.avatarUrl }} style={styles.avatarImage} />
                    ) : (
                        <View style={styles.avatarFallback}>
                            <Text style={styles.avatarFallbackText}>
                                {(entry.username || '?').charAt(0).toUpperCase()}
                            </Text>
                        </View>
                    )}
                </AvatarFrameRing>
            </View>

            <View style={styles.userCol}>
                <Text style={styles.usernameText} numberOfLines={1}>
                    {entry.username} {isCurrentUser ? '(Bạn)' : ''}
                </Text>
                <Text style={styles.streakSubtext}>
                    🔥 Streak cao nhất: x{entry.bestStreak}
                </Text>
            </View>

            <View style={styles.scoreCol}>
                <Text style={styles.scoreText}>{entry.totalScore.toLocaleString()}</Text>
                <Text style={styles.scoreSubtext}>điểm</Text>
            </View>
        </View>
    );
});

LeaderboardRow.displayName = 'LeaderboardRow';

/**
 * Warm Claymorphism full-screen Quiz leaderboard modal presenting rankings and pinned current-user progress.
 */
export const QuizLeaderboardModal: React.FC<QuizLeaderboardModalProps> = ({
    visible,
    data,
    weeklyRewards,
    onClose,
}) => {
    useEffect(() => {
        if (visible) {
            void ensureAvatarFrameCatalog();
        }
    }, [visible]);

    const entries = data?.entries || [];
    const currentUser = data?.currentUser;

    const renderItem = ({ item }: { item: QuizLeaderboardEntry }) => (
        <LeaderboardRow
            entry={item}
            isCurrentUser={currentUser ? item.userId === currentUser.userId : false}
        />
    );

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={false}
            onRequestClose={onClose}
        >
            <SafeAreaView style={styles.modalSafe}>
                <StatusBar barStyle="dark-content" backgroundColor={COLORS.warmBg} />

                {/* Warm Clay Header */}
                <View style={styles.header}>
                    <View style={styles.headerTitleRow}>
                        <View style={styles.trophyBadge}>
                            <MaterialIcons name="emoji-events" size={22} color="#D97706" />
                        </View>
                        <Text style={styles.headerTitle}>BẢNG VÀNG TRI THỨC</Text>
                    </View>
                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={onClose}
                        style={styles.closeBtn}
                        accessibilityLabel="Đóng bảng xếp hạng"
                    >
                        <MaterialIcons name="close" size={22} color={COLORS.clayText} />
                    </TouchableOpacity>
                </View>

                {/* Body List */}
                <FlatList
                    data={entries}
                    keyExtractor={(item) => item.userId}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListHeaderComponent={
                        weeklyRewards ? (
                            <QuizWeeklyRewardsBanner weeklyRewards={weeklyRewards} compact />
                        ) : null
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyView}>
                            <View style={styles.emptyCard}>
                                <MaterialIcons name="leaderboard" size={52} color={COLORS.clayAccent2} />
                                <Text style={styles.emptyText}>
                                    Chưa có người chơi nào hoàn thành lượt chơi trong sự kiện này.
                                </Text>
                            </View>
                        </View>
                    }
                />

                {/* Pinned Current User Footer */}
                {currentUser && (
                    <View style={styles.pinnedFooter}>
                        <Text style={styles.pinnedLabel}>XẾP HẠNG CỦA BẠN</Text>
                        <LeaderboardRow entry={currentUser} isCurrentUser />
                    </View>
                )}
            </SafeAreaView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalSafe: { flex: 1, backgroundColor: COLORS.warmBg },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderBottomWidth: 1.5,
        borderBottomColor: 'rgba(93, 64, 55, 0.12)',
        backgroundColor: COLORS.warmBg,
    },
    headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    trophyBadge: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: COLORS.clayInset,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.7)',
    },
    headerTitle: { fontSize: 17, fontWeight: '900', color: COLORS.clayText, letterSpacing: 0.4 },
    closeBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: COLORS.clayCard,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.6)',
        ...SHADOWS.clayLight,
    },
    listContent: { padding: 16, paddingBottom: 24 },
    rowContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.tileBg,
        borderRadius: 18,
        padding: 12,
        marginBottom: 10,
        borderWidth: 1.5,
        borderColor: 'rgba(253, 195, 161, 0.6)',
        ...SHADOWS.clayLight,
    },
    currentUserHighlight: {
        borderWidth: 2,
        borderColor: COLORS.clayAccent2,
        backgroundColor: '#FFE8DD',
    },
    rankBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    rankText: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
    avatarContainer: { marginRight: 12 },
    avatarImage: { width: '100%', height: '100%', borderRadius: 20 },
    avatarFallback: {
        width: '100%',
        height: '100%',
        borderRadius: 20,
        backgroundColor: COLORS.clayAccent2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarFallbackText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
    userCol: { flex: 1 },
    usernameText: { fontSize: 15, fontWeight: '800', color: COLORS.clayText, marginBottom: 2 },
    streakSubtext: { fontSize: 12, color: '#EA580C', fontWeight: '700' },
    scoreCol: { alignItems: 'flex-end' },
    scoreText: { fontSize: 16, fontWeight: '900', color: COLORS.clayAccent2 },
    scoreSubtext: { fontSize: 11, fontWeight: '600', color: 'rgba(93, 64, 55, 0.65)' },
    emptyView: { paddingVertical: 48, paddingHorizontal: 12 },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.clayCard,
        borderRadius: 22,
        paddingVertical: 32,
        paddingHorizontal: 20,
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.6)',
        ...SHADOWS.clayLight,
    },
    emptyText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.clayText,
        textAlign: 'center',
        lineHeight: 20,
    },
    pinnedFooter: {
        backgroundColor: COLORS.clayCard,
        borderTopWidth: 1.5,
        borderTopColor: 'rgba(255, 255, 255, 0.65)',
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 16,
        ...SHADOWS.clay,
    },
    pinnedLabel: {
        fontSize: 11,
        fontWeight: '900',
        color: COLORS.clayText,
        marginBottom: 8,
        letterSpacing: 0.6,
        opacity: 0.85,
    },
});
