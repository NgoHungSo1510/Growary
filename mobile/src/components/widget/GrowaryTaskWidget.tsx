'use no memo';

import React from 'react';
import {
    FlexWidget,
    ListWidget,
    TextWidget,
    type FlexWidgetStyle,
    type ListWidgetStyle,
    type TextWidgetStyle,
} from 'react-native-android-widget';
import type { WidgetDailyNoteSnapshot, WidgetTaskItem } from '../../utils/widgetSnapshot';

export interface GrowaryTaskWidgetProps {
    snapshot: WidgetDailyNoteSnapshot;
}

const CONTAINER_STYLE: FlexWidgetStyle = {
    height: 'match_parent', width: 'match_parent', backgroundColor: '#FFFDF5',
    borderRadius: 16, borderWidth: 1, borderColor: '#F3E8C8', overflow: 'hidden',
};
const HEADER_STYLE: FlexWidgetStyle = {
    width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#FEF3C7', paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F3E8C8',
};
const HEADER_TITLE_STYLE: TextWidgetStyle = { fontSize: 14, fontWeight: 'bold', color: '#5D4037' };
const BADGE_STYLE: FlexWidgetStyle = {
    backgroundColor: '#FDE68A', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3,
};
const BADGE_TEXT_STYLE: TextWidgetStyle = { fontSize: 12, fontWeight: 'bold', color: '#92400E' };
const LIST_WRAPPER_STYLE: FlexWidgetStyle = { flex: 1, width: 'match_parent' };
const LIST_STYLE: ListWidgetStyle = { height: 'match_parent', width: 'match_parent' };
const ROW_STYLE: FlexWidgetStyle = {
    width: 'match_parent', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3E8C8', backgroundColor: '#FFFDF5',
};
const CHECKBOX_DONE_STYLE: TextWidgetStyle = { fontSize: 14, color: '#16A34A', marginRight: 8 };
const CHECKBOX_TODO_STYLE: TextWidgetStyle = { fontSize: 14, color: '#92400E', marginRight: 8 };
const TIME_ACTIVE_STYLE: TextWidgetStyle = { fontSize: 11, fontWeight: '600', color: '#B45309', marginRight: 8 };
const TIME_DONE_STYLE: TextWidgetStyle = { fontSize: 11, fontWeight: '600', color: '#A8A29E', marginRight: 8 };
const TITLE_WRAPPER_STYLE: FlexWidgetStyle = { flex: 1 };
const TITLE_ACTIVE_STYLE: TextWidgetStyle = { fontSize: 13, fontWeight: '500', color: '#4E342E' };
const TITLE_DONE_STYLE: TextWidgetStyle = { fontSize: 13, color: '#A8A29E' };
const EMPTY_CONTAINER_STYLE: FlexWidgetStyle = {
    flex: 1, width: 'match_parent', justifyContent: 'center', alignItems: 'center', padding: 16,
};
const EMPTY_TEXT_STYLE: TextWidgetStyle = { fontSize: 12, color: '#8D6E63', textAlign: 'center' };

function renderTaskRow(task: WidgetTaskItem): React.JSX.Element {
    const displayTitle = task.isMandatory && !task.isCompleted ? `★ ${task.title}` : task.title;
    return (
        <FlexWidget key={task.id} style={ROW_STYLE} clickAction="OPEN_APP">
            <TextWidget
                text={task.isCompleted ? '☑' : '☐'}
                style={task.isCompleted ? CHECKBOX_DONE_STYLE : CHECKBOX_TODO_STYLE}
            />
            {task.scheduledTime ? (
                <TextWidget
                    text={task.scheduledTime}
                    style={task.isCompleted ? TIME_DONE_STYLE : TIME_ACTIVE_STYLE}
                />
            ) : null}
            <FlexWidget style={TITLE_WRAPPER_STYLE}>
                <TextWidget
                    text={displayTitle}
                    maxLines={1}
                    truncate="END"
                    style={task.isCompleted ? TITLE_DONE_STYLE : TITLE_ACTIVE_STYLE}
                />
            </FlexWidget>
        </FlexWidget>
    );
}

/**
 * Android Home Screen Note Widget hiển thị và cuộn dọc toàn bộ nhiệm vụ ngày.
 */
export function GrowaryTaskWidget({ snapshot }: GrowaryTaskWidgetProps): React.JSX.Element {
    const progressText = `${snapshot.completedCount}/${snapshot.totalCount}`;

    return (
        <FlexWidget style={CONTAINER_STYLE} clickAction="OPEN_APP">
            <FlexWidget style={HEADER_STYLE} clickAction="OPEN_APP">
                <TextWidget text="📝 Nhiệm vụ hôm nay" style={HEADER_TITLE_STYLE} />
                <FlexWidget style={BADGE_STYLE}>
                    <TextWidget text={progressText} style={BADGE_TEXT_STYLE} />
                </FlexWidget>
            </FlexWidget>

            {snapshot.tasks.length === 0 ? (
                <FlexWidget style={EMPTY_CONTAINER_STYLE} clickAction="OPEN_APP">
                    <TextWidget
                        text={'Chưa có nhiệm vụ nào hôm nay.\nChạm để mở Growary!'}
                        style={EMPTY_TEXT_STYLE}
                    />
                </FlexWidget>
            ) : (
                <FlexWidget style={LIST_WRAPPER_STYLE}>
                    <ListWidget style={LIST_STYLE}>
                        {snapshot.tasks.map((task) => renderTaskRow(task))}
                    </ListWidget>
                </FlexWidget>
            )}
        </FlexWidget>
    );
}
