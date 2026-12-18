import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { GachaItem, GachaItemRarity } from '@shared';

export const ITEM_WIDTH = 104;
export const ITEM_GAP = 8;
export const ITEM_STRIDE = ITEM_WIDTH + ITEM_GAP;

export const RARITY_THEMES: Record<
    GachaItemRarity,
    { border: string; bg: [string, string]; text: string; label: string }
> = {
    normal: {
        border: '#4CAF50',
        bg: ['#1C2A1E', '#141E16'],
        text: '#81C784',
        label: 'Thường',
    },
    rare: {
        border: '#2196F3',
        bg: ['#14253B', '#0D1929'],
        text: '#64B5F6',
        label: 'Hiếm',
    },
    epic: {
        border: '#9C27B0',
        bg: ['#2A173B', '#1B0E27'],
        text: '#BA68C8',
        label: 'Sử Thi',
    },
    legend: {
        border: '#FFD700',
        bg: ['#3E2E10', '#251A08'],
        text: '#FFE082',
        label: 'Huyền Thoại',
    },
};

function resolveItemImage(item: GachaItem): string | undefined {
    if (item.imageUrl) return item.imageUrl;
    if (item.iconUrl) return item.iconUrl;
    if (typeof item.mysteryBoxId === 'object' && item.mysteryBoxId?.imageUrl) {
        return item.mysteryBoxId.imageUrl;
    }
    if (typeof item.specialItemId === 'object' && item.specialItemId?.imageUrl) {
        return item.specialItemId.imageUrl;
    }
    if (typeof item.rewardId === 'object' && item.rewardId?.imageUrl) {
        return item.rewardId.imageUrl;
    }
    return undefined;
}

export const ReelCard: React.FC<{ item: GachaItem; isKeyLocked?: boolean }> = React.memo(
    ({ item, isKeyLocked = false }) => {
    const rarity = (item.rarity as GachaItemRarity) || 'normal';
    const theme = RARITY_THEMES[rarity] || RARITY_THEMES.normal;
    const itemType = (item.type as string) || '';
    const resolvedImage = resolveItemImage(item);
    const displayAmount = item.value ?? item.rewardAmount ?? item.quantity;

    const renderIcon = () => {
        if (resolvedImage && /^https?:\/\//i.test(resolvedImage)) {
            return <Image source={{ uri: resolvedImage }} style={styles.itemImage} resizeMode="contain" />;
        }
        if (resolvedImage && resolvedImage.trim().length > 0 && !resolvedImage.startsWith('/')) {
            return <Text style={styles.emojiIcon}>{resolvedImage}</Text>;
        }

        switch (itemType) {
            case 'coins':
                return <MaterialIcons name="monetization-on" size={30} color="#FFD700" />;
            case 'exp':
            case 'xp':
                return <MaterialIcons name="star" size={30} color="#FFA726" />;
            case 'ticket':
            case 'tickets':
                return <MaterialCommunityIcons name="ticket-percent" size={30} color="#42A5F5" />;
            case 'mystery_box':
                return <MaterialCommunityIcons name="treasure-chest" size={30} color="#F59E0B" />;
            case 'special_item':
                return (
                    <MaterialCommunityIcons
                        name={item.rewardForm === 'fragment' ? 'puzzle' : 'package-variant-closed'}
                        size={30}
                        color={item.rewardForm === 'fragment' ? '#A78BFA' : '#34D399'}
                    />
                );
            case 'item':
            case 'voucher':
                return <MaterialCommunityIcons name="gift-outline" size={30} color="#AB47BC" />;
            default:
                return <MaterialCommunityIcons name="diamond-stone" size={30} color="#26A69A" />;
        }
    };

    const renderAmountLabel = () => {
        if (itemType === 'mystery_box' || itemType === 'special_item') {
            const qty = item.quantity ?? item.value ?? 1;
            const formTag = itemType === 'special_item' && item.rewardForm === 'fragment' ? 'Mảnh ' : '';
            return (
                <Text style={[styles.itemAmount, { color: theme.text }]}>
                    {formTag}x{qty}
                </Text>
            );
        }
        if (displayAmount) {
            return (
                <Text style={[styles.itemAmount, { color: theme.text }]}>
                    +{displayAmount}
                </Text>
            );
        }
        return null;
    };

    return (
        <View style={[styles.card, { borderColor: theme.border }]}>
            <LinearGradient colors={theme.bg} style={styles.cardGradient}>
                <View style={styles.badgeRow}>
                    <View style={[styles.rarityBadge, { backgroundColor: theme.border }]}>
                        <Text style={styles.rarityText}>{theme.label}</Text>
                    </View>
                    {item.isTierKey && (
                        <View style={[styles.keyTag, isKeyLocked ? styles.keyTagLocked : styles.keyTagOpen]}>
                            <Text style={styles.keyTagText}>{isKeyLocked ? '🔒' : '🔑'}</Text>
                        </View>
                    )}
                    {Boolean(item.rewardFrameId || item.rewardFrame) && (
                        <View style={styles.frameTag}>
                            <Text style={styles.keyTagText}>🖼️</Text>
                        </View>
                    )}
                </View>

                <View style={styles.iconContainer}>{renderIcon()}</View>

                <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                </Text>

                {renderAmountLabel()}
            </LinearGradient>
        </View>
    );
});

const styles = StyleSheet.create({
    card: {
        width: ITEM_WIDTH,
        height: 130,
        marginRight: ITEM_GAP,
        borderRadius: 12,
        borderWidth: 2,
        overflow: 'hidden',
    },
    cardGradient: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 8,
        paddingHorizontal: 6,
    },
    rarityBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        alignSelf: 'center',
    },
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    keyTag: {
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 6,
    },
    keyTagOpen: {
        backgroundColor: 'rgba(245, 158, 11, 0.35)',
    },
    keyTagLocked: {
        backgroundColor: 'rgba(148, 163, 184, 0.25)',
        opacity: 0.65,
    },
    keyTagText: {
        fontSize: 9,
    },
    frameTag: {
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 6,
        backgroundColor: 'rgba(139, 92, 246, 0.35)',
    },
    rarityText: {
        fontSize: 9,
        fontWeight: '800',
        color: '#FFFFFF',
        textTransform: 'uppercase',
    },
    iconContainer: {
        marginVertical: 4,
        alignItems: 'center',
        justifyContent: 'center',
        height: 34,
    },
    itemImage: {
        width: 32,
        height: 32,
        borderRadius: 6,
    },
    emojiIcon: {
        fontSize: 26,
    },
    itemName: {
        fontSize: 11,
        fontWeight: '700',
        color: '#FFFFFF',
        textAlign: 'center',
    },
    itemAmount: {
        fontSize: 11,
        fontWeight: '800',
    },
});

export default ReelCard;
