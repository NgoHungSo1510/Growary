import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS, SPACING } from '../../theme';

export interface CollectionHeroSummaryProps {
    totalUnlocked: number;
    totalBosses: number;
    completedCollections: number;
    totalCollections: number;
}

/**
 * Dark-gradient hero summary card aligned with BossBannerCard aesthetics.
 */
export const CollectionHeroSummary: React.FC<CollectionHeroSummaryProps> = React.memo(
    ({ totalUnlocked, totalBosses, completedCollections, totalCollections }) => {
        const percent = totalBosses > 0 ? Math.min(100, Math.round((totalUnlocked / totalBosses) * 100)) : 0;

        return (
            <View style={styles.heroCard}>
                <LinearGradient colors={['#1e293b', '#0f172a']} style={styles.heroGradient}>
                    <View style={styles.bannerGlare} />
                    <View style={styles.topRow}>
                        <View style={styles.heroBadge}>
                            <MaterialIcons name="collections-bookmark" size={14} color="#FFF" />
                            <Text style={styles.heroBadgeText}>BỘ SƯU TẬP NHÂN VẬT</Text>
                        </View>
                        <View style={styles.collectionsPill}>
                            <MaterialIcons name="emoji-events" size={14} color={COLORS.gold} />
                            <Text style={styles.collectionsPillText}>
                                {completedCollections}/{totalCollections} Bộ
                            </Text>
                        </View>
                    </View>

                    <View style={styles.countRow}>
                        <View>
                            <Text style={styles.countValue}>
                                {totalUnlocked} <Text style={styles.countTotal}>/ {totalBosses}</Text>
                            </Text>
                            <Text style={styles.countLabel}>Nhân vật đã thu phục</Text>
                        </View>
                        <View style={styles.percentBox}>
                            <Text style={styles.percentText}>{percent}%</Text>
                        </View>
                    </View>

                    <View style={styles.progressPanel}>
                        <View style={styles.progressHeader}>
                            <Text style={styles.progressLabel}>TIẾN ĐỘ GIẢI MÃ</Text>
                            <Text style={styles.progressLabel}>{percent}% HOÀN THÀNH</Text>
                        </View>
                        <View style={styles.progressBarTrack}>
                            <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
                        </View>
                    </View>
                </LinearGradient>
            </View>
        );
    }
);

const styles = StyleSheet.create({
    heroCard: {
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: COLORS.clayAccent2,
        marginBottom: SPACING.lg,
        ...SHADOWS.pink,
    },
    heroGradient: { padding: SPACING.xl, position: 'relative' },
    bannerGlare: {
        position: 'absolute',
        top: -90,
        right: -90,
        width: 220,
        height: 220,
        borderRadius: 110,
        backgroundColor: 'rgba(245, 119, 153, 0.14)',
    },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
    heroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: COLORS.clayAccent2,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    heroBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#FFF', letterSpacing: 0.6 },
    collectionsPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 213, 79, 0.35)',
    },
    collectionsPillText: { fontSize: 12, fontWeight: 'bold', color: COLORS.gold },
    countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.lg },
    countValue: { fontSize: 30, fontWeight: '900', color: '#FFF' },
    countTotal: { fontSize: 18, fontWeight: '700', color: 'rgba(255, 255, 255, 0.55)' },
    countLabel: { fontSize: 12, color: 'rgba(255, 255, 255, 0.72)', marginTop: 2 },
    percentBox: {
        backgroundColor: 'rgba(245, 119, 153, 0.2)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(245, 119, 153, 0.45)',
    },
    percentText: { fontSize: 16, fontWeight: '900', color: '#FFF' },
    progressPanel: { zIndex: 1 },
    progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    progressLabel: { fontSize: 11, fontWeight: 'bold', color: 'rgba(255, 255, 255, 0.78)' },
    progressBarTrack: { height: 10, backgroundColor: 'rgba(255, 255, 255, 0.18)', borderRadius: 5, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 5, backgroundColor: COLORS.clayAccent2 },
});
