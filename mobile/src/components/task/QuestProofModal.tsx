import React, { useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    Animated,
    Image,
    Alert,
    Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../../theme';

export interface QuestProofModalProps {
    pickerIndex: number | null;
    onClosePicker: () => void;
    onSelectProof: (source: 'camera' | 'library' | 'none') => void;
    celebrationData: {
        title: string;
        xp: number;
        coin: number;
        isLate: boolean;
        latePercentage: number;
    } | null;
    onCloseCelebration: () => void;
    proofPreviewUrl: string | null;
    onCloseProofPreview: () => void;
}

/**
 * Mở camera thiết bị để chụp ảnh minh chứng nhiệm vụ và trả về chuỗi Data URI base64.
 */
export const launchCameraBase64 = async (): Promise<string | null> => {
    try {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
            Alert.alert('Cần quyền truy cập', 'Vui lòng cho phép ứng dụng sử dụng Camera trong cài đặt.');
            return null;
        }

        const res = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.35,
            base64: true,
            allowsEditing: false,
        });

        if (!res.canceled && res.assets?.[0]?.base64) {
            return `data:image/jpeg;base64,${res.assets[0].base64}`;
        }
        return null;
    } catch {
        Alert.alert('Lỗi Camera', 'Không thể mở camera trên thiết bị. Bạn có thể chọn "Xác nhận không kèm ảnh".');
        return null;
    }
};

/**
 * Mở thư viện ảnh hệ thống để chọn ảnh minh chứng nhiệm vụ và trả về chuỗi Data URI base64.
 * Trên Android 13+ dùng trực tiếp Android Photo Picker không cần chặn quyền bộ nhớ cũ.
 */
export const launchLibraryBase64 = async (): Promise<string | null> => {
    try {
        if (Platform.OS === 'ios') {
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) {
                Alert.alert('Cần quyền truy cập', 'Vui lòng cho phép ứng dụng truy cập thư viện ảnh.');
                return null;
            }
        }

        const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.35,
            base64: true,
            allowsEditing: false,
        });

        if (!res.canceled && res.assets?.[0]?.base64) {
            return `data:image/jpeg;base64,${res.assets[0].base64}`;
        }
        return null;
    } catch {
        Alert.alert('Lỗi thư viện ảnh', 'Không thể mở thư viện ảnh. Bạn có thể chọn "Xác nhận không kèm ảnh".');
        return null;
    }
};

export const QuestProofModal: React.FC<QuestProofModalProps> = React.memo(
    ({
        pickerIndex,
        onClosePicker,
        onSelectProof,
        celebrationData,
        onCloseCelebration,
        proofPreviewUrl,
        onCloseProofPreview,
    }) => {
        const celebrationScale = useRef(new Animated.Value(0)).current;

        useEffect(() => {
            if (celebrationData) {
                celebrationScale.setValue(0);
                Animated.spring(celebrationScale, {
                    toValue: 1,
                    friction: 4,
                    tension: 60,
                    useNativeDriver: true,
                }).start();
            }
        }, [celebrationData, celebrationScale]);

        return (
            <>
                {/* 📸 Proof Picker Modal */}
                <Modal
                    visible={pickerIndex !== null}
                    transparent
                    animationType="slide"
                    onRequestClose={onClosePicker}
                >
                    <View style={styles.pickerOverlay}>
                        <TouchableOpacity
                            style={styles.pickerBackdrop}
                            activeOpacity={1}
                            onPress={onClosePicker}
                        />
                        <View style={styles.pickerSheet}>
                            <View style={styles.pickerHandle} />
                            <Text style={styles.pickerTitle}>📸 Gửi bằng chứng</Text>
                            <Text style={styles.pickerSubtitle}>
                                Chụp ảnh, chọn từ thư viện hoặc xác nhận hoàn thành ngay (hỗ trợ offline)
                            </Text>

                            <View style={styles.pickerButtons}>
                                <TouchableOpacity
                                    style={styles.pickerBtn}
                                    activeOpacity={0.7}
                                    onPress={() => onSelectProof('camera')}
                                >
                                    <View style={[styles.pickerIconBox, { backgroundColor: 'rgba(251,155,143,0.15)' }]}>
                                        <MaterialIcons name="photo-camera" size={28} color={COLORS.clayAccent1} />
                                    </View>
                                    <Text style={styles.pickerBtnTitle}>Chụp ảnh</Text>
                                    <Text style={styles.pickerBtnSub}>Mở camera</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.pickerBtn}
                                    activeOpacity={0.7}
                                    onPress={() => onSelectProof('library')}
                                >
                                    <View style={[styles.pickerIconBox, { backgroundColor: 'rgba(245,119,153,0.12)' }]}>
                                        <MaterialIcons name="photo-library" size={28} color={COLORS.clayAccent2} />
                                    </View>
                                    <Text style={styles.pickerBtnTitle}>Thư viện</Text>
                                    <Text style={styles.pickerBtnSub}>Chọn ảnh có sẵn</Text>
                                </TouchableOpacity>
                            </View>

                            <TouchableOpacity
                                style={styles.instantDoneBtn}
                                activeOpacity={0.8}
                                onPress={() => onSelectProof('none')}
                            >
                                <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
                                <Text style={styles.instantDoneBtnText}>Xác nhận hoàn thành ngay (Không kèm ảnh)</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.pickerCancelBtn} onPress={onClosePicker}>
                                <Text style={styles.pickerCancelText}>Hủy</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* 🎉 Celebration Modal */}
                <Modal visible={!!celebrationData} transparent animationType="fade" onRequestClose={onCloseCelebration}>
                    <View style={styles.celebrationOverlay}>
                        <Animated.View style={[styles.celebrationCard, { transform: [{ scale: celebrationScale }] }]}>
                            <LinearGradient colors={[COLORS.clayCard, COLORS.clayAccent1]} style={styles.celebrationGradient}>
                                <Text style={styles.celebrationEmoji}>🎉</Text>
                                <Text style={styles.celebrationTitle}>Quest hoàn thành!</Text>
                                <Text style={styles.celebrationQuestName}>{celebrationData?.title}</Text>

                                <View style={styles.celebrationXpRow}>
                                    <View style={styles.celebrationXpBadge}>
                                        <Text style={styles.celebrationXpText}>+{celebrationData?.xp} XP</Text>
                                    </View>
                                    <View style={[styles.celebrationXpBadge, styles.coinBadge]}>
                                        <Text style={[styles.celebrationXpText, { color: '#92400E' }]}>
                                            +{celebrationData?.coin} 🪙
                                        </Text>
                                    </View>
                                </View>

                                {celebrationData?.isLate && (
                                    <View style={styles.lateWarning}>
                                        <Text style={styles.lateWarningText}>
                                            ⏰ Trễ hạn: -{celebrationData.latePercentage}% phạt
                                        </Text>
                                    </View>
                                )}

                                <TouchableOpacity
                                    style={styles.celebrationBtn}
                                    onPress={onCloseCelebration}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.celebrationBtnText}>Tuyệt vời! 🚀</Text>
                                </TouchableOpacity>
                            </LinearGradient>
                        </Animated.View>
                    </View>
                </Modal>

                {/* 🖼️ Proof Preview Modal */}
                <Modal visible={!!proofPreviewUrl} transparent animationType="fade" onRequestClose={onCloseProofPreview}>
                    <TouchableOpacity style={styles.proofOverlay} activeOpacity={1} onPress={onCloseProofPreview}>
                        <View style={styles.proofContainer}>
                            <Text style={styles.proofTitle}>📸 Bằng chứng</Text>
                            {proofPreviewUrl && (
                                <Image source={{ uri: proofPreviewUrl }} style={styles.proofImage} resizeMode="contain" />
                            )}
                            <TouchableOpacity style={styles.proofCloseBtn} onPress={onCloseProofPreview}>
                                <Text style={styles.proofCloseText}>Đóng</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </Modal>
            </>
        );
    }
);

QuestProofModal.displayName = 'QuestProofModal';

const styles = StyleSheet.create({
    pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    pickerBackdrop: { flex: 1 },
    pickerSheet: {
        backgroundColor: COLORS.warmBg,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 24,
        paddingBottom: 36,
        alignItems: 'center',
        borderTopWidth: 2,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
    },
    pickerHandle: {
        width: 40,
        height: 5,
        backgroundColor: 'rgba(93,64,55,0.15)',
        borderRadius: 3,
        marginBottom: 16,
    },
    pickerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.clayText, textAlign: 'center', marginBottom: 6 },
    pickerSubtitle: {
        fontSize: 13,
        color: COLORS.clayText,
        opacity: 0.55,
        textAlign: 'center',
        marginBottom: 20,
    },
    pickerButtons: { flexDirection: 'row', gap: 16, marginBottom: 16, width: '100%' },
    pickerBtn: {
        flex: 1,
        backgroundColor: '#FFFDF5',
        borderRadius: 20,
        padding: 18,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.6)',
        shadowColor: '#D29664',
        shadowOffset: { width: 4, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    pickerIconBox: {
        width: 54,
        height: 54,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
    },
    pickerBtnTitle: { fontSize: 15, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 2 },
    pickerBtnSub: { fontSize: 11, color: COLORS.clayText, opacity: 0.45 },
    instantDoneBtn: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#10B981',
        paddingVertical: 13,
        borderRadius: 16,
        marginBottom: 12,
    },
    instantDoneBtnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
    pickerCancelBtn: {
        paddingVertical: 10,
        paddingHorizontal: 40,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.6)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
    },
    pickerCancelText: { fontSize: 14, fontWeight: '600', color: COLORS.clayText, opacity: 0.6 },
    celebrationOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
    celebrationCard: { width: '82%', borderRadius: 28, overflow: 'hidden', elevation: 12 },
    celebrationGradient: {
        padding: 28,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.4)',
        borderRadius: 28,
    },
    celebrationEmoji: { fontSize: 52, marginBottom: 10 },
    celebrationTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFF', marginBottom: 6 },
    celebrationQuestName: {
        fontSize: 15,
        fontWeight: '600',
        color: 'rgba(93,64,55,0.8)',
        textAlign: 'center',
        marginBottom: 16,
    },
    celebrationXpRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    celebrationXpBadge: {
        backgroundColor: 'rgba(255,255,255,0.4)',
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
    },
    coinBadge: { backgroundColor: 'rgba(254,240,138,0.6)' },
    celebrationXpText: { fontSize: 16, fontWeight: 'bold', color: COLORS.clayText },
    lateWarning: {
        backgroundColor: '#FEF2F2',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#FCA5A5',
        marginBottom: 14,
    },
    lateWarningText: { fontSize: 12, color: '#EF4444', fontWeight: 'bold' },
    celebrationBtn: {
        backgroundColor: 'rgba(255,255,255,0.92)',
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 16,
        elevation: 3,
    },
    celebrationBtnText: { color: COLORS.clayAccent2, fontSize: 15, fontWeight: 'bold' },
    proofOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
    proofContainer: { width: '85%', backgroundColor: COLORS.warmBg, borderRadius: 24, padding: 20, alignItems: 'center' },
    proofTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 12 },
    proofImage: { width: '100%', height: 280, borderRadius: 16, marginBottom: 16 },
    proofCloseBtn: { paddingHorizontal: 24, paddingVertical: 10, backgroundColor: COLORS.clayAccent2, borderRadius: 12 },
    proofCloseText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
});
