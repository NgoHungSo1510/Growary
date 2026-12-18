import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { loadWidgetDailyNoteSnapshot } from '../../utils/widgetSnapshot';
import { GrowaryTaskWidget } from './GrowaryTaskWidget';

/**
 * Handler xử lý cập nhật giao diện Android Home Screen Widget từ dữ liệu Offline Cache.
 * @param props - Sự kiện từ hệ điều hành Android Widget
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
    switch (props.widgetAction) {
        case 'WIDGET_ADDED':
        case 'WIDGET_UPDATE':
        case 'WIDGET_RESIZED': {
            const snapshot = await loadWidgetDailyNoteSnapshot();
            props.renderWidget(<GrowaryTaskWidget snapshot={snapshot} />);
            break;
        }
        case 'WIDGET_DELETED':
        case 'WIDGET_CLICK':
        default:
            break;
    }
}
