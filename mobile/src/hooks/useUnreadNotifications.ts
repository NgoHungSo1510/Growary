import { useCallback, useEffect, useState } from 'react';
import { apiService } from '../services/api';

let currentUnreadCount = 0;
let hasInitialized = false;
let sessionEpoch = 0;
let inflightRefresh: Promise<void> | null = null;
const listeners = new Set<(count: number) => void>();

function notifyListeners(): void {
    listeners.forEach((listener) => {
        try {
            listener(currentUnreadCount);
        } catch {
            // ignore subscriber errors
        }
    });
}

function setSharedUnreadCount(nextCount: number): void {
    const normalized = Math.max(0, Math.floor(Number.isFinite(nextCount) ? nextCount : 0));
    if (normalized === currentUnreadCount) {
        return;
    }
    currentUnreadCount = normalized;
    notifyListeners();
}

/**
 * Refresh the global unread notification count from the backend API,
 * deduplicating concurrent requests across mounted consumers.
 */
export async function refreshSharedUnreadCount(): Promise<void> {
    if (inflightRefresh) {
        return inflightRefresh;
    }

    const epoch = sessionEpoch;
    inflightRefresh = (async () => {
        try {
            const res = await apiService.getUnreadNotificationCount();
            if (epoch !== sessionEpoch) {
                return;
            }
            if (typeof res?.count === 'number') {
                setSharedUnreadCount(res.count);
            }
            hasInitialized = true;
        } catch {
            // keep last known count when offline or waking server
        } finally {
            if (epoch === sessionEpoch) {
                inflightRefresh = null;
            }
        }
    })();

    return inflightRefresh;
}

/**
 * Reset the shared unread notification store (e.g. on user logout).
 */
export function resetUnreadNotificationsStore(): void {
    sessionEpoch += 1;
    hasInitialized = false;
    inflightRefresh = null;
    setSharedUnreadCount(0);
}

export interface UseUnreadNotificationsResult {
    unreadCount: number;
    refreshUnreadCount: () => Promise<void>;
    decrementUnreadCount: (by?: number) => void;
    clearUnreadCount: () => void;
}

/**
 * Subscribe to the shared unread mailbox notification counter across Header, TabBar, Profile, and Mailbox screen.
 * @returns Current unreadCount and synchronized mutation helpers
 */
export function useUnreadNotifications(): UseUnreadNotificationsResult {
    const [unreadCount, setUnreadCount] = useState<number>(currentUnreadCount);

    useEffect(() => {
        listeners.add(setUnreadCount);
        setUnreadCount(currentUnreadCount);

        if (!hasInitialized) {
            void refreshSharedUnreadCount();
        }

        return () => {
            listeners.delete(setUnreadCount);
        };
    }, []);

    const refreshUnreadCount = useCallback(async () => {
        await refreshSharedUnreadCount();
    }, []);

    const decrementUnreadCount = useCallback((by = 1) => {
        const delta = Math.max(0, Math.floor(by));
        setSharedUnreadCount(currentUnreadCount - delta);
    }, []);

    const clearUnreadCount = useCallback(() => {
        setSharedUnreadCount(0);
    }, []);

    return {
        unreadCount,
        refreshUnreadCount,
        decrementUnreadCount,
        clearUnreadCount,
    };
}
