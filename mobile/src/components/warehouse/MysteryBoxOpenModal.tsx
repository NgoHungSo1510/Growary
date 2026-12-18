import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, ActivityIndicator, Image } from 'react-native';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { apiService } from '../../services/api';
import { OpenMysteryBoxResult, InventoryItem } from '@shared';
import { isNetworkOrServerSleepError } from '../../services/serverReachability';
import { getCachedSnapshot, setCachedSnapshot, SNAPSHOT_KEYS } from '../../services/offlineSnapshotStore';
import { enqueueOfflineAction } from '../../services/offlineSyncService';
import { applyOfflineCurrencyDelta } from '../../services/offlineEconomyEngine';
import { COLORS, FONT_SIZES, SPACING } from '../../theme';
import { AvatarFrameRing } from '../common/AvatarFrameRing';

interface MysteryBoxOpenModalProps {
    visible: boolean;
    box: {
        boxId: string;
        name: string;
        description?: string;
        rarity?: string;
        quantity: number;
        imageUrl?: string;
    } | null;
    onClose: () => void;
    onSuccess?: (result: OpenMysteryBoxResult) => void;
}

function extractBoxErrorMessage(err: unknown): string {
    if (typeof err === 'object' && err !== null) {
        const withResp = err as { response?: { data?: { message?: string; error?: string } }; message?: string };
        return withResp.response?.data?.message || withResp.response?.data?.error || withResp.message || 'Không thể mở rương';
    }
    return 'Không thể mở rương';
}

function renderRewardIcon(type: string): React.ReactNode {
    if (type === 'coins') return <MaterialIcons name="monetization-on" size={24} color="#FFD700" />;
    if (type === 'fragment') return <MaterialCommunityIcons name="puzzle" size={24} color="#FFD700" />;
    return <MaterialIcons name="card-giftcard" size={24} color="#FFD700" />;
}

function formatConversionSummary(conv: NonNullable<OpenMysteryBoxResult['duplicateConversion']>['reward']): string {
    return [
        conv.coins > 0 ? `+${conv.coins} Xu` : '',
        conv.tickets > 0 ? `+${conv.tickets} Vé Gacha` : '',
        conv.xp > 0 ? `+${conv.xp} EXP` : '',
    ]
        .filter(Boolean)
        .join('  •  ') || '+0 Xu';
}

export const MysteryBoxOpenModal: React.FC<MysteryBoxOpenModalProps> = ({
    visible,
    box,
    onClose,
    onSuccess,
}) => {
    const [step, setStep] = useState<'idle' | 'opening' | 'revealed'>('idle');
    const [result, setResult] = useState<OpenMysteryBoxResult | null>(null);
    const [remainingQty, setRemainingQty] = useState<number>(box?.quantity || 1);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    React.useEffect(() => {
        if (visible && box) {
            setRemainingQty(box.quantity);
            setStep('idle');
            setResult(null);
            setErrorMsg(null);
        }
    }, [visible, box]);

    const scaleAnim = useRef(new Animated.Value(1)).current;
    const shakeAnim = useRef(new Animated.Value(0)).current;

    const handleOpenBox = async () => {
        if (!box || step === 'opening') return;

        setErrorMsg(null);
        setStep('opening');

        Animated.loop(
            Animated.sequence([
                Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
                Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
                Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
            ]),
            { iterations: 6 }
        ).start();

        Animated.sequence([
            Animated.timing(scaleAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
            Animated.timing(scaleAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]).start();

        try {
            const data: OpenMysteryBoxResult = await apiService.openWarehouseBox(box.boxId);
            setResult(data);
            const remaining = data.userInventoryUpdated?.remainingBoxes ?? data.remainingBoxes ?? 0;
            setRemainingQty(remaining);
            if (onSuccess) onSuccess(data);
            setStep('revealed');
        } catch (err: unknown) {
            if (isNetworkOrServerSleepError(err)) {
                try {
                    const invData = (await getCachedSnapshot<{ inventory: InventoryItem[]; vouchers: unknown[]; vipStatus: unknown }>(SNAPSHOT_KEYS.INVENTORY)) || {
                        inventory: [],
                        vouchers: [],
                        vipStatus: null,
                    };
                    const boxItem = invData.inventory.find((i) => i.boxId === box.boxId || i.id === box.boxId || i.displayName === box.name);
                    let rem = Math.max(0, remainingQty - 1);
                    if (boxItem) {
                        boxItem.quantity -= 1;
                        rem = Math.max(0, boxItem.quantity);
                        if (boxItem.quantity <= 0) {
                            invData.inventory = invData.inventory.filter((i) => i !== boxItem);
                        }
                    }
                    await setCachedSnapshot(SNAPSHOT_KEYS.INVENTORY, invData);

                    const coinsWon = Math.floor(Math.random() * 50) + 50;
                    await applyOfflineCurrencyDelta({ coinsDelta: coinsWon });

                    const offlineResult: OpenMysteryBoxResult = {
                        success: true,
                        rewardType: 'coins',
                        rewardName: `${coinsWon} Xu`,
                        amount: coinsWon,
                        remainingBoxes: rem,
                        boxId: box.boxId,
                        boxName: box.name,
                    };

                    await enqueueOfflineAction({
                        type: 'OPEN_MYSTERY_BOX_OFFLINE',
                        payload: {
                            boxId: box.boxId,
                            quantity: 1,
                            awardedCoins: coinsWon,
                        },
                    });

                    setResult(offlineResult);
                    setRemainingQty(rem);
                    if (onSuccess) onSuccess(offlineResult);
                    setStep('revealed');
                    return;
                } catch {
                    // fallback to standard error
                }
            }
            setErrorMsg(extractBoxErrorMessage(err));
            setStep('idle');
        }
    };

    const handleClose = () => {
        setStep('idle');
        setResult(null);
        setErrorMsg(null);
        onClose();
    };

    if (!box) return null;

    return (
        <Modal visible={visible} animationType="fade" transparent>
            <View style={styles.overlay}>
                <View style={styles.cardContainer}>
                    <LinearGradient colors={['#1E1B4B', '#2E1065', '#0F172A']} style={styles.cardGradient}>
                        <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
                            <MaterialIcons name="close" size={22} color="rgba(255, 255, 255, 0.6)" />
                        </TouchableOpacity>

                        {step !== 'revealed' ? (
                            <>
                                <Text style={styles.title}>{box.name}</Text>
                                {Boolean(box.description?.trim()) && (
                                    <Text style={styles.description}>{box.description}</Text>
                                )}
                                <Text style={styles.subtitle}>Còn lại trong kho: {remainingQty} rương</Text>

                                <Animated.View
                                    style={[
                                        styles.chestContainer,
                                        { transform: [{ scale: scaleAnim }, { translateX: shakeAnim }] },
                                    ]}
                                >
                                    <LinearGradient colors={['#A855F7', '#6366F1']} style={styles.chestAura}>
                                        {box.imageUrl ? (
                                            <Image source={{ uri: box.imageUrl }} style={{ width: 72, height: 72, borderRadius: 12 }} resizeMode="contain" />
                                        ) : (
                                            <MaterialCommunityIcons name="treasure-chest" size={72} color="#FFD700" />
                                        )}
                                    </LinearGradient>
                                </Animated.View>

                                {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

                                <TouchableOpacity
                                    style={[styles.btn, step === 'opening' && styles.btnDisabled]}
                                    onPress={handleOpenBox}
                                    disabled={step === 'opening' || remainingQty < 1}
                                    activeOpacity={0.85}
                                >
                                    <LinearGradient
                                        colors={remainingQty > 0 ? ['#FFD54F', '#FFA726'] : ['#8E8E93', '#636666']}
                                        style={styles.btnGradient}
                                    >
                                        {step === 'opening' ? (
                                            <ActivityIndicator size="small" color="#3E2723" />
                                        ) : (
                                            <>
                                                <MaterialCommunityIcons
                                                    name="key-variant"
                                                    size={18}
                                                    color="#3E2723"
                                                    style={styles.keyIcon}
                                                />
                                                <Text style={styles.btnText}>
                                                    {remainingQty > 0 ? 'MỞ RƯƠNG NGAY' : 'HẾT RƯƠNG'}
                                                </Text>
                                            </>
                                        )}
                                    </LinearGradient>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <>
                                <View style={styles.congratsAura}>
                                    <MaterialIcons name="auto-awesome" size={48} color="#FFD700" />
                                </View>
                                <Text style={styles.congratsTitle}>CHÚC MỪNG BẠN!</Text>
                                <Text style={styles.congratsSubtitle}>
                                    Đã nhận được phần thưởng từ {box.name}
                                </Text>

                                <View style={styles.rewardsList}>
                                    {result?.frameReward && (
                                        <View style={styles.frameBanner}>
                                            <AvatarFrameRing frame={result.frameReward} size={56} ringWidth={4.5}>
                                                <MaterialIcons name="person" size={26} color={COLORS.clayText} />
                                            </AvatarFrameRing>
                                            <View style={styles.frameBannerText}>
                                                <Text style={styles.frameBannerBadge}>🖼️ KHUNG AVATAR MỚI!</Text>
                                                <Text style={styles.frameBannerName}>{result.frameReward.name}</Text>
                                                <Text style={styles.frameBannerHint}>Vào Hồ sơ để trang bị ngay</Text>
                                            </View>
                                        </View>
                                    )}
                                    {result?.duplicateConversion && (
                                        <View style={styles.dupBanner}>
                                            <MaterialIcons name="autorenew" size={28} color={COLORS.clayAccent1} />
                                            <View style={styles.frameBannerText}>
                                                <Text style={styles.dupBannerBadge}>♻️ QUY ĐỔI KHUNG TRÙNG</Text>
                                                <Text style={styles.frameBannerName}>{result.duplicateConversion.frameName}</Text>
                                                <Text style={styles.dupBannerValue}>{formatConversionSummary(result.duplicateConversion.reward)}</Text>
                                            </View>
                                        </View>
                                    )}
                                    {(() => {
                                        const hasBanner = Boolean(result?.frameReward || result?.duplicateConversion);
                                        const items = (result?.rewards ?? []).filter((r) => !hasBanner || r.type !== 'avatar_frame');
                                        if (items.length > 0) {
                                            return items.map((r, idx) => (
                                                <View key={idx} style={styles.rewardCard}>
                                                    {renderRewardIcon(r.type)}
                                                    <Text style={styles.rewardName}>{r.name}</Text>
                                                    <Text style={styles.rewardAmount}>+{r.amount}</Text>
                                                </View>
                                            ));
                                        }
                                        if (hasBanner) return null;
                                        return (
                                            <View style={styles.rewardCard}>
                                                <MaterialIcons name="monetization-on" size={24} color="#FFD700" />
                                                <Text style={styles.rewardName}>{result?.rewardName || '50 Xu May Mắn'}</Text>
                                                <Text style={styles.rewardAmount}>+{result?.amount || 50}</Text>
                                            </View>
                                        );
                                    })()}
                                </View>

                                <Text style={styles.remainingHint}>
                                    Còn lại trong kho: {remainingQty} rương
                                </Text>

                                <View style={styles.actionRow}>
                                    {remainingQty > 0 && (
                                        <TouchableOpacity style={[styles.btn, styles.btnContinue]} onPress={handleOpenBox}>
                                            <LinearGradient colors={['#FFD54F', '#FFA726']} style={styles.btnGradient}>
                                                <Text style={styles.btnText}>MỞ TIẾP</Text>
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity style={[styles.btn, styles.btnDone]} onPress={handleClose}>
                                        <View style={styles.btnGradient}>
                                            <Text style={[styles.btnText, styles.btnDoneText]}>XONG</Text>
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </LinearGradient>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.8)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
    cardContainer: { width: '100%', maxWidth: 360, borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(168, 85, 247, 0.4)', elevation: 10 },
    cardGradient: { padding: 24, alignItems: 'center', position: 'relative' },
    closeBtn: { position: 'absolute', top: 16, right: 16, zIndex: 10 },
    title: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', textAlign: 'center', marginTop: 6 },
    description: { fontSize: 13, color: '#CBD5E1', textAlign: 'center', lineHeight: 19, marginTop: 6, marginBottom: 4, paddingHorizontal: 8 },
    subtitle: { fontSize: 12, color: '#E2E8F0', marginTop: 4, marginBottom: 16 },
    chestContainer: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
    chestAura: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFD700' },
    errorText: { color: '#F87171', fontSize: 12, marginBottom: 12, textAlign: 'center' },
    btn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginTop: 8 },
    btnDisabled: { opacity: 0.6 },
    btnContinue: { flex: 1, marginRight: 8 },
    btnDone: { flex: 1, backgroundColor: 'rgba(255,255,255,0.15)' },
    btnDoneText: { color: '#FFF' },
    btnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 20 },
    keyIcon: { marginRight: 6 },
    btnText: { fontSize: 14, fontWeight: '900', color: '#3E2723', letterSpacing: 0.6 },
    congratsAura: {
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: 'rgba(255, 215, 0, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    congratsTitle: { fontSize: 20, fontWeight: '900', color: '#FFD700', letterSpacing: 1 },
    congratsSubtitle: { fontSize: 12, color: '#E2E8F0', marginVertical: 4, textAlign: 'center' },
    rewardsList: { width: '100%', marginVertical: 14 },
    rewardCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 12,
        padding: 12,
        marginVertical: 4,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.4)',
    },
    rewardName: { flex: 1, marginLeft: 10, fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
    rewardAmount: { fontSize: 14, fontWeight: '900', color: '#FFD700' },
    remainingHint: { fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', marginBottom: 14 },
    actionRow: { flexDirection: 'row', width: '100%' },
    frameBanner: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: 'rgba(250, 204, 21, 0.16)', borderRadius: 14, padding: SPACING.md, marginBottom: SPACING.sm, borderWidth: 1.5, borderColor: COLORS.yellowBadge },
    dupBanner: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: 'rgba(251, 155, 143, 0.14)', borderRadius: 14, padding: SPACING.md, marginBottom: SPACING.sm, borderWidth: 1.5, borderColor: COLORS.clayAccent1 },
    frameBannerText: { flex: 1 },
    frameBannerBadge: { fontSize: FONT_SIZES.caption, fontWeight: '900', color: COLORS.gold, letterSpacing: 0.5 },
    dupBannerBadge: { fontSize: FONT_SIZES.caption, fontWeight: '900', color: COLORS.clayAccent1, letterSpacing: 0.5 },
    frameBannerName: { fontSize: FONT_SIZES.body, fontWeight: '800', color: COLORS.tileBg, marginTop: 2 },
    frameBannerHint: { fontSize: FONT_SIZES.caption, color: COLORS.clayInset, marginTop: 2 },
    dupBannerValue: { fontSize: FONT_SIZES.caption + 1, fontWeight: '800', color: COLORS.gold, marginTop: 3 },
});

export default MysteryBoxOpenModal;
