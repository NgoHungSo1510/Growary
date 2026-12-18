import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GachaKeyProgressDTO } from '@shared';
import { COLORS, FONT_SIZES, SHADOWS, SPACING } from '../../theme';

interface GachaKeyProgressCardProps {
    keyProgress: GachaKeyProgressDTO | null;
}

const GachaKeyProgressCardComponent: React.FC<GachaKeyProgressCardProps> = ({ keyProgress }) => {
    if (!keyProgress) return null;

    const {
        currentTier,
        maxTier,
        spinsInTier,
        minSpinsRequired,
        hardPitySpins,
        isKeyUnlocked,
        spinsRemainingToUnlock,
        isMaxTier,
    } = keyProgress;

    const nextTier = Math.min(maxTier, currentTier + 1);
    const ratio = isMaxTier
        ? 1
        : isKeyUnlocked
        ? hardPitySpins > 0
            ? Math.min(1, spinsInTier / Math.max(1, hardPitySpins))
            : 1
        : Math.min(1, spinsInTier / Math.max(1, minSpinsRequired));
    const widthPercent = `${Math.round(ratio * 100)}%` as `${number}%`;

    let headline = '';
    let subline = '';
    if (isMaxTier) {
        headline = `👑 Đã đạt Tầng Tối Đa (Tầng ${maxTier})`;
        subline = 'Bạn đang ở đỉnh cao tháp Gacha!';
    } else if (isKeyUnlocked) {
        headline = `🔓 Chìa Khóa Tầng ${nextTier} đã mở khóa!`;
        subline =
            hardPitySpins > 0
                ? `(Đảm bảo tại lượt ${hardPitySpins} • Hiện tại ${spinsInTier}/${hardPitySpins})`
                : `Đã quay ${spinsInTier} lượt ở Tầng ${currentTier}`;
    } else {
        headline = `🔒 Quay thêm ${spinsRemainingToUnlock} lượt (${spinsInTier}/${minSpinsRequired}) để mở khóa Chìa Khóa Tầng ${nextTier}`;
        subline =
            hardPitySpins > 0
                ? `Bảo hiểm Chìa Khóa tại lượt ${hardPitySpins}`
                : 'Hoàn thành số lượt tối thiểu để mở cơ hội lên tầng';
    }

    const fillStyle = isMaxTier
        ? styles.fillMax
        : isKeyUnlocked
        ? styles.fillUnlocked
        : styles.fillLocked;

    const cardBorderStyle = isMaxTier
        ? styles.cardMax
        : isKeyUnlocked
        ? styles.cardUnlocked
        : styles.cardLocked;

    return (
        <View style={[styles.card, cardBorderStyle]}>
            <Text style={styles.headline}>{headline}</Text>
            <View style={styles.track}>
                <View style={[styles.fillBase, fillStyle, { width: widthPercent }]} />
            </View>
            <Text style={styles.subline}>{subline}</Text>
        </View>
    );
};

export const GachaKeyProgressCard = React.memo(GachaKeyProgressCardComponent);

const styles = StyleSheet.create({
    card: {
        marginHorizontal: SPACING.lg,
        marginTop: SPACING.sm,
        marginBottom: SPACING.xs,
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.md,
        borderRadius: 14,
        backgroundColor: COLORS.tileBg,
        borderWidth: 1.5,
        ...SHADOWS.clayLight,
    },
    cardLocked: {
        borderColor: COLORS.clayAccent1,
    },
    cardUnlocked: {
        borderColor: COLORS.quizCorrect,
    },
    cardMax: {
        borderColor: COLORS.gold,
    },
    headline: {
        fontSize: FONT_SIZES.caption + 1,
        fontWeight: '800',
        color: COLORS.clayText,
        marginBottom: 6,
    },
    track: {
        height: 8,
        borderRadius: 999,
        backgroundColor: COLORS.clayInset,
        overflow: 'hidden',
    },
    fillBase: {
        height: '100%',
        borderRadius: 999,
    },
    fillLocked: {
        backgroundColor: COLORS.clayAccent2,
    },
    fillUnlocked: {
        backgroundColor: COLORS.quizCorrect,
    },
    fillMax: {
        backgroundColor: COLORS.gold,
    },
    subline: {
        marginTop: 5,
        fontSize: FONT_SIZES.caption,
        fontWeight: '600',
        color: COLORS.clayText,
        opacity: 0.78,
    },
});

export default GachaKeyProgressCard;
