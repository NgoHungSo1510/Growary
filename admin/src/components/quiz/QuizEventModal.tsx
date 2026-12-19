import React, { useState } from 'react';
import { QuizEventDTO, QuizEventStatus, QuizTopicAdminDTO } from '@shared';
import { GachaMysteryBoxOption } from '../../services/gachaAdminService';
import { QuizWeeklyRewardsFields } from './QuizWeeklyRewardsFields';
import { QuizModalError } from './QuizModalError';

interface QuizEventModalProps {
  isOpen: boolean;
  event: Partial<QuizEventDTO> | null;
  topics?: QuizTopicAdminDTO[];
  mysteryBoxes: GachaMysteryBoxOption[];
  error?: string | null;
  onClose: () => void;
  onSave: (event: Partial<QuizEventDTO>) => Promise<void>;
  onChange: React.Dispatch<React.SetStateAction<Partial<QuizEventDTO> | null>>;
}

/**
 * Formats an ISO timestamp string into local `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`.
 */
export function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoFromLocalInput(localValue: string): string {
  if (!localValue) return '';
  const parsed = new Date(localValue);
  return Number.isNaN(parsed.getTime()) ? localValue : parsed.toISOString();
}

const TEXT_FIELDS: { label: string; key: keyof QuizEventDTO; type: 'text' | 'number' | 'color' }[] = [
  { label: 'Tên sự kiện *', key: 'title', type: 'text' },
  { label: 'Mô tả', key: 'description', type: 'text' },
  { label: 'Xu / câu đúng', key: 'rewardPerCorrect', type: 'number' },
  { label: 'Số lượt / user', key: 'maxAttemptsPerUser', type: 'number' },
  { label: 'Giờ hồi lượt', key: 'attemptCooldownHours', type: 'number' },
  { label: 'Số câu / lượt', key: 'questionsPerAttempt', type: 'number' },
  { label: 'Màu nền (hex)', key: 'colorBg', type: 'color' },
  { label: 'Màu icon (hex)', key: 'colorIcon', type: 'color' },
  { label: 'MaterialIcon name', key: 'iconName', type: 'text' },
];

export const QuizEventModal: React.FC<QuizEventModalProps> = ({
  isOpen,
  event,
  topics = [],
  mysteryBoxes,
  error,
  onClose,
  onSave,
  onChange,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !event) return null;

  const selectedTopicIds = event.topicIds ?? [];

  const toggleTopicId = (topicId: string) => {
    onChange((prev) => {
      if (!prev) return prev;
      const cur = prev.topicIds ?? [];
      const next = cur.includes(topicId) ? cur.filter((id) => id !== topicId) : [...cur, topicId];
      return { ...prev, topicIds: next };
    });
  };

  const handleSave = async () => {
    try {
      setIsSubmitting(true);
      await onSave({
        ...event,
        startTime: event.startTime ? toIsoFromLocalInput(event.startTime) : event.startTime,
        endTime: event.endTime ? toIsoFromLocalInput(event.endTime) : event.endTime,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !isSubmitting && onClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal__header">
          <h2 className="modal__title">{event._id ? 'Sửa Sự Kiện Quiz' : 'Tạo Sự Kiện Quiz'}</h2>
          <button className="modal__close" onClick={onClose} disabled={isSubmitting}>✕</button>
        </div>
        <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 700 }}>Thời gian bắt đầu *</label>
              <input
                type="datetime-local"
                value={toDateTimeLocalValue(event.startTime)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev!,
                    startTime: toIsoFromLocalInput(e.target.value),
                  }))
                }
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 700 }}>Thời gian kết thúc *</label>
              <input
                type="datetime-local"
                value={toDateTimeLocalValue(event.endTime)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev!,
                    endTime: toIsoFromLocalInput(e.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Trạng thái</label>
            <select
              value={event.status ?? 'upcoming'}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev!,
                  status: e.target.value as QuizEventStatus,
                }))
              }
            >
              <option value="upcoming">Sắp mở</option>
              <option value="active">Đang diễn ra</option>
              <option value="paused">⏸️ Tạm dừng</option>
              <option value="completed">Đã kết thúc</option>
            </select>
          </div>

          {TEXT_FIELDS.map(({ label, key, type }) => (
            <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 700 }}>{label}</label>
              <input
                type={type}
                value={(event[key] as string | number | undefined) ?? ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev!,
                    [key]: type === 'number' ? Number(e.target.value) : e.target.value,
                  }))
                }
              />
            </div>
          ))}

          {topics.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 8, border: '1px solid var(--card-border)', background: 'var(--content-bg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 700 }}>
                  📚 Chủ đề áp dụng <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(để trống = tất cả chủ đề)</span>
                </label>
                {selectedTopicIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onChange((prev) => (prev ? { ...prev, topicIds: [] } : prev))}
                  >
                    Bỏ chọn ({selectedTopicIds.length})
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
                {topics.map((topic) => {
                  const checked = selectedTopicIds.includes(topic._id);
                  return (
                    <label
                      key={topic._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12,
                        padding: '4px 8px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        border: `1px solid ${checked ? 'var(--info)' : 'var(--card-border)'}`,
                        background: checked ? 'var(--info-light)' : 'var(--card-bg)',
                        opacity: topic.isActive ? 1 : 0.6,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTopicId(topic._id)}
                        style={{ width: 'auto', margin: 0 }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {topic.name} ({topic.questionCount})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <QuizWeeklyRewardsFields
            weeklyRewards={event.weeklyRewards}
            mysteryBoxes={mysteryBoxes}
            onChange={(nextRewards) =>
              onChange((prev) => ({
                ...prev!,
                weeklyRewards: nextRewards,
              }))
            }
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 10,
              background: event.colorBg || '#2563EB',
            }}
          >
            <span style={{ fontSize: 13, color: event.colorIcon || '#FFF', fontWeight: 700 }}>
              Preview màu: {event.title || 'Sự kiện Quiz'}
            </span>
          </div>
        </div>
        <QuizModalError error={error} />
        <div className="modal__footer">
          <button className="btn btn--secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </button>
          <button className="btn btn--primary" onClick={handleSave} disabled={isSubmitting}>
            {isSubmitting ? 'Đang lưu...' : '💾 Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizEventModal;
