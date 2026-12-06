import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Platform } from 'react-native';
import { getCachedSnapshot, SNAPSHOT_KEYS } from '../services/offlineSnapshotStore';
import type { DailyPlan, DailyTask, User } from '../types';

export const WIDGET_SNAPSHOT_STORAGE_KEY = '@growary:widget_snapshot';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface WidgetTaskItem {
    id: string;
    title: string;
    scheduledTime?: string;
    isCompleted: boolean;
    isMandatory?: boolean;
}

export interface WidgetDailyNoteSnapshot {
    date: string;
    completedCount: number;
    totalCount: number;
    tasks: WidgetTaskItem[];
    updatedAt: string;
}

function getVnDateString(input: Date | string = new Date()): string {
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
        return input;
    }
    const parsed = typeof input === 'string' ? new Date(input) : input;
    const validDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const vnTime = new Date(validDate.getTime() + VN_OFFSET_MS);
    return vnTime.toISOString().slice(0, 10);
}

function createEmptySnapshot(date: string): WidgetDailyNoteSnapshot {
    return {
        date,
        completedCount: 0,
        totalCount: 0,
        tasks: [],
        updatedAt: new Date().toISOString(),
    };
}

function compareScheduledTime(a: DailyTask, b: DailyTask): number {
    const timeA = a.scheduledTime?.trim() || '';
    const timeB = b.scheduledTime?.trim() || '';
    if (timeA && timeB) return timeA.localeCompare(timeB);
    if (timeA) return -1;
    if (timeB) return 1;
    return 0;
}

function buildSnapshotFromPlan(plan: DailyPlan | null, todayVn: string): WidgetDailyNoteSnapshot {
    if (!plan) {
        return createEmptySnapshot(todayVn);
    }
    if (plan.date && getVnDateString(plan.date) !== todayVn) {
        return createEmptySnapshot(todayVn);
    }

    const rawTasks = Array.isArray(plan.tasks) ? plan.tasks : [];
    const sortedTasks = [...rawTasks].sort(compareScheduledTime);
    const tasks: WidgetTaskItem[] = sortedTasks.map((task, index) => ({
        id: task._id ? String(task._id) : `task-${index}-${task.title}`,
        title: task.title,
        scheduledTime: task.scheduledTime,
        isCompleted: Boolean(task.isCompleted),
        isMandatory: task.isMandatory,
    }));

    const completedCount = tasks.filter((t) => t.isCompleted).length;
    return {
        date: todayVn,
        completedCount,
        totalCount: tasks.length,
        tasks,
        updatedAt: new Date().toISOString(),
    };
}

async function triggerAndroidWidgetRefresh(snapshot: WidgetDailyNoteSnapshot): Promise<void> {
    if (Platform.OS !== 'android') {
        return;
    }
    try {
        // Lazy require để tránh crash TurboModuleRegistry.getEnforcing khi chạy trên Expo Go
        const { requestWidgetUpdate } =
            require('react-native-android-widget') as typeof import('react-native-android-widget');
        // Lazy require widget component đồng bộ với guard trên
        const { GrowaryTaskWidget } =
            require('../components/widget/GrowaryTaskWidget') as typeof import('../components/widget/GrowaryTaskWidget');

        await requestWidgetUpdate({
            widgetName: 'GrowaryTaskWidget',
            renderWidget: () => React.createElement(GrowaryTaskWidget, { snapshot }),
        });
    } catch {
        // Chạy an toàn trên Expo Go hoặc Jest khi native module chưa được link
    }
}

/**
 * Đọc bản chụp danh sách nhiệm vụ ngày cho Android Home Screen Widget.
 * Tự đối chiếu ngày hiện tại theo múi giờ Việt Nam (`YYYY-MM-DD`), fallback từ `SNAPSHOT_KEYS.TODAY_PLAN`
 * và tự reset danh sách rỗng nếu dữ liệu lưu thuộc ngày cũ.
 * @returns Bản chụp WidgetDailyNoteSnapshot của ngày hôm nay
 */
export async function loadWidgetDailyNoteSnapshot(): Promise<WidgetDailyNoteSnapshot> {
    const todayVn = getVnDateString(new Date());

    try {
        const raw = await AsyncStorage.getItem(WIDGET_SNAPSHOT_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<WidgetDailyNoteSnapshot>;
            if (parsed.date === todayVn && Array.isArray(parsed.tasks)) {
                return {
                    date: parsed.date,
                    completedCount: Number(parsed.completedCount ?? 0),
                    totalCount: Number(parsed.totalCount ?? parsed.tasks.length),
                    tasks: parsed.tasks,
                    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
                };
            }
        }
    } catch {
        // Bỏ qua lỗi đọc AsyncStorage để fallback sang TODAY_PLAN
    }

    const cachedPlan = await getCachedSnapshot<DailyPlan>(SNAPSHOT_KEYS.TODAY_PLAN).catch(() => null);
    if (cachedPlan && (!cachedPlan.date || getVnDateString(cachedPlan.date) === todayVn)) {
        const fallbackSnapshot = buildSnapshotFromPlan(cachedPlan, todayVn);
        try {
            await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(fallbackSnapshot));
        } catch {
            // ignore storage error
        }
        return fallbackSnapshot;
    }

    return createEmptySnapshot(todayVn);
}

/**
 * Đồng bộ toàn bộ danh sách nhiệm vụ ngày (sắp tăng theo `scheduledTime`) xuống bộ nhớ Widget
 * và kích hoạt cập nhật Android Home Screen Widget an toàn trên cả APK lẫn Expo Go.
 * @param plan - Kế hoạch ngày hiện tại
 * @param _user - Thông tin người chơi (giữ tương thích caller)
 * @param _pendingCount - Số thao tác chờ đồng bộ (giữ tương thích caller)
 * @returns Promise hoàn tất sau khi lưu và gửi yêu cầu làm mới Widget
 */
export async function syncWidgetSnapshot(
    plan: DailyPlan | null,
    _user?: User | null,
    _pendingCount = 0
): Promise<void> {
    const todayVn = getVnDateString(new Date());
    const snapshot = plan
        ? buildSnapshotFromPlan(plan, todayVn)
        : await loadWidgetDailyNoteSnapshot();

    try {
        await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
        // ignore storage error
    }

    await triggerAndroidWidgetRefresh(snapshot);
}

/**
 * Xóa bản chụp danh sách nhiệm vụ Widget khỏi AsyncStorage và làm mới Android Home Screen Widget
 * về trạng thái rỗng an toàn (dùng khi đăng xuất, đổi tài khoản, hoặc phiên hết hạn).
 * @returns Promise hoàn tất sau khi xóa dữ liệu và làm mới Widget
 */
export async function clearWidgetSnapshot(): Promise<void> {
    try {
        await AsyncStorage.removeItem(WIDGET_SNAPSHOT_STORAGE_KEY);
    } catch {
        // ignore storage error
    }

    await triggerAndroidWidgetRefresh(createEmptySnapshot(getVnDateString(new Date())));
}
