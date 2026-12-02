import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { UserPassProgressDTO } from '@shared';
import { COLORS, FONT_SIZES, SHADOWS, SPACING } from '../../theme';

interface Props {
    progress: UserPassProgressDTO;
    vaultMaxDeposit?: number;
    vaultWithdrawLevel?: number;
    vaultLastDays?: number;
    canWithdrawVault: boolean;
    vaultUnlockReason: string;
    claimingKey: string | null;
    onWithdraw: () => void;
}

export const PassVaultCard = React.memo<Props>(({
    progress,
    vaultMaxDeposit,
    vaultWithdrawLevel,
    vaultLastDays,
    canWithdrawVault,
    vaultUnlockReason,
    claimingKey,
    onWithdraw,
}) => {
    const maxDeposit = vaultMaxDeposit ?? 2000;
    const withdrawLevel = vaultWithdrawLevel ?? 60;
    const lastDays = vaultLastDays ?? 7;
    const pct = maxDeposit > 0
        ? Math.min(100, Math.round((progress.vaultDepositedTotal / maxDeposit) * 100))
        : 0;
    const canWithdrawNow = canWithdrawVault && progress.vaultCoins > 0;
    const isBusy = claimingKey !== null;

    const handlePress = () => {
        if (!canWithdrawNow) {
            Alert.alert(
                !canWithdrawVault ? 'Két Sắt Đang Khóa' : 'Két Sắt Chưa Có Xu',
                `Két Sắt tích xu từ tab Nhiệm Vụ (tối đa ${maxDeposit.toLocaleString('vi-VN')} Xu/mùa). Rút xu mở khóa khi đạt Cấp ${withdrawLevel} hoặc trong ${lastDays} ngày cuối mùa.`
            );
            return;
        }
        onWithdraw();
    };

    return (
        <View style={styles.card}>
            <View style={styles.headerRow}>
                <Text style={styles.title}>🏦 Két Sắt Mùa</Text>
                <Text style={styles.balance}>{progress.vaultCoins.toLocaleString('vi-VN')} Xu chờ rút</Text>
            </View>

            <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${pct}%` }]} />
            </View>

            <Text style={styles.guideText}>
                💡 Tích Xu từ tab Nhiệm Vụ • Mở rút tại Cấp {withdrawLevel} hoặc {lastDays} ngày cuối mùa
            </Text>

            <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                    Đã tích lũy: {progress.vaultDepositedTotal.toLocaleString('vi-VN')}/{maxDeposit.toLocaleString('vi-VN')} Xu
                </Text>
                <Text style={styles.metaText}>
                    Đã rút: {progress.vaultWithdrawnTotal.toLocaleString('vi-VN')} Xu
                </Text>
            </View>

            <View style={styles.footerRow}>
                <Text style={styles.reasonText} numberOfLines={2}>
                    {vaultUnlockReason} (tiếp tục tích thêm sau khi rút)
                </Text>
                <TouchableOpacity
                    style={[styles.withdrawBtn, (!canWithdrawNow || isBusy) && styles.withdrawBtnDisabled]}
                    disabled={isBusy}
                    onPress={handlePress}
                    activeOpacity={0.85}
                >
                    <Text style={styles.withdrawBtnText}>
                        {claimingKey === 'withdraw-vault'
                            ? 'Đang rút...'
                            : canWithdrawNow
                            ? 'Rút Xu'
                            : '🔒 Rút Xu'}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
});

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.tileBg,
        borderRadius: 18,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderWidth: 1.5,
        borderColor: COLORS.gold,
        ...SHADOWS.clayLight,
    },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { fontSize: FONT_SIZES.subtitle, fontWeight: '800', color: COLORS.clayText },
    balance: { fontSize: FONT_SIZES.subtitle, fontWeight: '800', color: '#B45309' },
    barBg: {
        height: 10,
        backgroundColor: COLORS.clayInset,
        borderRadius: 999,
        marginTop: SPACING.sm,
        overflow: 'hidden',
    },
    barFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 999 },
    guideText: { fontSize: FONT_SIZES.caption, color: '#92400E', fontWeight: '600', marginTop: 6 },
    metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    metaText: { fontSize: FONT_SIZES.caption, fontWeight: '600', color: COLORS.clayText },
    footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: SPACING.sm },
    reasonText: { flex: 1, fontSize: FONT_SIZES.caption, color: '#78716C' },
    withdrawBtn: {
        backgroundColor: '#F59E0B',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
    },
    withdrawBtnDisabled: { backgroundColor: '#D6D3D1' },
    withdrawBtnText: { color: '#FFFFFF', fontSize: FONT_SIZES.caption, fontWeight: '800' },
});

