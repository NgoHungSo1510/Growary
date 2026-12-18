import React, { useState, useCallback } from 'react';
import { APP_VERSION } from '../config';
import {
    View,
    Text,
    StyleSheet,
    Image,
    TouchableOpacity,
    ScrollView,
    StatusBar,
    Dimensions,
    Alert,
    ActivityIndicator,
    Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { useUnreadNotifications, useBossCollections } from '../hooks';
import { apiService } from '../services/api';
import { COLORS, FONT_SIZES, SHADOWS } from '../theme';
import { VipMiniCard } from '../components/VipMiniCard';
import { VipDetailSection } from '../components/profile/VipDetailSection';
import { NotificationDiagnosticsModal } from '../components/profile/NotificationDiagnosticsModal';
import { AvatarFramePickerModal } from '../components/profile/AvatarFramePickerModal';
import { AvatarFrameRing } from '../components/common/AvatarFrameRing';
import { ProfileSeasonBadge } from '../components/seasonPass';
import { ensureAvatarFrameCatalog, resolveAvatarFrameMeta } from '../utils/avatarFrameMeta';
import { VipStatusResponse } from '../types';

const { width, height } = Dimensions.get('window');

export default function ProfileScreen({ route }: any) {
    const { user, refreshUser, logout } = useAuth();
    const { unreadCount, refreshUnreadCount } = useUnreadNotifications();
    const {
        collections,
        totalUnlocked,
        totalBosses,
        refresh: refreshBossCollections,
    } = useBossCollections();
    const navigation = useNavigation<any>();
    const [isUploading, setIsUploading] = useState(false);
    const [showNotifModal, setShowNotifModal] = useState(false);
    const [showFramePicker, setShowFramePicker] = useState(false);
    const [vipResponse, setVipResponse] = useState<VipStatusResponse | null>(null);
    const hasBossCollections = collections.length > 0 || totalBosses > 0;
    const level = user?.level || 1;
    const levelTitle =
        level >= 10 ? 'Master' : level >= 5 ? 'Adventurer' : 'Beginner';

    useFocusEffect(
        useCallback(() => {
            let isActive = true;

            apiService.getVipStatus()
                .then((data) => {
                    if (isActive) setVipResponse(data);
                })
                .catch(console.error);
            void refreshUnreadCount();
            void refreshBossCollections(true);
            void ensureAvatarFrameCatalog();

            return () => {
                isActive = false;
            };
        }, [refreshUnreadCount, refreshBossCollections])
    );

    const handleLogout = () => {
        Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
            { text: 'Hủy', style: 'cancel' },
            { text: 'Đăng xuất', style: 'destructive', onPress: () => logout() },
        ]);
    };

    const handlePickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: false,
                quality: 0.5,
                base64: true,
            });

            if (!result.canceled && result.assets[0].base64) {
                setIsUploading(true);
                // 1. Upload the image using the existing upload endpoint
                const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;
                const uploadRes = await apiService.uploadProofImage(base64Data);

                // 2. Update user profile with the new avatar URL
                await apiService.updateProfile({ avatar: uploadRes.url });

                // 3. Refresh context
                await refreshUser();
                Alert.alert('Thành công', 'Đổi ảnh đại diện thành công!');
            }
        } catch (error) {
            console.error('Failed to update avatar:', error);
            Alert.alert('Lỗi', 'Không thể cập nhật ảnh đại diện. Vui lòng thử lại.');
        } finally {
            setIsUploading(false);
        }
    };

    const activeFrameMeta = resolveAvatarFrameMeta(user?.avatarFrame);
    const unlockedFrameCount = user?.unlockedAvatarFrames?.length ?? 0;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" />

            {/* Background Blobs */}
            <View style={[styles.blob, styles.blobTop]} />
            <View style={[styles.blob, styles.blobBottom]} />

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* --- HEADER --- */}
                <View style={styles.header}>
                    <Text style={styles.screenTitle}>My Profile</Text>

                    {/* Avatar */}
                    <View style={styles.avatarContainer}>
                        <AvatarFrameRing frameId={user?.avatarFrame} size={128} ringWidth={7}>
                            <LinearGradient
                                colors={[COLORS.clayAccent1, COLORS.clayAccent2]}
                                style={styles.avatarGradient}
                            >
                                <Image
                                    source={{
                                        uri: user?.avatar || 'https://cdn3d.iconscout.com/3d/premium/thumb/cute-robot-waving-hand-6332707-5209353.png',
                                    }}
                                    style={styles.avatarImage}
                                />
                                {isUploading && (
                                    <View style={styles.uploadingOverlay}>
                                        <ActivityIndicator color="#FFF" />
                                    </View>
                                )}
                            </LinearGradient>
                        </AvatarFrameRing>

                        <TouchableOpacity style={styles.cameraBtn} onPress={handlePickImage} disabled={isUploading}>
                            <MaterialIcons name="photo-camera" size={20} color={COLORS.clayAccent2} />
                        </TouchableOpacity>
                    </View>

                    {/* User Info */}
                    <View style={styles.userInfo}>
                        <Text style={styles.userName}>{user?.username || 'Adventurer'}</Text>
                        <Text style={styles.userLevel}>
                            Level {level} • {levelTitle}
                        </Text>
                    </View>

                    <TouchableOpacity style={styles.changePhotoBtn} onPress={handlePickImage} disabled={isUploading}>
                        <Text style={styles.changePhotoText}>{isUploading ? 'Đang tải lên...' : 'Change Photo'}</Text>
                    </TouchableOpacity>
                </View>

                {/* --- VIP STATUS --- */}
                {vipResponse && (
                    <View style={{ marginBottom: 24 }}>
                        <VipMiniCard
                            vipStatus={vipResponse.status}
                        />

                        {/* --- FULL VIP DETAIL SECTION --- */}
                        <VipDetailSection vipResponse={vipResponse} />
                    </View>
                )}

                {/* --- SETTINGS LIST --- */}
                <View style={styles.settingsList}>
                    {/* Reward Mailbox */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7} onPress={() => navigation.navigate('Notifications')}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                                <MaterialIcons name="markunread-mailbox" size={24} color="#D97706" />
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>📬 Hộp thư nhận thưởng</Text>
                                <Text style={styles.tileSubtitle}>Xem phần thưởng & thông báo hệ thống</Text>
                            </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {unreadCount > 0 && (
                                <View style={styles.unreadCountPill}>
                                    <Text style={styles.unreadCountPillText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                                </View>
                            )}
                            <MaterialIcons name="chevron-right" size={24} color="rgba(93, 64, 55, 0.3)" />
                        </View>
                    </TouchableOpacity>
                    {/* Boss Collection Link */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7} onPress={() => navigation.navigate('BossCollection')}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#FEE2E2' }]}>
                                <Text style={{ fontSize: 24 }}>🎴</Text>
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>Bộ sưu tập Boss</Text>
                                <Text style={styles.tileSubtitle}>
                                    {hasBossCollections
                                        ? `Đã đoạt được: ${totalUnlocked} / ${totalBosses} nhân vật`
                                        : 'Các bộ sưu tập nhân vật'}
                                </Text>
                            </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {hasBossCollections && (
                                <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1, borderColor: '#FDE68A' }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#B45309' }}>
                                        🏆 {totalUnlocked}
                                    </Text>
                                </View>
                            )}
                            <MaterialIcons name="chevron-right" size={24} color="rgba(93, 64, 55, 0.3)" />
                        </View>
                    </TouchableOpacity>
                    {/* Avatar Frames Picker */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7} onPress={() => setShowFramePicker(true)}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#FCE7F3' }]}>
                                <Text style={{ fontSize: 22 }}>🖼️</Text>
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>🖼️ Khung Avatar</Text>
                                <Text style={styles.tileSubtitle}>
                                    {activeFrameMeta
                                        ? `Đang đeo: ${activeFrameMeta.name} (${unlockedFrameCount} khung)`
                                        : `Đã mở khóa: ${unlockedFrameCount} khung`}
                                </Text>
                            </View>
                        </View>
                        <MaterialIcons name="chevron-right" size={24} color="rgba(93, 64, 55, 0.3)" />
                    </TouchableOpacity>
                    {/* Account Info */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7} onPress={() => navigation.navigate('EditProfile')}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#DBEAFE' }]}>
                                <MaterialIcons name="person" size={24} color="#3B82F6" />
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>Account Info</Text>
                                <Text style={styles.tileSubtitle}>
                                    {user?.email || 'Email, Password, Username'}
                                </Text>
                            </View>
                        </View>
                        <MaterialIcons name="chevron-right" size={24} color="rgba(93, 64, 55, 0.3)" />
                    </TouchableOpacity>

                    {/* Notifications */}
                    <TouchableOpacity
                        style={styles.clayTile}
                        activeOpacity={0.7}
                        onPress={() => setShowNotifModal(true)}
                    >
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#F3E8FF' }]}>
                                <MaterialIcons name="notifications" size={24} color="#9333EA" />
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>Thông báo & Offline Alarm</Text>
                                <Text style={styles.tileSubtitle}>Kiểm tra quyền, lịch nhắc & gửi thử 5s</Text>
                            </View>
                        </View>
                        <View style={styles.toggleSwitch}>
                            <View style={styles.toggleKnob} />
                        </View>
                    </TouchableOpacity>

                    {/* App Theme */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#FFEDD5' }]}>
                                <MaterialIcons name="palette" size={24} color="#F97316" />
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>App Theme</Text>
                                <Text style={styles.tileSubtitle}>Warm Claymorphism</Text>
                            </View>
                        </View>
                        <MaterialIcons name="chevron-right" size={24} color="rgba(93, 64, 55, 0.3)" />
                    </TouchableOpacity>

                    {/* Help & Support */}
                    <TouchableOpacity style={styles.clayTile} activeOpacity={0.7}>
                        <View style={styles.tileLeft}>
                            <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                                <MaterialIcons name="help" size={24} color="#16A34A" />
                            </View>
                            <View>
                                <Text style={styles.tileTitle}>Help & Support</Text>
                                <Text style={styles.tileSubtitle}>FAQ, Contact Us</Text>
                            </View>
                        </View>
                        <MaterialIcons name="open-in-new" size={20} color="rgba(93, 64, 55, 0.3)" />
                    </TouchableOpacity>
                </View>

                <ProfileSeasonBadge seasonBadges={user?.seasonBadges ?? []} />

                {/* --- LOGOUT --- */}
                <TouchableOpacity
                    style={styles.logoutBtn}
                    activeOpacity={0.8}
                    onPress={handleLogout}
                >
                    <MaterialIcons name="logout" size={20} color="#FFF" />
                    <Text style={styles.logoutText}>Log Out</Text>
                </TouchableOpacity>

                <Text style={styles.versionText}>App Version {APP_VERSION} (Beta)</Text>

                <View style={{ height: 80 }} />
            </ScrollView>

            <NotificationDiagnosticsModal
                visible={showNotifModal}
                onClose={() => setShowNotifModal(false)}
            />
            <AvatarFramePickerModal
                visible={showFramePicker}
                avatarUrl={user?.avatar}
                username={user?.username}
                onClose={() => setShowFramePicker(false)}
                onFrameChanged={refreshUser}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    scrollContent: { padding: 24, paddingTop: 60, paddingBottom: 40 },
    blob: { position: 'absolute', borderRadius: 999 },
    blobTop: { top: -height * 0.1, left: -width * 0.2, width: width * 0.6, height: width * 0.6, backgroundColor: 'rgba(251, 155, 143, 0.2)' },
    blobBottom: { bottom: height * 0.1, right: -width * 0.1, width: width * 0.5, height: width * 0.5, backgroundColor: 'rgba(254, 215, 170, 0.2)' },
    header: { alignItems: 'center', marginBottom: 30 },
    screenTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 20, letterSpacing: -0.5 },
    avatarContainer: { width: 128, height: 128, position: 'relative', marginBottom: 16 },
    avatarGradient: { width: '100%', height: '100%', borderRadius: 60, overflow: 'hidden', padding: 2 },
    avatarImage: { width: '100%', height: '100%', borderRadius: 60, borderWidth: 4, borderColor: 'rgba(255,255,255,0.2)' },
    uploadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', borderRadius: 60 },
    cameraBtn: {
        position: 'absolute', bottom: 0, right: 0, backgroundColor: '#FFFDF5', width: 40, height: 40, borderRadius: 20,
        alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 5,
    },
    userInfo: { alignItems: 'center', marginBottom: 12 },
    userName: { fontSize: 24, fontWeight: '900', color: COLORS.clayText, marginBottom: 4 },
    userLevel: { fontSize: 14, fontWeight: '500', color: COLORS.clayText, opacity: 0.6 },
    changePhotoBtn: { backgroundColor: 'rgba(255,255,255,0.4)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
    changePhotoText: { fontSize: 12, fontWeight: 'bold', color: 'rgba(93, 64, 55, 0.8)' },
    settingsList: { gap: 16, marginBottom: 30 },
    clayTile: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFDF5',
        padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
        shadowColor: '#D29664', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 5,
    },
    tileLeft: { flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 },
    iconBox: {
        width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2,
    },
    tileTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.clayText },
    tileSubtitle: { fontSize: 12, fontWeight: '500', color: COLORS.clayText, opacity: 0.5, marginTop: 2 },
    unreadCountPill: { backgroundColor: '#EF4444', borderRadius: 10, minWidth: 22, height: 20, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
    unreadCountPillText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' },
    toggleSwitch: {
        width: 44, height: 24, backgroundColor: COLORS.clayAccent2, borderRadius: 12,
        padding: 2, justifyContent: 'center', alignItems: 'flex-end', borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)',
    },
    toggleKnob: { width: 20, height: 20, backgroundColor: '#FFF', borderRadius: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, elevation: 2 },
    logoutBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.clayAccent1,
        paddingVertical: 16, borderRadius: 16, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
        shadowColor: '#C86464', shadowOffset: { width: 6, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
    },
    logoutText: { fontSize: 16, fontWeight: 'bold', color: '#FFF', letterSpacing: 0.5 },
    versionText: { textAlign: 'center', fontSize: FONT_SIZES.caption, fontWeight: 'bold', color: COLORS.clayText, opacity: 0.3, marginLeft: 16 },
});
