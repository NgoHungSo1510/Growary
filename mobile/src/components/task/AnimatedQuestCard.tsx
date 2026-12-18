import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { DailyTask, PenaltyConfig } from '../../types';
import { COLORS } from '../../theme';

const GREEN_SUCCESS = '#4ADE80';

export interface AnimatedQuestCardProps {
    task: DailyTask;
    index: number;
    planId: string;
    onShowProofPicker: (index: number) => void;
    currentTime: Date;
    penaltyConfig: PenaltyConfig | null;
    isGlobalLoading: boolean;
}

const getCategoryIcon = (category?: string): keyof typeof MaterialIcons.glyphMap => {
    const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
        health: 'water-drop',
        study: 'auto-stories',
        work: 'calculate',
        personal: 'self-improvement',
        household: 'home',
        other: 'task-alt',
    };
    return icons[category || 'other'] || 'task-alt';
};

const getCategoryColor = (category?: string): string => {
    const colors: Record<string, string> = {
        health: '#3B82F6',
        study: '#EC4899',
        work: '#9333EA',
        personal: '#F59E0B',
        household: '#22C55E',
        other: '#6366F1',
    };
    return colors[category || 'other'] || '#6366F1';
};

export const AnimatedQuestCard: React.FC<AnimatedQuestCardProps> = React.memo(
    ({ task, index, onShowProofPicker, currentTime, penaltyConfig, isGlobalLoading }) => {
        const flashAnim = useRef(new Animated.Value(0)).current;
        const [justCompleted, setJustCompleted] = useState(false);

        useEffect(() => {
            if (justCompleted) {
                Animated.sequence([
                    Animated.timing(flashAnim, { toValue: 1, duration: 300, useNativeDriver: false }),
                    Animated.timing(flashAnim, { toValue: 0, duration: 500, useNativeDriver: false }),
                ]).start(() => setJustCompleted(false));
            }
        }, [justCompleted, flashAnim]);

        if (task.isCompleted) return null;

        const borderColor = flashAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['rgba(255,255,255,0.3)', GREEN_SUCCESS],
        });

        const iconName = getCategoryIcon(task.category);
        const iconColor = getCategoryColor(task.category);
        const isPending = task.adminApprovalStatus === 'pending';

        let displayCoin = task.coinReward ?? 5;
        let displayXp = task.pointsReward;
        let latePercentage = 0;

        if (task.scheduledTime && currentTime && penaltyConfig && !isPending) {
            const [h, m] = task.scheduledTime.split(':').map(Number);
            if (!Number.isNaN(h) && !Number.isNaN(m)) {
                const scheduledDate = new Date(currentTime);
                scheduledDate.setHours(h, m, 0, 0);
                if (task.durationMinutes && task.durationMinutes > 0) {
                    scheduledDate.setMinutes(scheduledDate.getMinutes() + task.durationMinutes);
                }

                const diffMinutes = Math.floor((currentTime.getTime() - scheduledDate.getTime()) / 60000);
                if (diffMinutes >= 15 && penaltyConfig.lateThresholds?.length) {
                    let applicable: { thresholdMinutes: number; deductionPercentage: number } | null = null;
                    for (const t of penaltyConfig.lateThresholds) {
                        if (diffMinutes >= t.thresholdMinutes) {
                            if (!applicable || t.thresholdMinutes > applicable.thresholdMinutes) {
                                applicable = t;
                            }
                        }
                    }
                    if (applicable && applicable.deductionPercentage > 0) {
                        latePercentage = applicable.deductionPercentage;
                        displayCoin = Math.max(0, Math.floor((task.coinReward ?? 5) * (1 - latePercentage / 100)));
                        displayXp = Math.max(0, Math.floor(task.pointsReward * (1 - latePercentage / 100)));
                    }
                }
            }
        }

        return (
            <Animated.View style={[styles.clayCard, { borderColor, borderWidth: 2 }]}>
                <View style={styles.cardHeader}>
                    <View style={styles.cardLeft}>
                        <View style={styles.iconBox}>
                            <MaterialIcons name={iconName} size={24} color={iconColor} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.cardTitle}>{task.title}</Text>
                            <Text style={styles.cardSubtitle}>
                                {task.scheduledTime ? `🕐 ${task.scheduledTime}` : task.category || 'Quest'}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.rewardRow}>
                        <View style={styles.rewardBadge}>
                            {latePercentage > 0 ? (
                                <View style={styles.inlineRow}>
                                    <Text style={[styles.rewardText, styles.strikethrough]}>
                                        {task.coinReward ?? 5} G
                                    </Text>
                                    <Text style={[styles.rewardText, { color: '#B45309' }]}>+{displayCoin} G</Text>
                                </View>
                            ) : (
                                <Text style={styles.rewardText}>+{displayCoin} G</Text>
                            )}
                        </View>
                        {latePercentage > 0 && (
                            <View style={styles.lateBadge}>
                                <Text style={styles.lateBadgeText}>-{latePercentage}% Trễ</Text>
                            </View>
                        )}
                    </View>
                </View>

                {isPending && (
                    <View style={styles.pendingBanner}>
                        <MaterialIcons name="hourglass-empty" size={14} color="#B45309" />
                        <Text style={styles.pendingText}>Chờ admin duyệt</Text>
                    </View>
                )}

                {task.penaltyStatus && task.penaltyStatus !== 'none' && (
                    <View style={[styles.pendingBanner, styles.penaltyBanner]}>
                        <MaterialIcons name="warning" size={14} color="#EF4444" />
                        <Text style={[styles.pendingText, { color: '#EF4444' }]}>
                            {task.penaltyStatus === 'late' ? 'Nộp trễ hạn' : 'Đã bỏ lỡ'} (-{task.penaltyAmount || 0} 🪙)
                        </Text>
                    </View>
                )}

                <View style={styles.cardFooter}>
                    <View style={styles.xpBadge}>
                        {latePercentage > 0 ? (
                            <View style={styles.inlineRow}>
                                <Text style={[styles.xpBadgeText, styles.strikethrough]}>
                                    ⚡ {task.pointsReward} XP
                                </Text>
                                <Text style={[styles.xpBadgeText, { color: '#B45309' }]}>⚡ {displayXp} XP</Text>
                            </View>
                        ) : (
                            <Text style={styles.xpBadgeText}>⚡ {displayXp} XP</Text>
                        )}
                    </View>

                    {!isPending && (
                        <TouchableOpacity
                            style={[styles.actionBtn, isGlobalLoading && { opacity: 0.5 }]}
                            onPress={() => onShowProofPicker(index)}
                            disabled={isGlobalLoading}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.actionBtnText}>📸 Hoàn thành</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </Animated.View>
        );
    }
);

AnimatedQuestCard.displayName = 'AnimatedQuestCard';

const styles = StyleSheet.create({
    clayCard: {
        backgroundColor: COLORS.clayCard,
        borderRadius: 24,
        padding: 20,
        marginBottom: 20,
        marginHorizontal: 20,
        shadowColor: '#A68A64',
        shadowOffset: { width: 6, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    cardLeft: {
        flexDirection: 'row',
        gap: 16,
        flex: 1,
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.3)',
        borderWidth: 1,
        borderColor: COLORS.whiteOp,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#FFF',
        textShadowColor: 'rgba(0,0,0,0.1)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
    },
    cardSubtitle: {
        fontSize: 12,
        fontWeight: '500',
        color: 'rgba(93, 64, 55, 0.7)',
        marginTop: 4,
    },
    rewardRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    inlineRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    rewardBadge: {
        backgroundColor: '#FEF08A',
        borderColor: '#FEF08A',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    rewardText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#6A7306',
    },
    lateBadge: {
        backgroundColor: '#FEF2F2',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        marginLeft: 8,
        borderWidth: 1,
        borderColor: '#FCA5A5',
    },
    lateBadgeText: {
        fontSize: 10,
        color: '#EF4444',
        fontWeight: 'bold',
    },
    pendingBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#FFFBEB',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        marginBottom: 12,
    },
    penaltyBanner: {
        backgroundColor: '#FEF2F2',
    },
    pendingText: {
        fontSize: 12,
        color: '#B45309',
        fontWeight: '600',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    xpBadge: {
        backgroundColor: 'rgba(255,255,255,0.9)',
        borderColor: '#22C55E',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    xpBadgeText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#22C55E',
    },
    strikethrough: {
        textDecorationLine: 'line-through',
        opacity: 0.5,
    },
    actionBtn: {
        backgroundColor: 'rgba(255,255,255,0.9)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
    },
    actionBtnText: {
        color: COLORS.clayAccent2,
        fontSize: 12,
        fontWeight: 'bold',
    },
});
