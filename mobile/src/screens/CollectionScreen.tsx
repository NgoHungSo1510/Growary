import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import ClayHeader from '../components/ClayHeader';
import { useAuth } from '../context/AuthContext';
import { COLORS, SHADOWS, SPACING } from '../theme';

/**
 * Concept 4 Photo Collection placeholder screen while the feature is temporarily locked for revamp.
 * Makes zero network calls to `/collections/*`.
 */
export default function CollectionScreen(): React.JSX.Element {
    const navigation = useNavigation();
    const { user } = useAuth();

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.warmBg} />
            <ClayHeader user={user} />

            <View style={styles.subHeader}>
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => navigation.goBack()}
                    style={styles.backBtn}
                    accessibilityLabel="Quay lại"
                >
                    <MaterialIcons name="arrow-back-ios" size={18} color={COLORS.clayText} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Coming Soon</Text>
                <View style={styles.headerSpacer} />
            </View>

            <View style={styles.content}>
                <View style={styles.card}>
                    <LinearGradient
                        colors={[COLORS.clayAccent1, COLORS.clayAccent2]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.badgeCircle}
                    >
                        <MaterialIcons name="lock" size={38} color="#FFFFFF" />
                        <View style={styles.sparkleBadge}>
                            <MaterialIcons name="auto-awesome" size={16} color="#F59E0B" />
                        </View>
                    </LinearGradient>

                    <View style={styles.pill}>
                        <MaterialIcons name="construction" size={14} color={COLORS.clayText} />
                        <Text style={styles.pillText}>ĐANG NÂNG CẤP</Text>
                    </View>

                    <Text style={styles.cardTitle}>Bộ Sưu Tập — Coming Soon</Text>
                    <Text style={styles.cardDesc}>
                        Tính năng Bộ Sưu Tập ảnh đang tạm khóa để cải cách toàn diện, hứa hẹn mang đến trải nghiệm thu thập và nhận thưởng mới hấp dẫn hơn trong bản cập nhật sắp tới!
                    </Text>

                    <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.goBack()} style={styles.ctaWrapper}>
                        <LinearGradient
                            colors={[COLORS.clayAccent2, '#EC4899']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.ctaButton}
                        >
                            <MaterialIcons name="arrow-back" size={18} color="#FFFFFF" />
                            <Text style={styles.ctaText}>Quay lại</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    subHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: SPACING.xl, paddingBottom: SPACING.sm,
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.clayCard,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.55)', ...SHADOWS.clayLight,
    },
    headerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.clayText, letterSpacing: 0.3 },
    headerSpacer: { width: 40 },
    content: { flex: 1, justifyContent: 'center', paddingHorizontal: SPACING.xxl, paddingBottom: 48 },
    card: {
        backgroundColor: COLORS.clayCard, borderRadius: 28, padding: SPACING.xxl, alignItems: 'center',
        borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.65)', ...SHADOWS.clay,
    },
    badgeCircle: {
        width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center',
        marginBottom: SPACING.lg, borderWidth: 3, borderColor: 'rgba(255, 255, 255, 0.85)', ...SHADOWS.pink,
    },
    sparkleBadge: {
        position: 'absolute', top: -2, right: -2, width: 28, height: 28, borderRadius: 14,
        backgroundColor: COLORS.tileBg, alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: COLORS.clayAccent2,
    },
    pill: {
        flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.warmBg,
        paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, marginBottom: SPACING.md,
    },
    pillText: { fontSize: 11, fontWeight: '800', color: COLORS.clayText, letterSpacing: 0.6 },
    cardTitle: { fontSize: 20, fontWeight: '900', color: COLORS.clayText, textAlign: 'center', marginBottom: SPACING.sm },
    cardDesc: {
        fontSize: 14, color: 'rgba(93, 64, 55, 0.82)', textAlign: 'center',
        lineHeight: 21, marginBottom: SPACING.xxl,
    },
    ctaWrapper: { width: '100%', borderRadius: 16, overflow: 'hidden', ...SHADOWS.pink },
    ctaButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, paddingVertical: 14 },
    ctaText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});
