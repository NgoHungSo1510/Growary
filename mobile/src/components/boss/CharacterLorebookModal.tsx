import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Image, ScrollView, Dimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, SHADOWS, SPACING } from '../../theme';
import type { CollectionCharacterItem } from '@shared';

const { width, height } = Dimensions.get('window');
type MaterialIconName = React.ComponentProps<typeof MaterialIcons>['name'];

function resolveFallbackIcon(icon?: string): MaterialIconName {
    if (icon && !icon.startsWith('#') && Object.prototype.hasOwnProperty.call(MaterialIcons.glyphMap, icon)) {
        return icon as MaterialIconName; // Verified key in MaterialIcons.glyphMap
    }
    return 'pets';
}

export interface CharacterLorebookModalProps {
    visible: boolean;
    character: (CollectionCharacterItem & { collectionTitle?: string; themeColor?: string }) | null;
    onClose: () => void;
}

export const CharacterLorebookModal: React.FC<CharacterLorebookModalProps> = React.memo(
    ({ visible, character, onClose }) => {
        if (!visible || !character) return null;

        const themeColor = character.themeColor || '#8B5CF6';

        return (
            <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
                <View style={styles.overlay}>
                    <View style={styles.card}>
                        <LinearGradient colors={['#1e293b', '#0f172a']} style={styles.heroHeader}>
                            <View style={styles.artworkFrame}>
                                {character.avatarImageUrl ? (
                                    <Image source={{ uri: character.avatarImageUrl }} style={styles.artworkImg} />
                                ) : (
                                    <View style={[styles.fallbackArt, { backgroundColor: character.colorBg || '#334155' }]}>
                                        <MaterialIcons name={resolveFallbackIcon(character.colorIcon)} size={84} color="#FFF" />
                                    </View>
                                )}
                                <View style={styles.heroGlow} />
                            </View>

                            <View style={styles.topOverlayBar}>
                                <View style={styles.badgesRow}>
                                    <View style={[styles.pillBadge, character.isLimited ? styles.limitedBadge : styles.storyBadge]}>
                                        <Text style={styles.pillBadgeText}>{character.isLimited ? 'LIMITED' : 'STORY'}</Text>
                                    </View>
                                    {character.collectionTitle && (
                                        <View style={styles.collectionPill}>
                                            <MaterialIcons name="collections-bookmark" size={12} color="#fbbf24" />
                                            <Text style={styles.collectionPillText} numberOfLines={1}>
                                                {character.collectionTitle}
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.75}>
                                    <MaterialIcons name="close" size={20} color="#FFF" />
                                </TouchableOpacity>
                            </View>

                            <View style={styles.heroTitleBand}>
                                <Text style={styles.charTitle}>{character.title}</Text>
                                <Text style={styles.loreTitle}>~ {character.loreTitle || 'Huyền Thoại Bí Ẩn'} ~</Text>
                            </View>
                        </LinearGradient>

                        <View style={styles.bodyWrapper}>
                            <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
                                {(character.secretDescription || character.description) && (
                                    <View style={styles.quoteBox}>
                                        <MaterialIcons name="format-quote" size={22} color={themeColor} style={styles.quoteIcon} />
                                        <Text style={styles.quoteText}>
                                            "{character.secretDescription || character.description}"
                                        </Text>
                                    </View>
                                )}

                                <View style={styles.storySection}>
                                    <View style={styles.storyHeader}>
                                        <MaterialIcons name="auto-stories" size={18} color={COLORS.clayText} />
                                        <Text style={styles.storyHeading}>Tiểu Sử & Biên Niên Sử</Text>
                                    </View>
                                    <Text style={styles.storyContent}>
                                        {character.loreContent ||
                                            character.description ||
                                            'Câu chuyện về nhân vật này đang được ghi chép vào biên niên sử Growary...'}
                                    </Text>
                                </View>

                                {character.weekActivatedAt && (
                                    <View style={styles.dateRow}>
                                        <MaterialIcons name="event" size={14} color="rgba(93, 64, 55, 0.6)" />
                                        <Text style={styles.dateText}>
                                            Sự kiện ra mắt: {new Date(character.weekActivatedAt).toLocaleDateString('vi-VN')}
                                        </Text>
                                    </View>
                                )}
                            </ScrollView>

                            <TouchableOpacity style={[styles.confirmBtn, { backgroundColor: themeColor }]} onPress={onClose} activeOpacity={0.85}>
                                <Text style={styles.confirmBtnText}>Khép Lại Sổ</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        );
    }
);

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.82)', justifyContent: 'center', alignItems: 'center', padding: SPACING.xl },
    card: {
        width: Math.min(width * 0.92, 380),
        maxHeight: height * 0.86,
        backgroundColor: COLORS.warmBg,
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.18)',
        ...SHADOWS.clay,
    },
    heroHeader: { position: 'relative' },
    artworkFrame: { width: '100%', height: 200, backgroundColor: '#0f172a', position: 'relative', overflow: 'hidden' },
    artworkImg: { width: '100%', height: '100%', resizeMode: 'cover', zIndex: 2 },
    fallbackArt: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
    heroGlow: { position: 'absolute', bottom: -24, left: 0, right: 0, height: 70, backgroundColor: 'rgba(255, 255, 255, 0.16)', zIndex: 1 },
    topOverlayBar: {
        position: 'absolute',
        top: 12,
        left: 14,
        right: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 10,
    },
    badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 },
    pillBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    limitedBadge: { backgroundColor: '#ef4444' },
    storyBadge: { backgroundColor: '#8b5cf6' },
    pillBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#FFF', letterSpacing: 0.4 },
    collectionPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(251, 191, 36, 0.5)',
        maxWidth: 170,
    },
    collectionPillText: { fontSize: 11, fontWeight: 'bold', color: '#fbbf24' },
    closeBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.25)',
    },
    heroTitleBand: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.1)',
        alignItems: 'center',
    },
    charTitle: { fontSize: 22, fontWeight: '900', color: '#f8fafc', textAlign: 'center' },
    loreTitle: { fontSize: 13, fontWeight: 'bold', color: '#cbd5e1', fontStyle: 'italic', marginTop: 4, textAlign: 'center' },
    bodyWrapper: { padding: SPACING.lg },
    scrollArea: { maxHeight: height * 0.34 },
    scrollBody: { paddingBottom: SPACING.sm },
    quoteBox: {
        width: '100%',
        backgroundColor: COLORS.clayCard,
        borderRadius: 14,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderLeftWidth: 3.5,
        borderLeftColor: COLORS.clayAccent2,
        ...SHADOWS.clayLight,
    },
    quoteIcon: { marginBottom: -4, opacity: 0.85 },
    quoteText: { fontSize: 12.5, fontStyle: 'italic', color: 'rgba(93, 64, 55, 0.85)', lineHeight: 18 },
    storySection: { width: '100%', backgroundColor: COLORS.clayCard, borderRadius: 16, padding: 14, marginBottom: SPACING.md, ...SHADOWS.clayLight },
    storyHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: SPACING.sm },
    storyHeading: { fontSize: 13, fontWeight: 'bold', color: COLORS.clayText },
    storyContent: { fontSize: 12.5, color: 'rgba(93, 64, 55, 0.85)', lineHeight: 19 },
    dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: SPACING.xs },
    dateText: { fontSize: 11, color: 'rgba(93, 64, 55, 0.6)', fontWeight: '500' },
    confirmBtn: { width: '100%', paddingVertical: 13, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.sm, ...SHADOWS.clayLight },
    confirmBtnText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
});
