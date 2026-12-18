import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { UserSeasonBadge } from '@shared';
import { COLORS, FONT_SIZES, SHADOWS, SPACING } from '../../theme';

interface Props {
    seasonBadges: UserSeasonBadge[];
}

export const ProfileSeasonBadge = React.memo<Props>(({ seasonBadges }) => {
    if (seasonBadges.length === 0) {
        return null;
    }

    return (
        <View style={styles.card}>
            <Text style={styles.heading}>📜 Huy Hiệu Sổ Sứ Mệnh</Text>
            <View style={styles.badgeList}>
                {seasonBadges.map((b) => (
                    <View key={b.seasonCode} style={styles.badgeChip}>
                        <Text style={styles.badgeTitle}>
                            {b.rankIcon} {b.seasonCode} • Cấp {b.highestLevel}
                        </Text>
                        <Text style={styles.badgeSub}>
                            {b.rankTitle}{b.isEliteUnlocked ? ' (Tinh Anh)' : ''}
                        </Text>
                    </View>
                ))}
            </View>
        </View>
    );
});

ProfileSeasonBadge.displayName = 'ProfileSeasonBadge';

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.tileBg,
        borderRadius: 20,
        padding: SPACING.md,
        marginBottom: SPACING.lg,
        ...SHADOWS.clayLight,
    },
    heading: { fontSize: FONT_SIZES.subtitle, fontWeight: '800', color: COLORS.clayText, marginBottom: 8 },
    badgeList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    badgeChip: {
        backgroundColor: '#FEF3C7', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6,
        borderWidth: 1, borderColor: '#F59E0B',
    },
    badgeTitle: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#92400E' },
    badgeSub: { fontSize: 10, fontWeight: '600', color: '#B45309' },
});
