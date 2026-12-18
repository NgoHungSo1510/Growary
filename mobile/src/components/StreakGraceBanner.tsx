import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { User } from '@shared';
import { apiService } from '../services/api';
import { setCachedSnapshot, SNAPSHOT_KEYS } from '../services/offlineSnapshotStore';
import { SHADOWS } from '../theme';

export interface StreakGraceBannerProps {
    user: User | null;
    onStreakUpdated?: () => Promise<User | void>;
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function toVnDateKey(input: string | Date): string {
    const vn = new Date(new Date(input).getTime() + VN_OFFSET_MS);
    const y = vn.getUTCFullYear();
    const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
    const d = String(vn.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatRemainingCountdown(deadlineIso: string | null): string {
    if (!deadlineIso) return 'Trong hạn 3 ngày';
    const diffMs = Math.max(0, new Date(deadlineIso).getTime() - Date.now());
    const days = Math.floor(diffMs / 86400000);
    const hours = Math.floor((diffMs % 86400000) / 3600000);
    return `Còn ${days} ngày ${hours} giờ`;
}

export const StreakGraceBanner: React.FC<StreakGraceBannerProps> = React.memo(({ user, onStreakUpdated }) => {
    const [busyAction, setBusyAction] = useState<'rescue' | 'abandon' | null>(null);
    if (!user) return null;

    const info = user.streakShieldInfo;
    const remaining = info?.remaining ?? Math.max(0, 3 - (user.streakRestoresThisMonth || 0));
    const limit = info?.limit ?? 3;
    const inRescueWindow = info ? info.inRescueWindow : Boolean(user.streakGracePeriod);
    const rescueDeadline = info?.rescueDeadline ?? user.streakRescueDeadline ?? null;
    const rescueCost = info?.rescueCost ?? (user.currentStreak || 0) * 50;
    const lastShieldUsedDate = info?.lastShieldUsedDate ?? user.streakShieldLastUsedDate ?? null;

    const yesterdayKey = toVnDateKey(new Date(Date.now() - 86400000));
    const usedShieldYesterday = Boolean(lastShieldUsedDate) && toVnDateKey(lastShieldUsedDate!) === yesterdayKey;

    if (!inRescueWindow && usedShieldYesterday) {
        return (
            <View style={[styles.banner, styles.shieldBanner]}>
                <View style={[styles.iconCircle, styles.shieldIconCircle]}>
                    <MaterialIcons name="shield" size={22} color="#2563EB" />
                </View>
                <View style={styles.textWrap}>
                    <Text style={styles.shieldTitle}>Khiên Streak đã kích hoạt</Text>
                    <Text style={styles.shieldDesc}>
                        🛡️ Khiên Streak vừa tự động bảo vệ chuỗi{' '}
                        <Text style={styles.shieldHighlight}>{user.currentStreak} ngày</Text> (còn {remaining}/{limit} khiên tháng này).
                    </Text>
                </View>
            </View>
        );
    }

    if (!inRescueWindow) return null;

    const handleRescue = () => {
        Alert.alert(
            'Giữ chuỗi bằng Coin',
            `Dùng ${rescueCost.toLocaleString()} Xu để giữ chuỗi ${user.currentStreak} ngày?`,
            [
                { text: 'Hủy', style: 'cancel' },
                {
                    text: 'Xác nhận',
                    onPress: () => {
                        void (async () => {
                            try {
                                setBusyAction('rescue');
                                const res = await apiService.rescueStreakWithCoins();
                                await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, {
                                    ...user,
                                    coins: res.remainingCoins,
                                    streakGracePeriod: false,
                                    streakRescueDeadline: null,
                                    missedStreakDate: null,
                                    streakShieldInfo: info
                                        ? { ...info, inRescueWindow: false, rescueDeadline: null }
                                        : undefined,
                                });
                                await onStreakUpdated?.();
                                Alert.alert('Thành công', res.message || `Đã giữ chuỗi ${res.currentStreak} ngày!`);
                            } catch (err: unknown) {
                                const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
                                    || 'Không thể cứu chuỗi bằng Coin.';
                                Alert.alert('Thông báo', msg);
                            } finally {
                                setBusyAction(null);
                            }
                        })();
                    },
                },
            ]
        );
    };

    const handleAbandon = () => {
        Alert.alert(
            'Bỏ chuỗi Streak',
            `Bạn chắc chắn muốn bỏ chuỗi ${user.currentStreak} ngày và đặt lại về 0?`,
            [
                { text: 'Quay lại', style: 'cancel' },
                {
                    text: 'Bỏ chuỗi',
                    style: 'destructive',
                    onPress: () => {
                        void (async () => {
                            try {
                                setBusyAction('abandon');
                                await apiService.abandonStreak();
                                await setCachedSnapshot(SNAPSHOT_KEYS.USER_PROFILE, {
                                    ...user,
                                    currentStreak: 0,
                                    streakGracePeriod: false,
                                    streakRescueDeadline: null,
                                    missedStreakDate: null,
                                    streakShieldInfo: info
                                        ? { ...info, inRescueWindow: false, rescueDeadline: null, rescueCost: 0 }
                                        : undefined,
                                });
                                await onStreakUpdated?.();
                            } catch {
                                Alert.alert('Lỗi', 'Không thể bỏ chuỗi lúc này.');
                            } finally {
                                setBusyAction(null);
                            }
                        })();
                    },
                },
            ]
        );
    };

    return (
        <View style={[styles.banner, styles.rescueBanner]}>
            <View style={styles.rescueTopRow}>
                <View style={[styles.iconCircle, styles.rescueIconCircle]}>
                    <MaterialIcons name="local-fire-department" size={22} color="#DC2626" />
                </View>
                <View style={styles.textWrap}>
                    <Text style={styles.rescueTitle}>
                        ⚠️ Chuỗi {user.currentStreak} ngày chờ cứu • {formatRemainingCountdown(rescueDeadline)}
                    </Text>
                    <Text style={styles.rescueDesc}>
                        Đã hết khiên tháng này ({remaining}/{limit}). Hãy chọn giữ chuỗi bằng Coin hoặc bỏ chuỗi.
                    </Text>
                </View>
            </View>
            <View style={styles.actionRow}>
                <TouchableOpacity
                    style={[styles.btn, styles.rescueBtn, busyAction !== null && styles.btnDisabled]}
                    onPress={handleRescue}
                    disabled={busyAction !== null}
                >
                    {busyAction === 'rescue' ? (
                        <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                        <Text style={styles.rescueBtnText}>🪙 Giữ chuỗi ({rescueCost.toLocaleString()} Xu)</Text>
                    )}
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.btn, styles.abandonBtn, busyAction !== null && styles.btnDisabled]}
                    onPress={handleAbandon}
                    disabled={busyAction !== null}
                >
                    {busyAction === 'abandon' ? (
                        <ActivityIndicator size="small" color="#991B1B" />
                    ) : (
                        <Text style={styles.abandonBtnText}>❌ Bỏ chuỗi</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
});

const styles = StyleSheet.create({
    banner: { borderWidth: 1.5, borderRadius: 18, padding: 13, marginHorizontal: 16, marginTop: 10, marginBottom: 8, ...SHADOWS.clayLight },
    shieldBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#EFF6FF', borderColor: '#3B82F6' },
    rescueBanner: { backgroundColor: '#FFF7ED', borderColor: '#EA580C', gap: 10 },
    rescueTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    shieldIconCircle: { backgroundColor: '#DBEAFE' },
    rescueIconCircle: { backgroundColor: '#FEE2E2' },
    textWrap: { flex: 1 },
    shieldTitle: { fontSize: 13, fontWeight: '700', color: '#1E40AF', marginBottom: 2 },
    shieldDesc: { fontSize: 12, color: '#1E3A8A', lineHeight: 17 },
    shieldHighlight: { fontWeight: '700', color: '#2563EB' },
    rescueTitle: { fontSize: 13, fontWeight: '700', color: '#9A3412', marginBottom: 2 },
    rescueDesc: { fontSize: 12, color: '#7C2D12', lineHeight: 16 },
    actionRow: { flexDirection: 'row', gap: 8 },
    btn: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    rescueBtn: { backgroundColor: '#EA580C' },
    rescueBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
    abandonBtn: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5' },
    abandonBtnText: { color: '#991B1B', fontSize: 12, fontWeight: '700' },
    btnDisabled: { opacity: 0.6 },
});
