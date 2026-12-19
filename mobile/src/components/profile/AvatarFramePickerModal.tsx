import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator, FlatList, Image, Modal, SafeAreaView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { AvatarFrameDTO } from '@shared';
import { apiService } from '../../services/api';
import { COLORS, FONT_SIZES, SHADOWS, SPACING } from '../../theme';
import { showApiError } from '../../utils/errorHandler';
import {
    getFramePoolLabel, getFrameRarityMeta, registerAvatarFrameCatalog, resolveAvatarFrameMeta,
} from '../../utils/avatarFrameMeta';
import { AvatarFrameRing } from '../common/AvatarFrameRing';

interface AvatarFramePickerModalProps {
    visible: boolean;
    avatarUrl?: string;
    username?: string;
    onClose: () => void;
    onFrameChanged: () => Promise<unknown>;
}

type FilterKey = 'owned' | 'all' | 'chest' | 'gacha' | 'event' | 'vip';

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
    { key: 'owned', label: 'Đã sở hữu' },
    { key: 'all', label: 'Tất cả' },
    { key: 'chest', label: 'Rương' },
    { key: 'gacha', label: 'Vòng Quay' },
    { key: 'event', label: 'Sự Kiện' },
    { key: 'vip', label: '👑 Hạng Thương Gia' },
];
const DEFAULT_AVATAR = 'https://cdn3d.iconscout.com/3d/premium/thumb/cute-robot-waving-hand-6332707-5209353.png';

export const AvatarFramePickerModal: React.FC<AvatarFramePickerModalProps> = ({
    visible, avatarUrl, username, onClose, onFrameChanged,
}) => {
    const [frames, setFrames] = useState<AvatarFrameDTO[]>([]);
    const [equippedFrameId, setEquippedFrameId] = useState<string | null>(null);
    const [filter, setFilter] = useState<FilterKey>('owned');
    const [loading, setLoading] = useState(false);
    const [savingFrameId, setSavingFrameId] = useState<string | null>(null);

    const loadFrames = useCallback(async () => {
        setLoading(true);
        try {
            const res = await apiService.getAvatarFrames();
            registerAvatarFrameCatalog(res.frames);
            setFrames(res.frames);
            setEquippedFrameId(res.equippedFrameId);
        } catch (err) {
            showApiError(err, 'Không thể tải danh sách khung avatar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { if (visible) void loadFrames(); }, [visible, loadFrames]);

    const filteredFrames = useMemo(
        () => frames.filter((f) => (filter === 'owned' ? Boolean(f.isOwned) : filter === 'all' ? true : f.sourcePool === filter)),
        [frames, filter]
    );
    const activeMeta = useMemo(() => resolveAvatarFrameMeta(equippedFrameId), [equippedFrameId]);
    const ownedCount = useMemo(() => frames.filter((f) => f.isOwned).length, [frames]);

    const handleEquip = async (targetId: string | null) => {
        if (savingFrameId !== null) return;
        setSavingFrameId(targetId ?? '__unequip__');
        try {
            const res = await apiService.equipAvatarFrame(targetId);
            setEquippedFrameId(res.avatarFrame);
            await onFrameChanged();
        } catch (err) {
            showApiError(err, 'Không thể cập nhật khung avatar');
        } finally {
            setSavingFrameId(null);
        }
    };

    const avatarUri = avatarUrl || DEFAULT_AVATAR;

    const renderFrameItem = ({ item }: { item: AvatarFrameDTO }) => {
        const isOwned = Boolean(item.isOwned);
        const isEquipped = equippedFrameId === item.frameId;
        const rarityMeta = getFrameRarityMeta(item.rarity);
        const isBusy = savingFrameId === item.frameId;
        return (
            <View style={[styles.frameCard, isEquipped && styles.frameCardEquipped, !isOwned && styles.frameCardLocked]}>
                <AvatarFrameRing frame={item} size={62} ringWidth={4.5}>
                    <Image source={{ uri: avatarUri }} style={styles.previewThumb} />
                </AvatarFrameRing>
                <View style={styles.cardBody}>
                    <View style={styles.cardTopRow}>
                        <Text style={styles.frameName} numberOfLines={1}>{item.name}</Text>
                        <View style={[styles.rarityPill, { backgroundColor: rarityMeta.bgColor }]}>
                            <Text style={[styles.rarityText, { color: rarityMeta.color }]}>{rarityMeta.label}</Text>
                        </View>
                    </View>
                    <Text style={styles.frameDesc} numberOfLines={2}>
                        {getFramePoolLabel(item.sourcePool)}
                        {item.exclusiveBoxName ? ` • ${item.exclusiveBoxName}` : item.description ? ` • ${item.description}` : ''}
                    </Text>
                </View>
                <View style={styles.actionCol}>
                    {isEquipped ? (
                        <TouchableOpacity style={styles.unequipBtn} disabled={savingFrameId !== null} onPress={() => void handleEquip(null)}>
                            <Text style={styles.unequipBtnText}>{savingFrameId === '__unequip__' ? '...' : 'Đang đeo • Gỡ'}</Text>
                        </TouchableOpacity>
                    ) : isOwned ? (
                        <TouchableOpacity style={styles.equipBtn} disabled={savingFrameId !== null} onPress={() => void handleEquip(item.frameId)}>
                            <Text style={styles.equipBtnText}>{isBusy ? '...' : 'Trang bị'}</Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.lockedPill}>
                            <MaterialIcons name="lock" size={12} color="#64748B" />
                            <Text style={styles.lockedText}>Chưa mở</Text>
                        </View>
                    )}
                </View>
            </View>
        );
    };

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <Text style={styles.title}>🖼️ Kho Khung Avatar</Text>
                    <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                        <MaterialIcons name="close" size={24} color={COLORS.clayText} />
                    </TouchableOpacity>
                </View>
                <View style={styles.heroCard}>
                    <AvatarFrameRing frameId={equippedFrameId} size={82} ringWidth={5.5}>
                        <Image source={{ uri: avatarUri }} style={styles.heroAvatar} />
                    </AvatarFrameRing>
                    <View style={styles.heroInfo}>
                        <Text style={styles.heroName}>{username || 'Adventurer'}</Text>
                        <Text style={styles.heroSub}>{activeMeta ? `Đang đeo: ${activeMeta.name}` : 'Chưa trang bị khung (Mặc định)'}</Text>
                        <Text style={styles.heroCount}>Đã sở hữu: {ownedCount} / {frames.length} khung</Text>
                    </View>
                    {equippedFrameId && (
                        <TouchableOpacity style={styles.clearBtn} disabled={savingFrameId !== null} onPress={() => void handleEquip(null)}>
                            <Text style={styles.clearBtnText}>Gỡ khung</Text>
                        </TouchableOpacity>
                    )}
                </View>
                <View style={styles.chipRow}>
                    {FILTER_CHIPS.map((c) => {
                        const active = filter === c.key;
                        return (
                            <TouchableOpacity key={c.key} style={[styles.chip, active && styles.chipActive]} onPress={() => setFilter(c.key)}>
                                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
                {loading ? (
                    <View style={styles.centerBox}><ActivityIndicator size="large" color={COLORS.clayAccent2} /></View>
                ) : (
                    <FlatList
                        data={filteredFrames}
                        keyExtractor={(item) => item.frameId}
                        renderItem={renderFrameItem}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Text style={styles.emptyText}>
                                    {filter === 'owned' ? 'Bạn chưa mở khóa khung nào. Hãy mở Rương, quay Gacha hoặc đua Top Tuần!' : 'Không có khung avatar nào trong mục này.'}
                                </Text>
                            </View>
                        }
                    />
                )}
            </SafeAreaView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: COLORS.warmBg },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
    title: { fontSize: FONT_SIZES.title, fontWeight: '900', color: COLORS.clayText },
    closeBtn: { padding: SPACING.xs, backgroundColor: COLORS.tileBg, borderRadius: 12, ...SHADOWS.clayLight },
    heroCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginHorizontal: SPACING.xl, padding: SPACING.md, borderRadius: 20, backgroundColor: COLORS.tileBg, ...SHADOWS.clayLight },
    heroAvatar: { width: '100%', height: '100%' },
    heroInfo: { flex: 1 },
    heroName: { fontSize: FONT_SIZES.subtitle, fontWeight: '900', color: COLORS.clayText },
    heroSub: { fontSize: FONT_SIZES.caption, fontWeight: '700', color: COLORS.pinkDark, marginTop: 2 },
    heroCount: { fontSize: FONT_SIZES.caption, color: COLORS.clayText, opacity: 0.65, marginTop: 2 },
    clearBtn: { backgroundColor: COLORS.clayInset, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
    clearBtnText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: COLORS.clayText },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, paddingHorizontal: SPACING.xl, marginTop: SPACING.md, marginBottom: SPACING.sm },
    chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: COLORS.clayInset },
    chipActive: { backgroundColor: COLORS.clayAccent2 },
    chipText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: COLORS.clayText },
    chipTextActive: { color: '#FFFFFF' },
    listContent: { padding: SPACING.xl, gap: SPACING.md, paddingBottom: 36 },
    frameCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.tileBg, padding: SPACING.md, borderRadius: 18, borderWidth: 1.5, borderColor: 'transparent', ...SHADOWS.clayLight },
    frameCardEquipped: { borderColor: COLORS.pinkDark, backgroundColor: '#FFF5F8' },
    frameCardLocked: { opacity: 0.78 },
    previewThumb: { width: '100%', height: '100%' },
    cardBody: { flex: 1 },
    cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    frameName: { fontSize: FONT_SIZES.body, fontWeight: '800', color: COLORS.clayText, flexShrink: 1 },
    rarityPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
    rarityText: { fontSize: 10, fontWeight: '800' },
    frameDesc: { fontSize: FONT_SIZES.caption, color: COLORS.clayText, opacity: 0.65, marginTop: 3 },
    actionCol: { alignItems: 'flex-end' },
    equipBtn: { backgroundColor: COLORS.clayAccent2, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
    equipBtnText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: '#FFFFFF' },
    unequipBtn: { backgroundColor: '#FCE7F3', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: COLORS.pinkDark },
    unequipBtnText: { fontSize: FONT_SIZES.caption, fontWeight: '800', color: COLORS.pinkDark },
    lockedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E2E8F0', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10 },
    lockedText: { fontSize: FONT_SIZES.caption, fontWeight: '700', color: '#475569' },
    centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    emptyText: { fontSize: FONT_SIZES.body, color: COLORS.clayText, opacity: 0.7, textAlign: 'center', lineHeight: 20 },
});
