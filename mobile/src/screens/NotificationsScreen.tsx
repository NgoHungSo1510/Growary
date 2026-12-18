import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { AccountNotificationItem } from '@shared';
import { apiService } from '../services/api';
import { useUnreadNotifications } from '../hooks';
import {
    getCachedSnapshot,
    getCachedSnapshotSync,
    setCachedSnapshot,
    SNAPSHOT_KEYS,
} from '../services/offlineSnapshotStore';
import { COLORS } from '../theme';

type FilterTab = 'all' | 'reward' | 'system';

const SYSTEM_TYPES_QUERY = 'system,approval,event,penalty';

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
    { key: 'all', label: 'Tất cả' },
    { key: 'reward', label: '🎁 Nhận thưởng' },
    { key: 'system', label: '🔔 Hệ thống' },
];

const getTypeFilterParam = (tab: FilterTab): string | undefined => {
    if (tab === 'reward') return 'reward';
    if (tab === 'system') return SYSTEM_TYPES_QUERY;
    return undefined;
};

const getIconForType = (type: AccountNotificationItem['type']): keyof typeof MaterialIcons.glyphMap => {
    switch (type) {
        case 'reward': return 'card-giftcard';
        case 'penalty': return 'warning';
        case 'event': return 'event';
        case 'approval': return 'verified';
        default: return 'info';
    }
};

const getColorForType = (type: AccountNotificationItem['type']): string => {
    switch (type) {
        case 'reward': return '#4ADE80';
        case 'penalty': return '#EF4444';
        case 'event': return '#A855F7';
        case 'approval': return '#3B82F6';
        default: return COLORS.clayAccent2;
    }
};

export default function NotificationsScreen() {
    const navigation = useNavigation();
    const { decrementUnreadCount, clearUnreadCount, refreshUnreadCount } = useUnreadNotifications();
    const [activeTab, setActiveTab] = useState<FilterTab>('all');
    const [notifications, setNotifications] = useState<AccountNotificationItem[]>(
        () => getCachedSnapshotSync<AccountNotificationItem[]>(SNAPSHOT_KEYS.NOTIFICATIONS) ?? []
    );
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(() => !getCachedSnapshotSync<AccountNotificationItem[]>(SNAPSHOT_KEYS.NOTIFICATIONS));
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const activeTabRef = useRef<FilterTab>('all');
    const requestSeqRef = useRef(0);

    const loadPage = useCallback(async (targetPage: number, tab: FilterTab, append: boolean) => {
        const reqSeq = ++requestSeqRef.current;
        try {
            if (targetPage === 1 && !append && tab === 'all') {
                const cached = await getCachedSnapshot<AccountNotificationItem[]>(SNAPSHOT_KEYS.NOTIFICATIONS);
                if (reqSeq !== requestSeqRef.current || activeTabRef.current !== tab) return;
                if (cached?.length) {
                    setNotifications((prev) => (prev.length > 0 ? prev : cached));
                    setLoading(false);
                }
            }
            const data = await apiService.getNotifications(targetPage, 20, getTypeFilterParam(tab));
            if (reqSeq !== requestSeqRef.current || activeTabRef.current !== tab) return;

            const incoming = data.notifications ?? [];
            setPage(data.currentPage ?? targetPage);
            setTotalPages(data.totalPages ?? 1);
            setNotifications((prev) => (append ? [...prev, ...incoming] : incoming));
            if (targetPage === 1 && tab === 'all') {
                await setCachedSnapshot(SNAPSHOT_KEYS.NOTIFICATIONS, incoming);
            }
            if (targetPage === 1) {
                void refreshUnreadCount();
            }
        } catch (error) {
            if (reqSeq === requestSeqRef.current) {
                console.error('Failed to load notifications', error);
            }
        } finally {
            if (reqSeq === requestSeqRef.current) {
                setLoading(false);
                setRefreshing(false);
                setLoadingMore(false);
            }
        }
    }, [refreshUnreadCount]);

    useEffect(() => {
        activeTabRef.current = activeTab;
        if (activeTab === 'all') {
            const cached = getCachedSnapshotSync<AccountNotificationItem[]>(SNAPSHOT_KEYS.NOTIFICATIONS);
            if (cached?.length) {
                setNotifications(cached);
                setLoading(false);
            } else {
                setNotifications([]);
                setLoading(true);
            }
        } else {
            setNotifications([]);
            setLoading(true);
        }
        setPage(1);
        setTotalPages(1);
        void loadPage(1, activeTab, false);
    }, [activeTab, loadPage]);

    const handleTabChange = useCallback((nextTab: FilterTab) => {
        if (nextTab === activeTab) return;
        setActiveTab(nextTab);
    }, [activeTab]);

    const handleRefresh = useCallback(() => {
        setRefreshing(true);
        void loadPage(1, activeTab, false);
    }, [activeTab, loadPage]);

    const handleLoadMore = useCallback(() => {
        if (loadingMore || page >= totalPages) return;
        setLoadingMore(true);
        void loadPage(page + 1, activeTab, true);
    }, [activeTab, loadPage, loadingMore, page, totalPages]);

    const updateNotificationSnapshot = useCallback(async (targetId: string | 'all') => {
        const cached = await getCachedSnapshot<AccountNotificationItem[]>(SNAPSHOT_KEYS.NOTIFICATIONS);
        if (!cached?.length) return;
        const updated = cached.map((n) =>
            targetId === 'all' || n._id === targetId ? { ...n, isRead: true } : n
        );
        await setCachedSnapshot(SNAPSHOT_KEYS.NOTIFICATIONS, updated);
    }, []);

    const handleMarkAsRead = async (id: string, isRead: boolean) => {
        if (isRead) return;
        setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
        void updateNotificationSnapshot(id);
        decrementUnreadCount(1);
        try {
            await apiService.markNotificationAsRead(id);
        } catch (error) {
            console.error('Failed to mark read', error);
            void refreshUnreadCount();
        }
    };

    const handleMarkAllRead = async () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        void updateNotificationSnapshot('all');
        clearUnreadCount();
        try {
            await apiService.markAllNotificationsAsRead();
        } catch (error) {
            console.error('Failed to mark all as read', error);
            void refreshUnreadCount();
        }
    };

    const renderItem = ({ item }: { item: AccountNotificationItem }) => {
        const iconName = getIconForType(item.type);
        const iconColor = getColorForType(item.type);
        const date = new Date(item.createdAt).toLocaleString('vi-VN');

        return (
            <TouchableOpacity
                style={[styles.notificationCard, !item.isRead && styles.unreadCard]}
                onPress={() => void handleMarkAsRead(item._id, item.isRead)}
                activeOpacity={0.7}
            >
                <View style={[styles.iconBox, { backgroundColor: `${iconColor}20` }]}>
                    <MaterialIcons name={iconName} size={24} color={iconColor} />
                </View>
                <View style={styles.cardContent}>
                    <View style={styles.headerRow}>
                        <Text style={[styles.title, !item.isRead && styles.unreadText]}>{item.title}</Text>
                        {!item.isRead && <View style={styles.unreadDot} />}
                    </View>
                    <Text style={styles.message}>{item.message}</Text>
                    <Text style={styles.time}>{date}</Text>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <MaterialIcons name="arrow-back-ios" size={20} color={COLORS.clayText} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Hộp thư đến</Text>
                <TouchableOpacity onPress={() => void handleMarkAllRead()} style={styles.markAllBtn}>
                    <Text style={styles.markAllText}>Đọc tất cả</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.tabRow}>
                {FILTER_TABS.map((tab) => {
                    const selected = activeTab === tab.key;
                    return (
                        <TouchableOpacity
                            key={tab.key}
                            style={[styles.tabChip, selected && styles.tabChipActive]}
                            onPress={() => handleTabChange(tab.key)}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{tab.label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {loading ? (
                <ActivityIndicator size="large" color={COLORS.clayAccent2} style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={notifications}
                    keyExtractor={(item) => item._id}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContainer}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <MaterialIcons name="notifications-none" size={64} color="rgba(93,64,55,0.3)" />
                            <Text style={styles.emptyText}>Chưa có thông báo nào</Text>
                        </View>
                    }
                    ListFooterComponent={
                        page < totalPages ? (
                            <TouchableOpacity style={styles.loadMoreBtn} onPress={handleLoadMore} disabled={loadingMore}>
                                {loadingMore ? (
                                    <ActivityIndicator size="small" color={COLORS.clayAccent2} />
                                ) : (
                                    <Text style={styles.loadMoreText}>Tải thêm</Text>
                                )}
                            </TouchableOpacity>
                        ) : null
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(255,255,255,0.85)',
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(93,64,55,0.05)',
        alignItems: 'center', justifyContent: 'center', paddingLeft: 6,
    },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.clayText },
    markAllBtn: {
        paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
        backgroundColor: 'rgba(245,119,153,0.12)',
    },
    markAllText: { fontSize: 12, fontWeight: 'bold', color: COLORS.clayAccent2 },
    tabRow: {
        flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10,
        backgroundColor: 'rgba(255,255,255,0.6)',
    },
    tabChip: {
        flex: 1, paddingVertical: 8, borderRadius: 14, alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.75)', borderWidth: 1, borderColor: 'rgba(93,64,55,0.08)',
    },
    tabChipActive: { backgroundColor: COLORS.clayAccent2, borderColor: COLORS.clayAccent2 },
    tabLabel: { fontSize: 12, fontWeight: '700', color: COLORS.clayText },
    tabLabelActive: { color: '#FFF' },
    listContainer: { padding: 20, paddingBottom: 40 },
    notificationCard: {
        flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 20,
        padding: 16, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)',
    },
    unreadCard: {
        backgroundColor: '#FFF', borderColor: 'rgba(210, 150, 100, 0.4)',
        shadowColor: '#D29664', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 3,
    },
    iconBox: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
    cardContent: { flex: 1, justifyContent: 'center' },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    title: { fontSize: 15, fontWeight: '600', color: COLORS.clayText, flex: 1 },
    unreadText: { fontWeight: 'bold', color: '#000' },
    unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', marginLeft: 8 },
    message: { fontSize: 13, color: 'rgba(93,64,55,0.7)', marginBottom: 6, lineHeight: 18 },
    time: { fontSize: 11, color: 'rgba(93,64,55,0.4)', fontWeight: '500' },
    emptyState: { alignItems: 'center', justifyContent: 'center', marginTop: 100 },
    emptyText: { marginTop: 16, fontSize: 15, color: 'rgba(93,64,55,0.5)', fontWeight: '500' },
    loadMoreBtn: {
        alignSelf: 'center', marginTop: 8, paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: 'rgba(210,150,100,0.3)',
    },
    loadMoreText: { fontSize: 13, fontWeight: 'bold', color: COLORS.clayAccent2 },
});
