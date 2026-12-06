import React, { useState, useCallback, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl,
    TextInput,
    Modal,
    TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useOfflineSync } from '../hooks';
import { DailyPlan, GrantedRewards, Journal, NotificationConfig, AccountNotificationItem } from '../types';
import ClayHeader from '../components/ClayHeader';
import { QuestListContent } from '../components/QuestListContent';
import AdventureLog from '../components/AdventureLog';
import RewardCelebrationModal from '../components/RewardCelebrationModal';
import PenaltyModal from '../components/PenaltyModal';
import { FloatingEventStack } from '../components/event/FloatingEventStack';
import { StreakGraceBanner } from '../components/StreakGraceBanner';
import { TaskSummaryWidget } from '../components/TaskSummaryWidget';
import {
    ensureNotificationChannelAndPermissions,
    scheduleAllQuestReminders,
    cacheNotificationConfigs,
    announceUnreadServerNotifications,
} from '../services/notifications';
import {
    getCachedSnapshot,
    setCachedSnapshot,
    SNAPSHOT_KEYS,
    setGlobalSyncState,
} from '../services/offlineSnapshotStore';
import { syncWidgetSnapshot } from '../utils/widgetSnapshot';
import { COLORS } from '../theme';

function normalizePlan(raw: DailyPlan): DailyPlan {
    return {
        ...raw,
        tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
        backlogFromPreviousDay: Array.isArray(raw.backlogFromPreviousDay)
            ? raw.backlogFromPreviousDay
            : [],
    };
}

export default function HomeScreen() {
    const { user, refreshUser } = useAuth();
    const insets = useSafeAreaInsets();
    const [plan, setPlan] = useState<DailyPlan | null>(null);
    const [, setTodayJournal] = useState<Journal | null>(null);
    const [manualContent, setManualContent] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [showEditor, setShowEditor] = useState(false);
    const [editorText, setEditorText] = useState('');
    const [grantedRewards, setGrantedRewards] = useState<GrantedRewards | null>(null);
    const [showPenaltyModal, setShowPenaltyModal] = useState(false);

    const { pendingCount, flushNow, queueAction, refreshQueueCount } = useOfflineSync(
        (latestPlan) => {
            const safePlan = normalizePlan(latestPlan);
            setPlan(safePlan);
            void setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, safePlan);
            void refreshUser();
        }
    );

    // Instant Cache-First load (<50ms) with self-healing normalization for legacy/corrupt snapshots
    useEffect(() => {
        let isMounted = true;
        const loadInstantCache = async () => {
            const cachedPlan = await getCachedSnapshot<DailyPlan>(SNAPSHOT_KEYS.TODAY_PLAN);
            if (cachedPlan && isMounted) {
                const safePlan = normalizePlan(cachedPlan);
                setPlan(safePlan);
                setIsLoading(false);
                if (!Array.isArray(cachedPlan.backlogFromPreviousDay)) {
                    void setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, safePlan);
                }
                if (safePlan.tasks.length > 0) {
                    void scheduleAllQuestReminders(safePlan.tasks);
                }
            }
        };
        void loadInstantCache();
        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        if (plan) {
            void syncWidgetSnapshot(plan, user, pendingCount);
        }
    }, [plan, user, pendingCount]);

    const fetchData = async (isManualRefresh = false) => {
        try {
            if (isManualRefresh) {
                setIsRefreshing(true);
            }
            setGlobalSyncState({ isSyncing: true });

            await flushNow().catch(() => undefined);

            const today = new Date().toISOString().split('T')[0];
            const [planRes, journalRes] = await Promise.all([
                apiService.getTodayPlan().catch(async () => {
                    const cached = await getCachedSnapshot<DailyPlan>(SNAPSHOT_KEYS.TODAY_PLAN);
                    return { plan: cached };
                }),
                apiService.getJournalByDate(today).catch(() => ({ journal: null })),
            ]);

            if (planRes?.plan) {
                const safePlan = normalizePlan(planRes.plan);
                setPlan(safePlan);
                await setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, safePlan);

                const [cfgRes, notifRes] = await Promise.all([
                    apiService
                        .get<{ configs?: NotificationConfig[] }>('/notifications/configs')
                        .catch(() => ({ configs: undefined })),
                    apiService
                        .get<{ notifications?: AccountNotificationItem[] }>('/notifications', {
                            page: 1,
                            limit: 5,
                        })
                        .catch(() => ({ notifications: [] })),
                ]);

                if (cfgRes?.configs) {
                    await cacheNotificationConfigs(cfgRes.configs);
                }
                if (notifRes?.notifications?.length) {
                    void announceUnreadServerNotifications(notifRes.notifications);
                }
                if (safePlan.tasks.length > 0) {
                    await scheduleAllQuestReminders(safePlan.tasks, cfgRes?.configs);
                }
            }

            if (journalRes?.journal) {
                setTodayJournal(journalRes.journal);
                setManualContent(journalRes.journal.manualContent || '');
            }

            await refreshQueueCount();
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
            setGlobalSyncState({ isSyncing: false });
        }
    };

    useFocusEffect(
        useCallback(() => {
            void ensureNotificationChannelAndPermissions().then(() => fetchData(false));
            refreshUser().then((updatedUser) => {
                if (updatedUser?.pendingPenalties && updatedUser.pendingPenalties.length > 0) {
                    setShowPenaltyModal(true);
                }
            });
        }, [])
    );

    const handlePlanUpdated = (
        updatedPlan: DailyPlan | null,
        newRewards?: unknown,
        offlineTaskIndex?: number
    ) => {
        if (updatedPlan) {
            const safePlan = normalizePlan(updatedPlan);
            setPlan(safePlan);
            void setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, safePlan);
        } else if (offlineTaskIndex !== undefined) {
            setPlan((prev) => {
                if (!prev) return prev;
                const nextTasks = [...prev.tasks];
                if (nextTasks[offlineTaskIndex]) {
                    nextTasks[offlineTaskIndex] = {
                        ...nextTasks[offlineTaskIndex],
                        isCompleted: true,
                        completedAt: new Date().toISOString(),
                    };
                }
                const optimisticPlan = normalizePlan({ ...prev, tasks: nextTasks });
                void setCachedSnapshot(SNAPSHOT_KEYS.TODAY_PLAN, optimisticPlan);
                return optimisticPlan;
            });
        }

        if (newRewards && typeof newRewards === 'object') {
            const r = newRewards as Partial<GrantedRewards>;
            const hasSpecialRewards =
                (r.levelUps?.length ?? 0) > 0 ||
                (r.items?.length ?? 0) > 0 ||
                (r.gachaTickets ?? 0) > 0 ||
                Boolean(r.isTierUnlock);
            if (hasSpecialRewards) {
                setGrantedRewards(r as GrantedRewards);
            }
        }

        void refreshUser();
        void refreshQueueCount();
    };

    const handleOpenEditor = () => {
        setEditorText(manualContent);
        setShowEditor(true);
    };

    const handleSaveEditor = async () => {
        const nextText = editorText;
        setManualContent(nextText);
        setShowEditor(false);
        const today = new Date().toISOString().split('T')[0];
        try {
            const res = await apiService.updateJournal(today, { manualContent: nextText });
            if (res?.journal) setTodayJournal(res.journal);
        } catch {
            await queueAction('SAVE_JOURNAL', {
                date: today,
                manualContent: nextText,
                mood: 'neutral',
            });
        }
    };

    const tasks = plan?.tasks || [];
    const backlogCount = Array.isArray(plan?.backlogFromPreviousDay)
        ? plan.backlogFromPreviousDay.length
        : 0;
    const completedCount = tasks.filter((t) => t.isCompleted).length;
    const totalCount = tasks.length;
    const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    if (isLoading && !plan) {
        return (
            <View style={styles.centered}>
                <Text style={{ color: COLORS.clayText }}>Đang tải...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <ClayHeader user={user} />
            <StreakGraceBanner user={user} onStreakUpdated={refreshUser} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void fetchData(true)}
                    />
                }
            >
                <TaskSummaryWidget
                    tasks={tasks}
                    currentStreak={user?.currentStreak || 0}
                    streakGracePeriod={user?.streakGracePeriod}
                    streakShieldInfo={user?.streakShieldInfo}
                />
                <View style={styles.statsRow}>
                    <View style={[styles.statBox, styles.streakBox]}>
                        <Text style={[styles.statValue, { color: COLORS.clayAccent1 }]}>
                            {user?.currentStreak || 0}
                        </Text>
                        <Text style={styles.statLabel}>🔥 Streak</Text>
                    </View>
                    <View style={[styles.statBox, styles.completedBox]}>
                        <Text style={[styles.statValue, { color: '#22C55E' }]}>
                            {completedCount}/{totalCount}
                        </Text>
                        <Text style={styles.statLabel}>✅ Hoàn thành</Text>
                    </View>
                </View>

                <View style={styles.progressSection}>
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${progress}%` }]}>
                            <View style={styles.progressShine} />
                        </View>
                    </View>
                </View>

                <QuestListContent
                    tasks={tasks}
                    planId={plan?._id || ''}
                    plan={plan}
                    onPlanUpdated={handlePlanUpdated}
                />

                <AdventureLog tasks={tasks.filter((t) => t.isCompleted)} />

                {backlogCount > 0 && (
                    <View style={styles.backlogNotice}>
                        <Text style={styles.backlogText}>
                            ⚠️ Có {backlogCount} việc từ hôm qua chưa làm
                        </Text>
                    </View>
                )}
                <View style={{ height: 100 }} />
            </ScrollView>

            <Modal
                visible={showEditor}
                animationType="slide"
                transparent
                onRequestClose={() => setShowEditor(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>📝 Ghi chép</Text>
                        <TextInput
                            style={styles.modalInput}
                            multiline
                            placeholder="Ghi lại điều gì đó về ngày hôm nay..."
                            placeholderTextColor="rgba(93,64,55,0.4)"
                            value={editorText}
                            onChangeText={setEditorText}
                            textAlignVertical="top"
                            autoFocus
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowEditor(false)}>
                                <Text style={styles.cancelBtnText}>Hủy</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.saveBtn} onPress={() => void handleSaveEditor()}>
                                <Text style={styles.saveBtnText}>Lưu</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <TouchableOpacity
                style={[styles.fab, { bottom: 90 + insets.bottom }]}
                activeOpacity={0.8}
                onPress={handleOpenEditor}
            >
                <MaterialIcons name="edit-note" size={28} color="#FFF" />
                {manualContent.length > 0 && <View style={styles.fabDot} />}
            </TouchableOpacity>

            <FloatingEventStack />

            <RewardCelebrationModal
                visible={!!grantedRewards}
                rewards={grantedRewards}
                onClose={() => setGrantedRewards(null)}
            />

            <PenaltyModal
                visible={showPenaltyModal}
                penalties={user?.pendingPenalties || []}
                onClose={() => {
                    setShowPenaltyModal(false);
                    void refreshUser();
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.warmBg },
    statsRow: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 12, gap: 12 },
    statBox: {
        flex: 1,
        alignItems: 'center',
        borderRadius: 16,
        paddingVertical: 12,
        borderWidth: 1,
        shadowOffset: { width: 3, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 4,
    },
    streakBox: { backgroundColor: '#FFF0EE', borderColor: '#FBCFC8', shadowColor: COLORS.clayAccent1 },
    completedBox: { backgroundColor: '#EEFBF3', borderColor: '#B5E8C8', shadowColor: '#22C55E' },
    statValue: { fontSize: 20, fontWeight: 'bold' },
    statLabel: { fontSize: 11, color: COLORS.clayText, opacity: 0.6, marginTop: 2, fontWeight: '600' },
    progressSection: { paddingHorizontal: 24, marginBottom: 20 },
    progressTrack: {
        height: 12,
        backgroundColor: COLORS.clayInset,
        borderRadius: 6,
        padding: 2,
        borderWidth: 1,
        borderColor: 'rgba(237, 113, 113, 0.5)',
    },
    progressFill: { height: '100%', backgroundColor: COLORS.clayAccent1, borderRadius: 4, overflow: 'hidden' },
    progressShine: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '40%',
        backgroundColor: 'rgba(255,255,255,0.3)',
    },
    backlogNotice: {
        backgroundColor: 'rgba(255,255,255,0.5)',
        padding: 12,
        marginHorizontal: 20,
        marginTop: 8,
        marginBottom: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,202,40,0.3)',
    },
    backlogText: { color: COLORS.clayText, textAlign: 'center', fontSize: 13 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    modalContent: {
        backgroundColor: COLORS.warmBg,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        minHeight: 300,
    },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 16 },
    modalInput: {
        backgroundColor: 'rgba(255,255,255,0.6)',
        borderRadius: 16,
        padding: 14,
        fontSize: 14,
        color: COLORS.clayText,
        minHeight: 150,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
        marginBottom: 16,
    },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
    cancelBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.5)' },
    cancelBtnText: { color: COLORS.clayText, fontWeight: '600' },
    saveBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12, backgroundColor: COLORS.clayAccent2 },
    saveBtnText: { color: '#FFF', fontWeight: '600' },
    fab: {
        position: 'absolute',
        left: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: COLORS.clayAccent2,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: COLORS.clayAccent2,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
        elevation: 8,
        zIndex: 100,
    },
    fabDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#4ADE80',
        borderWidth: 2,
        borderColor: '#FFF',
    },
});
