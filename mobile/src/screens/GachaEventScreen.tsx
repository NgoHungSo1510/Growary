import React, { useState, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    SafeAreaView,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiService } from '../services/api';
import { useGacha, type GachaSpinResult } from '../hooks/useGacha';
import {
    GachaReel,
    GachaCountdownBadge,
    GachaLeaderboard,
    GachaHistoryModal,
    WeeklyRewardsPreviewCard,
    GachaUserScoreCard,
    GachaKeyProgressCard,
} from '../components/gacha';
import { AvatarFrameRing } from '../components/common/AvatarFrameRing';
import RewardCelebrationModal from '../components/RewardCelebrationModal';
import ClayHeader from '../components/ClayHeader';
import { COLORS, FONT_SIZES, SPACING } from '../theme';
import {
    GachaItem,
    GachaItemRarity,
    GrantAvatarFrameResultDTO,
    GrantedRewards,
} from '@shared';

interface GachaHistoryRecord {
    _id: string;
    itemDetails?: { name: string; rarity: GachaItemRarity; type: string; value?: number };
    scoreGained?: number;
    createdAt: string;
}

const formatDupReward = (conv?: GrantAvatarFrameResultDTO['conversion']): string => {
    if (!conv) return '';
    return [
        conv.coins > 0 ? `+${conv.coins} Xu` : '',
        conv.tickets > 0 ? `+${conv.tickets} Vé` : '',
        conv.xp > 0 ? `+${conv.xp} EXP` : '',
    ]
        .filter(Boolean)
        .join(' • ');
};

export default function GachaEventScreen({ navigation }: { navigation: { goBack: () => void } }) {
    const { user, refreshUser } = useAuth();
    const {
        items,
        currentTier,
        keyProgress,
        weeklyEvent,
        leaderboard,
        loading,
        lastSpinResult,
        countdown,
        isUrgent,
        spin,
        fetchGachaData,
        refreshLeaderboard,
        userTickets,
    } = useGacha();

    // History modal state
    const [showHistory, setShowHistory] = useState(false);
    const [history, setHistory] = useState<GachaHistoryRecord[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyPage, setHistoryPage] = useState(1);
    const [historyHasMore, setHistoryHasMore] = useState(false);
    const [historyFilter, setHistoryFilter] = useState<GachaItemRarity | undefined>(undefined);
    const [loadingMore, setLoadingMore] = useState(false);

    // Celebration & frame reward banner state
    const [celebrationData, setCelebrationData] = useState<GrantedRewards | null>(null);
    const [frameFeedback, setFrameFeedback] = useState<GrantAvatarFrameResultDTO | null>(null);
    const [rewardsExpanded, setRewardsExpanded] = useState(false);
    const scrollViewRef = useRef<ScrollView>(null);
    const latestSpinResultRef = useRef<GachaSpinResult | null>(null);

    const loadHistoryData = useCallback(
        async (page = 1, rarity = historyFilter, append = false) => {
            if (append) {
                setLoadingMore(true);
            } else {
                setHistoryLoading(true);
            }
            try {
                const data = await apiService.getGachaHistory({
                    page,
                    limit: 15,
                    rarity,
                });
                if (append) {
                    setHistory((prev) => [...prev, ...(data.history || [])]);
                } else {
                    setHistory(data.history || []);
                }
                setHistoryPage(page);
                setHistoryHasMore(data.hasMore || false);
            } catch (error) {
                console.error('Failed to load gacha history:', error);
            } finally {
                setHistoryLoading(false);
                setLoadingMore(false);
            }
        },
        [historyFilter]
    );

    const openHistory = () => {
        setShowHistory(true);
        loadHistoryData(1, historyFilter, false);
    };

    const handleFilterChange = (rarity?: GachaItemRarity) => {
        setHistoryFilter(rarity);
        loadHistoryData(1, rarity, false);
    };

    const handleLoadMoreHistory = () => {
        if (!historyHasMore || loadingMore) return;
        loadHistoryData(historyPage + 1, historyFilter, true);
    };

    const handleSpinRequest = async (): Promise<{ wonItem: GachaItem; tierUpgraded?: boolean } | null> => {
        if (userTickets < 1) {
            Alert.alert('Hết vé quay', 'Bạn cần tối thiểu 1 Vé Vòng Quay để tham gia!');
            return null;
        }

        setFrameFeedback(null);
        try {
            const result = await spin();
            if (result && result.success) {
                latestSpinResultRef.current = result;
                return {
                    wonItem: result.wonItem,
                    tierUpgraded: result.tierUpgraded,
                };
            }
            return null;
        } catch (error: unknown) {
            const errObj = error as { response?: { data?: { error?: string } } };
            Alert.alert('Thông báo', errObj.response?.data?.error || 'Không thể thực hiện quay');
            return null;
        }
    };

    const handleSpinComplete = (wonItem: GachaItem, tierUpgraded?: boolean) => {
        void refreshUser();
        void refreshLeaderboard();
        if (tierUpgraded) {
            void fetchGachaData({ silent: true });
        }

        const payload: GrantedRewards = {
            coins: 0,
            gachaTickets: 0,
            xp: 0,
            items: [],
            levelUps: [],
            isTierUnlock: false,
            message: '',
        };

        const amount = wonItem.value ?? wonItem.rewardAmount ?? wonItem.quantity ?? 1;
        const itemType = wonItem.type as string;

        if (itemType === 'coins') {
            payload.coins = amount;
        } else if (itemType === 'xp' || itemType === 'exp') {
            payload.xp = amount;
        } else if (itemType === 'tickets' || itemType === 'ticket') {
            payload.gachaTickets = amount;
        } else if (itemType === 'item' || itemType === 'voucher') {
            payload.items = [wonItem.name];
        } else if (itemType === 'mystery_box') {
            const qty = wonItem.quantity ?? wonItem.value ?? 1;
            payload.items = [qty > 1 ? `${wonItem.name} x${qty}` : wonItem.name];
        } else if (itemType === 'special_item') {
            const qty = wonItem.quantity ?? wonItem.value ?? 1;
            const hasFragmentPrefix = wonItem.name.toLowerCase().startsWith('mảnh ');
            const prefix = wonItem.rewardForm === 'fragment' && !hasFragmentPrefix ? 'Mảnh ' : '';
            payload.items = [`${prefix}${wonItem.name}${qty > 1 ? ` x${qty}` : ''}`];
        }

        const isWarehouseReward = itemType === 'mystery_box' || itemType === 'special_item';
        const spinRes = latestSpinResultRef.current ?? lastSpinResult;
        const targetTier = spinRes?.newGachaTier ?? spinRes?.newStats?.gachaTier ?? currentTier;
        const frameGrant = spinRes?.frameGrant ?? null;

        if (tierUpgraded) {
            payload.isTierUnlock = true;
            payload.message = isWarehouseReward
                ? `Xuất sắc! Bạn đã lên Tầng ${targetTier} — ${wonItem.name} đã chuyển vào Kho đồ cá nhân!`
                : `Xuất sắc! Bạn đã vượt tháp thành công lên Tầng ${targetTier}!`;
        } else {
            payload.isTierUnlock = false;
            payload.message = isWarehouseReward
                ? `Bạn đã nhận được: ${wonItem.name}. Đã chuyển vào Kho đồ cá nhân!`
                : `Bạn đã nhận được: ${wonItem.name}`;
        }

        if (frameGrant) {
            setFrameFeedback(frameGrant);
            if (frameGrant.granted) {
                payload.items.push(`Khung Avatar: ${frameGrant.frame.name}`);
                payload.message = tierUpgraded
                    ? `Vượt tháp lên Tầng ${targetTier} & mở khóa Khung "${frameGrant.frame.name}"!`
                    : `Tuyệt vời! Bạn đã mở khóa Khung Avatar "${frameGrant.frame.name}"!`;
            } else if (frameGrant.convertedDuplicate && frameGrant.conversion) {
                payload.coins += frameGrant.conversion.coins;
                payload.gachaTickets += frameGrant.conversion.tickets;
                payload.xp = (payload.xp ?? 0) + frameGrant.conversion.xp;
                const convSummary = formatDupReward(frameGrant.conversion);
                payload.items.push(`♻️ Quy đổi khung trùng: ${frameGrant.frame.name}`);
                payload.message = tierUpgraded
                    ? `Lên Tầng ${targetTier}! Khung "${frameGrant.frame.name}" đã có nên quy đổi thành ${convSummary}.`
                    : `Khung "${frameGrant.frame.name}" đã sở hữu nên được quy đổi thành ${convSummary}.`;
            }
        }

        setCelebrationData(payload);
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.clayAccent2} />
                    <Text style={styles.loadingText}>Đang tải vòng quay...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={[styles.blob, styles.blobTop]} />
            <View style={[styles.blob, styles.blobBottom]} />

            <ClayHeader user={user} />

            {/* Navigation Header */}
            <View style={styles.contentHeader}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={COLORS.clayText} />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.title}>Vòng Quay May Mắn</Text>
                    <Text style={styles.subtitle}>• Tuần này</Text>
                </View>
                <TouchableOpacity onPress={openHistory} style={styles.historyBtn}>
                    <MaterialIcons name="history" size={24} color={COLORS.clayAccent2} />
                </TouchableOpacity>
            </View>

            <ScrollView
                ref={scrollViewRef}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Real-time Countdown Badge */}
                <GachaCountdownBadge countdown={countdown} isUrgent={isUrgent} style={styles.countdownBadge} />

                {/* User Personal Score Card */}
                <GachaUserScoreCard
                    currentUser={leaderboard?.currentWeek?.currentUser}
                    onPressRewards={() => setRewardsExpanded((prev) => !prev)}
                />

                {/* This Week's Prize Pool Preview */}
                <WeeklyRewardsPreviewCard
                    rewards={weeklyEvent?.weeklyRewards}
                    expanded={rewardsExpanded}
                    onToggleExpand={() => setRewardsExpanded((prev) => !prev)}
                />

                {/* Tier Indicator */}
                <View style={styles.infoBanner}>
                    <View style={styles.tierPill}>
                        <MaterialCommunityIcons name="shield-star" size={16} color="#B45309" />
                        <Text style={styles.tierPillText}>Cấp Độ: Tầng {currentTier}</Text>
                    </View>

                    {weeklyEvent?.featuredBoxes && weeklyEvent.featuredBoxes.length > 0 && (
                        <View style={styles.boxPill}>
                            <MaterialCommunityIcons name="treasure-chest" size={16} color="#7C3AED" />
                            <Text style={styles.boxPillText} numberOfLines={1}>
                                Rương Tuần: {weeklyEvent.featuredBoxes[0].name}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Tier Key Unlock & Hard Pity Progress */}
                <GachaKeyProgressCard keyProgress={keyProgress} />

                {/* Frame Unlock / Post-Decay Duplicate Conversion Feedback Banner */}
                {frameFeedback && (
                    <View style={[styles.frameBanner, frameFeedback.convertedDuplicate && styles.dupBanner]}>
                        <AvatarFrameRing frame={frameFeedback.frame} size={46} ringWidth={4}>
                            <MaterialIcons name="person" size={22} color={COLORS.clayText} />
                        </AvatarFrameRing>
                        <View style={styles.frameBannerBody}>
                            <Text style={styles.frameBannerTag}>
                                {frameFeedback.convertedDuplicate ? '♻️ QUY ĐỔI KHUNG TRÙNG (HẠ CẤP)' : '🖼️ MỞ KHÓA KHUNG VÒNG QUAY!'}
                            </Text>
                            <Text style={styles.frameBannerName}>{frameFeedback.frame.name}</Text>
                            <Text style={styles.frameBannerDesc}>
                                {frameFeedback.convertedDuplicate
                                    ? `Thưởng bù: ${formatDupReward(frameFeedback.conversion)} (đã gửi Hộp thư)`
                                    : 'Đã mở khóa vĩnh viễn — vào Hồ sơ để trang bị ngay!'}
                            </Text>
                        </View>
                        <TouchableOpacity onPress={() => setFrameFeedback(null)} style={styles.frameBannerClose}>
                            <MaterialIcons name="close" size={18} color={COLORS.clayText} />
                        </TouchableOpacity>
                    </View>
                )}

                {/* CS:GO Horizontal Reel */}
                <GachaReel
                    items={items}
                    onSpinRequest={handleSpinRequest}
                    onSpinComplete={handleSpinComplete}
                    userTickets={userTickets}
                    isKeyLocked={keyProgress ? keyProgress.isMaxTier || !keyProgress.isKeyUnlocked : false}
                />

                {/* Weekly Leaderboard & Hall of Fame */}
                <GachaLeaderboard
                    leaderboard={leaderboard}
                    onRefresh={refreshLeaderboard}
                />

                <View style={{ height: 32 }} />
            </ScrollView>

            {/* Filtered History Modal */}
            <GachaHistoryModal
                visible={showHistory}
                loading={historyLoading}
                history={history}
                onClose={() => setShowHistory(false)}
                onFilterChange={handleFilterChange}
                onLoadMore={handleLoadMoreHistory}
                hasMore={historyHasMore}
                loadingMore={loadingMore}
            />

            {/* Reward Celebration Modal */}
            {celebrationData && (
                <RewardCelebrationModal
                    visible={true}
                    rewards={celebrationData}
                    onClose={() => setCelebrationData(null)}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg, position: 'relative' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingText: { marginTop: SPACING.md, fontSize: FONT_SIZES.body, fontWeight: '700', color: COLORS.clayText },
    blob: { position: 'absolute', borderRadius: 999 },
    blobTop: { top: -100, left: -50, width: 300, height: 300, backgroundColor: 'rgba(139, 92, 246, 0.08)' },
    blobBottom: { bottom: -50, right: -100, width: 350, height: 350, backgroundColor: 'rgba(236, 72, 153, 0.08)' },
    contentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xl, paddingTop: 10, paddingBottom: 6 },
    headerTitleContainer: { alignItems: 'center' },
    title: { fontSize: 18, fontWeight: '800', color: COLORS.clayText },
    subtitle: { fontSize: FONT_SIZES.caption, fontWeight: '600', color: 'rgba(93, 64, 55, 0.6)', marginTop: 1 },
    backBtn: { padding: 6 },
    historyBtn: { padding: 6 },
    scrollContent: { paddingBottom: SPACING.xxl },
    countdownBadge: { marginTop: 6, marginBottom: SPACING.sm },
    infoBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.lg, marginBottom: SPACING.xs },
    tierPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
    tierPillText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#92400E', marginLeft: SPACING.xs },
    boxPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EDE9FE', borderWidth: 1, borderColor: '#DDD6FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, maxWidth: 180 },
    boxPillText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#6D28D9', marginLeft: SPACING.xs },
    frameBanner: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginHorizontal: SPACING.lg, marginTop: SPACING.sm, padding: SPACING.md, borderRadius: 16, backgroundColor: COLORS.tileBg, borderWidth: 1.5, borderColor: COLORS.yellowBadge },
    dupBanner: { borderColor: COLORS.clayAccent1, backgroundColor: COLORS.clayInset },
    frameBannerBody: { flex: 1 },
    frameBannerTag: { fontSize: FONT_SIZES.caption, fontWeight: '900', color: COLORS.goldDark },
    frameBannerName: { fontSize: FONT_SIZES.body, fontWeight: '800', color: COLORS.clayText, marginTop: 2 },
    frameBannerDesc: { fontSize: FONT_SIZES.caption, fontWeight: '600', color: COLORS.clayText, marginTop: 2 },
    frameBannerClose: { padding: SPACING.xs },
});
