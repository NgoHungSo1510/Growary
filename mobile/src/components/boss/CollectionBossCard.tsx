import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, SPACING } from '../../theme';
import type { CollectionCharacterItem } from '@shared';

type MaterialIconName = React.ComponentProps<typeof MaterialIcons>['name'];

export interface CollectionBossCardProps {
    boss: CollectionCharacterItem;
    themeColor: string;
    onPress: (boss: CollectionCharacterItem) => void;
}

function resolveFallbackIcon(icon?: string): MaterialIconName {
    if (icon && !icon.startsWith('#') && Object.prototype.hasOwnProperty.call(MaterialIcons.glyphMap, icon)) {
        return icon as MaterialIconName; // Verified key in MaterialIcons.glyphMap
    }
    return 'pets';
}

/**
 * Character card styled consistently with BossEventScreen and BossWeekCollectionSection.
 */
export const CollectionBossCard: React.FC<CollectionBossCardProps> = React.memo(
    ({ boss, themeColor, onPress }) => {
        const isUnlocked = boss.isUnlocked;

        return (
            <TouchableOpacity
                style={[
                    styles.card,
                    { borderColor: isUnlocked ? themeColor : 'rgba(93, 64, 55, 0.18)' },
                ]}
                activeOpacity={0.78}
                disabled={!isUnlocked}
                onPress={() => onPress(boss)}
            >
                <View style={styles.avatarWrap}>
                    {boss.avatarImageUrl ? (
                        <Image
                            source={{ uri: boss.avatarImageUrl }}
                            style={styles.avatarImg}
                            blurRadius={isUnlocked ? 0 : 15}
                        />
                    ) : (
                        <View
                            style={[
                                styles.avatarPlaceholder,
                                { backgroundColor: boss.colorBg || '#334155' },
                            ]}
                        >
                            <MaterialIcons
                                name={resolveFallbackIcon(boss.colorIcon)}
                                size={30}
                                color="#FFF"
                            />
                        </View>
                    )}

                    {!isUnlocked && (
                        <View style={styles.lockedOverlay}>
                            <MaterialIcons name="lock" size={24} color="#FFF" />
                        </View>
                    )}

                    <View style={styles.badgeColumn}>
                        {boss.isLimited && (
                            <View style={[styles.badge, styles.limitedBadge]}>
                                <Text style={styles.badgeText}>LIMITED</Text>
                            </View>
                        )}
                        {boss.loreTitle && (
                            <View style={[styles.badge, styles.storyBadge]}>
                                <Text style={styles.badgeText}>STORY</Text>
                            </View>
                        )}
                    </View>
                </View>

                <Text
                    style={[styles.charName, !isUnlocked && styles.charNameLocked]}
                    numberOfLines={1}
                >
                    {isUnlocked ? boss.title : 'Bí ẩn'}
                </Text>

                <View style={[styles.statusPill, isUnlocked ? styles.unlockedPill : styles.lockedPill]}>
                    <Text style={[styles.statusText, isUnlocked ? styles.unlockedText : styles.lockedText]}>
                        {isUnlocked ? 'Đã mở' : 'Chưa mở'}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    }
);

const styles = StyleSheet.create({
    card: {
        width: 116,
        backgroundColor: COLORS.warmBg,
        borderRadius: 16,
        padding: SPACING.sm,
        alignItems: 'center',
        borderWidth: 1.5,
    },
    avatarWrap: {
        width: 96,
        height: 96,
        borderRadius: 12,
        overflow: 'hidden',
        marginBottom: SPACING.sm,
        position: 'relative',
        backgroundColor: '#1e293b',
    },
    avatarImg: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    avatarPlaceholder: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    lockedOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.58)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeColumn: {
        position: 'absolute',
        top: 5,
        left: 5,
        gap: 3,
    },
    badge: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 5,
        alignSelf: 'flex-start',
    },
    limitedBadge: {
        backgroundColor: '#ef4444',
    },
    storyBadge: {
        backgroundColor: '#8b5cf6',
    },
    badgeText: {
        fontSize: 8,
        fontWeight: 'bold',
        color: '#FFF',
        letterSpacing: 0.3,
    },
    charName: {
        fontSize: 12,
        fontWeight: 'bold',
        color: COLORS.clayText,
        textAlign: 'center',
        marginBottom: 4,
    },
    charNameLocked: {
        color: 'rgba(93, 64, 55, 0.55)',
    },
    statusPill: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
    },
    unlockedPill: {
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
    },
    lockedPill: {
        backgroundColor: 'rgba(93, 64, 55, 0.08)',
    },
    statusText: {
        fontSize: 10,
        fontWeight: '700',
    },
    unlockedText: {
        color: '#10B981',
    },
    lockedText: {
        color: 'rgba(93, 64, 55, 0.65)',
    },
});
