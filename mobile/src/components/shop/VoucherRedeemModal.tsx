import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    Pressable,
    ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { Voucher } from '../../types';
import { COLORS } from '../../theme';

interface VoucherRedeemModalProps {
    visible: boolean;
    voucher: Voucher | null;
    purchasedTitle: string;
    isRedeeming: boolean;
    onUseNow: () => void;
    onUseLater: () => void;
}

/**
 * Confirmation modal shown after purchasing or selecting a voucher to redeem now or keep for later.
 */
export const VoucherRedeemModal: React.FC<VoucherRedeemModalProps> = ({
    visible,
    voucher,
    purchasedTitle,
    isRedeeming,
    onUseNow,
    onUseLater,
}) => {
    if (!voucher) return null;

    const handleDismiss = isRedeeming ? undefined : onUseLater;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleDismiss}
        >
            <Pressable style={styles.modalOverlay} onPress={handleDismiss}>
                <Pressable style={styles.postPurchaseModal} onPress={(e) => e.stopPropagation()}>
                    <Text style={styles.emojiIcon}>
                        {voucher?.isOfflinePending ? '🚚' : voucher?.rewardTitleSnapshot ? '🎟️' : '🎉'}
                    </Text>
                    <Text style={styles.ppTitle}>
                        {voucher?.isOfflinePending
                            ? 'Đã đặt hàng (Offline)!'
                            : purchasedTitle
                            ? 'Đổi thành công!'
                            : 'Dùng Voucher'}
                    </Text>
                    <Text style={styles.ppSubtitle}>
                        {voucher?.isOfflinePending
                            ? `"${purchasedTitle || voucher?.rewardTitleSnapshot}" đã được lưu trên máy. Đơn hàng sẽ tự động gửi yêu cầu lên server ngay khi có mạng!`
                            : purchasedTitle
                            ? `"${purchasedTitle}" đã vào kho của bạn.`
                            : `Bạn có muốn dùng "${voucher?.rewardTitleSnapshot}" ngay không?`}
                    </Text>

                    <View style={styles.ppActions}>
                        {voucher?.isOfflinePending ? (
                            <TouchableOpacity
                                style={[styles.ppUseNowBtn, { width: '100%', borderRadius: 16 }]}
                                onPress={onUseLater}
                            >
                                <LinearGradient
                                    colors={[COLORS.clayAccent2, '#EC4899']}
                                    style={[styles.ppUseNowGradient, { paddingVertical: 12 }]}
                                >
                                    <Text style={styles.ppUseNowText}>Đã hiểu (Chờ đồng bộ)</Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={styles.ppUseLaterBtn}
                                    disabled={isRedeeming}
                                    onPress={onUseLater}
                                >
                                    <MaterialIcons name="inventory-2" size={18} color={COLORS.clayText} />
                                    <Text style={styles.ppUseLaterText}>Để sau</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.ppUseNowBtn, isRedeeming && { opacity: 0.7 }]}
                                    disabled={isRedeeming}
                                    onPress={onUseNow}
                                >
                                    <LinearGradient
                                        colors={[COLORS.clayAccent2, '#EC4899']}
                                        style={styles.ppUseNowGradient}
                                    >
                                        {isRedeeming ? (
                                            <ActivityIndicator size="small" color="#FFF" />
                                        ) : (
                                            <>
                                                <MaterialIcons name="play-arrow" size={18} color="#FFF" />
                                                <Text style={styles.ppUseNowText}>Dùng ngay</Text>
                                            </>
                                        )}
                                    </LinearGradient>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </Pressable>
            </Pressable>
        </Modal>
    );
};

interface ProcessingModalProps {
    visible: boolean;
    onClose: () => void;
}

const PROCESSING_AUTO_CLOSE_MS = 3000;

/**
 * Feedback modal shown after submitting a voucher redemption request.
 * Auto-dismisses after 3 seconds and supports backdrop tap or hardware back dismissal.
 */
export const ProcessingModal: React.FC<ProcessingModalProps> = ({ visible, onClose }) => {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!visible) return;
        const timer = setTimeout(() => {
            onCloseRef.current();
        }, PROCESSING_AUTO_CLOSE_MS);
        return () => clearTimeout(timer);
    }, [visible]);

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <Pressable style={styles.modalOverlay} onPress={onClose}>
                <Pressable
                    style={[styles.postPurchaseModal, { alignItems: 'center' }]}
                    onPress={(e) => e.stopPropagation()}
                >
                    <Text style={styles.emojiIcon}>⏳</Text>
                    <Text style={styles.ppTitle}>Đang xử lý</Text>
                    <Text style={[styles.ppSubtitle, { textAlign: 'center', marginBottom: 20 }]}>
                        Yêu cầu sử dụng phần thưởng của bạn đã được gửi. Vui lòng chờ Admin duyệt và trao quà nhé!
                    </Text>
                    <TouchableOpacity
                        style={[styles.ppUseNowBtn, { width: '100%', borderRadius: 16 }]}
                        onPress={onClose}
                    >
                        <LinearGradient
                            colors={[COLORS.clayAccent2, '#EC4899']}
                            style={[styles.ppUseNowGradient, { paddingVertical: 14 }]}
                        >
                            <Text style={styles.ppUseNowText}>Đã hiểu</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                    <Text style={styles.autoDismissHint}>
                        Tự động đóng sau 3 giây hoặc chạm ra ngoài để đóng
                    </Text>
                </Pressable>
            </Pressable>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    postPurchaseModal: {
        width: '100%',
        maxWidth: 340,
        backgroundColor: COLORS.clayCard,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
        elevation: 8,
    },
    emojiIcon: { fontSize: 48, textAlign: 'center', marginBottom: 8 },
    ppTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 8 },
    ppSubtitle: { fontSize: 13, color: 'rgba(93,64,55,0.7)', textAlign: 'center', marginBottom: 20 },
    ppActions: { flexDirection: 'row', gap: 12, width: '100%' },
    ppUseLaterBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 12,
        borderRadius: 14,
        backgroundColor: 'rgba(93,64,55,0.08)',
    },
    ppUseLaterText: { fontSize: 14, fontWeight: 'bold', color: COLORS.clayText },
    ppUseNowBtn: { flex: 1, borderRadius: 14, overflow: 'hidden' },
    ppUseNowGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 12,
    },
    ppUseNowText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
    autoDismissHint: {
        marginTop: 10,
        fontSize: 11,
        color: 'rgba(93,64,55,0.6)',
        textAlign: 'center',
    },
});
