import React from 'react';
import { QuizEventDTO, QuizEventStatus } from '@shared';

interface QuizEventsTableProps {
  events: QuizEventDTO[];
  busyEventId?: string | null;
  onEdit: (ev: QuizEventDTO) => void;
  onViewStats: (id: string) => void;
  onStatusAction: (ev: QuizEventDTO, nextStatus: QuizEventStatus) => void;
  onDistributeRewards: (ev: QuizEventDTO) => void;
  onDelete: (ev: QuizEventDTO) => void;
}

const STATUS_BADGE: Record<QuizEventStatus, { cls: string; label: string }> = {
  active: { cls: 'badge--success', label: 'Đang diễn ra' },
  paused: { cls: 'badge--warning', label: '⏸️ Đang tạm dừng' },
  upcoming: { cls: 'badge--info', label: 'Sắp mở' },
  completed: { cls: 'badge--danger', label: 'Đã kết thúc' },
};

export const QuizEventsTable: React.FC<QuizEventsTableProps> = ({
  events,
  busyEventId,
  onEdit,
  onViewStats,
  onStatusAction,
  onDistributeRewards,
  onDelete,
}) => {
  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>Tên sự kiện</th>
            <th>Thời gian</th>
            <th>Trạng thái</th>
            <th>Xu/câu</th>
            <th>Lượt/user</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => {
            const isBusy = busyEventId === ev._id;
            const isExpired = new Date(ev.endTime).getTime() <= Date.now();
            const statusMeta = STATUS_BADGE[ev.status] ?? STATUS_BADGE.upcoming;
            const hasWeeklyRewards = Boolean(ev.isWeekly || ev.weeklyRewards);

            return (
              <tr key={ev._id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        backgroundColor: ev.colorBg,
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <strong>{ev.title}</strong>
                    {ev.isWeekly && <span className="badge badge--info">📅 Tuần</span>}
                  </div>
                </td>
                <td style={{ fontSize: 12 }}>
                  {new Date(ev.startTime).toLocaleDateString('vi-VN')} →{' '}
                  {new Date(ev.endTime).toLocaleDateString('vi-VN')}
                </td>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                    <span className={`badge ${statusMeta.cls}`}>{statusMeta.label}</span>
                    {ev.isDistributed && (
                      <span className="badge badge--success">🏆 Đã trao thưởng</span>
                    )}
                  </div>
                </td>
                <td>{ev.rewardPerCorrect} 🪙</td>
                <td>{ev.maxAttemptsPerUser} lượt</td>
                <td>
                  <div className="table-actions" style={{ flexWrap: 'wrap' }}>
                    {ev.status === 'active' && (
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={isBusy}
                        onClick={() => onStatusAction(ev, 'paused')}
                      >
                        ⏸️ Tạm dừng
                      </button>
                    )}
                    {(ev.status === 'paused' || ev.status === 'upcoming') && (
                      <button
                        className="btn btn--success btn--sm"
                        disabled={isBusy || isExpired}
                        title={
                          isExpired
                            ? 'Cuộc thi đã quá hạn kết thúc. Hãy gia hạn thời gian kết thúc trước khi tiếp tục.'
                            : undefined
                        }
                        onClick={() => onStatusAction(ev, 'active')}
                      >
                        {ev.status === 'paused' ? '▶️ Tiếp tục' : '▶️ Mở ngay'}
                      </button>
                    )}
                    {(ev.status === 'active' || ev.status === 'paused') && (
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={isBusy}
                        onClick={() => onStatusAction(ev, 'completed')}
                      >
                        ⏹️ Kết thúc
                      </button>
                    )}
                    {ev.status !== 'upcoming' && hasWeeklyRewards && !ev.isDistributed && (
                      <button
                        className="btn btn--primary btn--sm"
                        disabled={isBusy}
                        onClick={() => onDistributeRewards(ev)}
                      >
                        🏆 Trao thưởng Top 3
                      </button>
                    )}
                    <button className="btn btn--secondary btn--sm" disabled={isBusy} onClick={() => onEdit(ev)}>
                      ✏️ Sửa
                    </button>
                    <button className="btn btn--secondary btn--sm" disabled={isBusy} onClick={() => onViewStats(ev._id)}>
                      📊
                    </button>
                    <button className="btn btn--danger btn--sm" disabled={isBusy} onClick={() => onDelete(ev)}>
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default QuizEventsTable;
