import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    StatusBar,
    Alert,
    ActivityIndicator,
    RefreshControl,
    LayoutChangeEvent,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect, NavigationProp, RouteProp } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useBossCollections } from '../hooks';
import { COLORS, SHADOWS, SPACING } from '../theme';
import type { CollectionCharacterItem } from '@shared';
import type { RootStackParamList } from '../navigation/AppNavigator';
import ClayHeader from '../components/ClayHeader';
import { CharacterLorebookModal, CollectionHeroSummary, CollectionGroupSection } from '../components/boss';

type SelectedCharacter = CollectionCharacterItem & { collectionTitle?: string; themeColor?: string };

export default function BossCollectionScreen() {
    const navigation = useNavigation<NavigationProp<RootStackParamList>>();
    const route = useRoute<RouteProp<RootStackParamList, 'BossCollection'>>();
    const { user } = useAuth();
    const { collections, loading, refreshing, totalUnlocked, totalBosses, refresh, claimCollectionReward } =
        useBossCollections();

    const [selectedChar, setSelectedChar] = useState<SelectedCharacter | null>(null);
    const [claimingId, setClaimingId] = useState<string | null>(null);

    const scrollViewRef = useRef<ScrollView>(null);
    const listOffsetYRef = useRef<number | null>(null);
    const sectionOffsetsRef = useRef<Map<string, number>>(new Map());
    const hasScrolledRef = useRef<boolean>(false);
    const highlightCollectionId = route.params?.collectionId;

    useFocusEffect(
        useCallback(() => {
            void refresh(true);
        }, [refresh])
    );

    const scrollToHighlightedIfReady = useCallback(() => {
        if (!highlightCollectionId || hasScrolledRef.current) return;
        const listY = listOffsetYRef.current;
        const sectionY = sectionOffsetsRef.current.get(highlightCollectionId);
        if (listY === null || typeof sectionY !== 'number') return;
        hasScrolledRef.current = true;
        const targetY = Math.max(0, listY + sectionY - SPACING.sm);
        scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }, [highlightCollectionId]);

    useEffect(() => {
        hasScrolledRef.current = false;
        scrollToHighlightedIfReady();
    }, [highlightCollectionId, scrollToHighlightedIfReady]);

    useEffect(() => {
        scrollToHighlightedIfReady();
    }, [collections, scrollToHighlightedIfReady]);

    const handleListLayout = useCallback(
        (event: LayoutChangeEvent) => {
            listOffsetYRef.current = event.nativeEvent.layout.y;
            scrollToHighlightedIfReady();
        },
        [scrollToHighlightedIfReady]
    );

    const handleSectionLayout = useCallback(
        (collectionId: string, y: number) => {
            sectionOffsetsRef.current.set(collectionId, y);
            scrollToHighlightedIfReady();
        },
        [scrollToHighlightedIfReady]
    );

    const handlePressBoss = useCallback(
        (boss: CollectionCharacterItem, collectionTitle: string, themeColor: string) => {
            setSelectedChar({ ...boss, collectionTitle, themeColor });
        },
        []
    );

    const handleClaim = useCallback(
        async (collectionId: string, bonusTickets: number) => {
            if (claimingId) return;
            setClaimingId(collectionId);
            try {
                const result = await claimCollectionReward(collectionId);
                if (result) {
                    const tickets = result.bonusTickets || bonusTickets;
                    const lines = [`Bạn đã nhận được +${tickets} vé Gacha!`];
                    if (result.frameReward) {
                        lines.push(`🖼️ Mở khóa Khung Avatar mới: ${result.frameReward.name}!`);
                    } else if (result.duplicateConversion) {
                        const r = result.duplicateConversion.reward;
                        const parts = [
                            r.coins > 0 ? `+${r.coins} Xu` : '',
                            r.tickets > 0 ? `+${r.tickets} Vé` : '',
                            r.xp > 0 ? `+${r.xp} EXP` : '',
                        ].filter(Boolean);
                        lines.push(
                            `♻️ Khung trùng "${result.duplicateConversion.frameName}" → Quy đổi: ${parts.join(', ') || '0 Xu'}`
                        );
                    }
                    Alert.alert('Chúc mừng!', lines.join('\n\n'));
                }
            } finally {
                setClaimingId(null);
            }
        },
        [claimingId, claimCollectionReward]
    );

    const handleCloseModal = useCallback(() => setSelectedChar(null), []);
    const completedCollections = useMemo(() => collections.filter((c) => c.userProgress?.isCompleted).length, [collections]);

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.warmBg} />
            <ClayHeader user={user} />

            <View style={styles.subHeader}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <MaterialIcons name="arrow-back-ios" size={18} color={COLORS.clayText} />
                </TouchableOpacity>
                <View style={styles.titlePill}>
                    <MaterialIcons name="collections-bookmark" size={18} color={COLORS.clayAccent2} />
                    <Text style={styles.screenTitle}>Bộ Sưu Tập Nhân Vật</Text>
                </View>
                <View style={styles.spacer} />
            </View>

            {loading && collections.length === 0 ? (
                <View style={styles.centerState}>
                    <ActivityIndicator size="large" color={COLORS.clayAccent2} />
                    <Text style={styles.loadingText}>Đang tải bộ sưu tập...</Text>
                </View>
            ) : (
                <ScrollView
                    ref={scrollViewRef}
                    style={styles.flexOne}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => void refresh(false)}
                            colors={[COLORS.clayAccent2]}
                            tintColor={COLORS.clayAccent2}
                        />
                    }
                >
                    {collections.length > 0 ? (
                        <>
                            <CollectionHeroSummary
                                totalUnlocked={totalUnlocked}
                                totalBosses={totalBosses}
                                completedCollections={completedCollections}
                                totalCollections={collections.length}
                            />
                            <View onLayout={handleListLayout} style={styles.collectionsContainer}>
                                {collections.map((item) => (
                                    <CollectionGroupSection
                                        key={item.collection._id}
                                        item={item}
                                        isHighlighted={highlightCollectionId === item.collection._id}
                                        isClaiming={claimingId === item.collection._id}
                                        onLayoutSection={handleSectionLayout}
                                        onPressBoss={handlePressBoss}
                                        onClaimReward={handleClaim}
                                    />
                                ))}
                            </View>
                        </>
                    ) : (
                        <View style={styles.emptyCard}>
                            <MaterialIcons name="collections-bookmark" size={48} color={COLORS.clayAccent2} />
                            <Text style={styles.emptyTitle}>Bạn chưa có bộ sưu tập nào.</Text>
                            <Text style={styles.emptySubtitle}>
                                Hãy tham gia sự kiện Đánh Boss hàng tuần để mở khóa nhân vật mới!
                            </Text>
                        </View>
                    )}
                </ScrollView>
            )}

            <CharacterLorebookModal visible={!!selectedChar} character={selectedChar} onClose={handleCloseModal} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    flexOne: { flex: 1 },
    subHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xl, marginBottom: SPACING.lg },
    backBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.clayCard, alignItems: 'center', justifyContent: 'center', ...SHADOWS.clayLight },
    titlePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.clayCard, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, ...SHADOWS.clayLight },
    screenTitle: { fontSize: 15, fontWeight: 'bold', color: COLORS.clayText },
    spacer: { width: 40 },
    scrollContent: { paddingHorizontal: SPACING.xl, paddingBottom: 40 },
    collectionsContainer: { gap: SPACING.lg },
    centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xxl },
    loadingText: { marginTop: SPACING.md, fontSize: 13, fontWeight: '600', color: COLORS.clayText, opacity: 0.7 },
    emptyCard: { marginTop: SPACING.xxl, backgroundColor: COLORS.clayCard, borderRadius: 20, padding: SPACING.xxl, alignItems: 'center', ...SHADOWS.clayLight },
    emptyTitle: { marginTop: SPACING.md, fontSize: 16, fontWeight: 'bold', color: COLORS.clayText, textAlign: 'center' },
    emptySubtitle: { marginTop: SPACING.xs, fontSize: 13, color: 'rgba(93, 64, 55, 0.7)', textAlign: 'center' },
});
