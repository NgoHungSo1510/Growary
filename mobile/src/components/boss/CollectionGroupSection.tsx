import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, LayoutChangeEvent } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, FONT_SIZES, SHADOWS, SPACING } from '../../theme';
import type { BossCollectionWithProgress, CollectionCharacterItem } from '@shared';
import { ensureAvatarFrameCatalog, getFrameRarityMeta, resolveAvatarFrameMeta, subscribeAvatarFrameCatalog } from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';
import { CollectionBossCard } from './CollectionBossCard';

export interface CollectionGroupSectionProps {
    item: BossCollectionWithProgress;
    isHighlighted: boolean;
    isClaiming: boolean;
    onLayoutSection: (collectionId: string, y: number) => void;
    onPressBoss: (boss: CollectionCharacterItem, collectionTitle: string, themeColor: string) => void;
    onClaimReward: (collectionId: string, bonusTickets: number) => void;
}

/**
 * Collection group section matching BossWeekCollectionSection clay card styling.
 */
export const CollectionGroupSection: React.FC<CollectionGroupSectionProps> = React.memo(
    ({ item, isHighlighted, isClaiming, onLayoutSection, onPressBoss, onClaimReward }) => {
        const { collection, bosses, userProgress } = item;
        const themeColor = collection.themeColor || '#8B5CF6';
        const canClaim = userProgress.isCompleted && !userProgress.bonusTicketsClaimed;
        const totalCount = userProgress.totalCount || bosses.length;
        const [catalogTick, setCatalogTick] = useState(0);

        useEffect(() => {
            if (!collection.rewardFrameId || collection.rewardFrame?.colors?.length) return undefined;
            const unsub = subscribeAvatarFrameCatalog(() => setCatalogTick((t) => t + 1));
            void ensureAvatarFrameCatalog();
            return unsub;
        }, [collection.rewardFrameId, collection.rewardFrame?.colors?.length]);

        const rewardFrameMeta = useMemo(() => {
            void catalogTick;
            return resolveAvatarFrameMeta(collection.rewardFrameId, collection.rewardFrame);
        }, [collection.rewardFrameId, collection.rewardFrame, catalogTick]);
        const rarityBadge = rewardFrameMeta ? getFrameRarityMeta(rewardFrameMeta.rarity) : null;

        const sortedBosses = useMemo(
            () => [...bosses].sort((a, b) => Number(b.isUnlocked) - Number(a.isUnlocked)),
            [bosses]
        );

        const handleLayout = (event: LayoutChangeEvent) => {
            onLayoutSection(collection._id, event.nativeEvent.layout.y);
        };

        return (
            <View
                onLayout={handleLayout}
                style={[
                    styles.container,
                    {
                        borderColor: isHighlighted ? themeColor : 'rgba(255, 255, 255, 0.75)',
                        borderWidth: isHighlighted ? 2 : 1,
                    },
                ]}
            >
                <View style={styles.headerRow}>
                    <View style={styles.headerLeft}>
                        <Text style={styles.iconEmoji}>{collection.iconEmoji || '🏆'}</Text>
                        <View style={styles.titleWrap}>
                            <Text style={styles.sectionTitle} numberOfLines={1}>{collection.title}</Text>
                            {!!collection.description && (
                                <Text style={styles.sectionDesc} numberOfLines={1}>{collection.description}</Text>
                            )}
                        </View>
                    </View>

                    <View style={styles.headerRight}>
                        <View style={[styles.progressPill, { backgroundColor: `${themeColor}22`, borderColor: `${themeColor}55` }]}>
                            <Text style={[styles.progressText, { color: themeColor }]}>
                                {userProgress.unlockedCount}/{totalCount}
                            </Text>
                        </View>
                        {canClaim && <View style={styles.claimDot} />}
                    </View>
                </View>

                {(collection.rewardFrameId || collection.rewardFrame) && rewardFrameMeta && rarityBadge && (
                    <View style={[styles.rewardFrameBadge, { borderColor: rarityBadge.color, backgroundColor: rarityBadge.bgColor }]}>
                        <AvatarFrameRing
                            frameId={collection.rewardFrameId}
                            frame={collection.rewardFrame}
                            size={24}
                            ringWidth={2}
                            hideBadge
                        >
                            <View style={styles.rewardFrameInner} />
                        </AvatarFrameRing>
                        <Text style={[styles.rewardFrameText, { color: rarityBadge.color }]} numberOfLines={1}>
                            🖼️ Thưởng khung: {rewardFrameMeta.name}
                        </Text>
                    </View>
                )}

                <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollList}>
                    {sortedBosses.map((boss) => (
                        <CollectionBossCard
                            key={boss._id}
                            boss={boss}
                            collectionTitle={collection.title}
                            themeColor={themeColor}
                            onPressBoss={onPressBoss}
                        />
                    ))}
                </ScrollView>

                {canClaim && (
                    <TouchableOpacity
                        style={[styles.claimButton, { backgroundColor: themeColor }]}
                        activeOpacity={0.85}
                        disabled={isClaiming}
                        onPress={() => onClaimReward(collection._id, collection.bonusTickets)}
                    >
                        {isClaiming ? (
                            <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                            <>
                                <MaterialIcons name="confirmation-number" size={18} color="#FFF" />
                                <Text style={styles.claimButtonText}>
                                    Nhận Thưởng +{collection.bonusTickets} Vé Gacha
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                )}

                {userProgress.isCompleted && userProgress.bonusTicketsClaimed && (
                    <View style={styles.claimedPill}>
                        <MaterialIcons name="check-circle" size={16} color="#10B981" />
                        <Text style={styles.claimedText}>Đã nhận thưởng +{collection.bonusTickets} vé Gacha</Text>
                    </View>
                )}
            </View>
        );
    }
);

const styles = StyleSheet.create({
    container: { backgroundColor: COLORS.clayCard, borderRadius: 20, padding: SPACING.lg, ...SHADOWS.clayLight },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: SPACING.sm },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    iconEmoji: { fontSize: 26 },
    titleWrap: { flex: 1 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.clayText },
    sectionDesc: { fontSize: 11, color: 'rgba(93, 64, 55, 0.65)', marginTop: 2 },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    progressPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
    progressText: { fontSize: 12, fontWeight: 'bold' },
    claimDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#ef4444' },
    scrollList: { paddingVertical: 4, gap: SPACING.md },
    claimButton: {
        marginTop: 14,
        paddingVertical: 12,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        ...SHADOWS.clayLight,
    },
    claimButtonText: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
    claimedPill: {
        marginTop: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        paddingVertical: 8,
        borderRadius: 12,
    },
    claimedText: { fontSize: 12, fontWeight: '700', color: '#059669' },
    rewardFrameBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: SPACING.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: SPACING.xs,
        borderRadius: 999,
        borderWidth: 1,
        marginBottom: SPACING.sm,
    },
    rewardFrameInner: { flex: 1, borderRadius: 999, backgroundColor: COLORS.tileBg },
    rewardFrameText: { fontSize: FONT_SIZES.caption, fontWeight: '700', maxWidth: 230 },
});
