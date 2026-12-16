import React, { useEffect, useState } from 'react';
import { QuizWeeklyAutoConfigDTO } from '@shared';

interface QuizWeeklyConfigBarProps {
  config: QuizWeeklyAutoConfigDTO;
  loading?: boolean;
  savingConfig: boolean;
  creatingWeekly: boolean;
  onUpdateConfig: (next: QuizWeeklyAutoConfigDTO) => Promise<boolean>;
  onCreateWeekly: () => Promise<void>;
}

/**
 * Control bar above the Quiz Events table for weekly auto-rotation settings
 * and one-click creation of the current VN week's contest.
 */
export const QuizWeeklyConfigBar: React.FC<QuizWeeklyConfigBarProps> = ({
  config,
  loading = false,
  savingConfig,
  creatingWeekly,
  onUpdateConfig,
  onCreateWeekly,
}) => {
  const [draft, setDraft] = useState<QuizWeeklyAutoConfigDTO>(config);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const saveConfig = async (next: QuizWeeklyAutoConfigDTO) => {
    const ok = await onUpdateConfig(next);
    if (!ok) setDraft(config);
  };

  const handleToggleAutoRotate = (checked: boolean) => {
    const next: QuizWeeklyAutoConfigDTO = { ...draft, autoRotateWeekly: checked };
    setDraft(next);
    void saveConfig(next);
  };

  const handleNumberChange = (
    field: 'defaultAttemptsPerDay' | 'defaultQuestionsPerAttempt' | 'defaultRewardPerCorrect',
    raw: string,
    min: number,
    max: number
  ) => {
    const parsed = Math.min(max, Math.max(min, Math.round(Number(raw) || min)));
    setDraft((prev) => ({ ...prev, [field]: parsed }));
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div
        className="card__body"
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: '14px 18px' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 280 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={draft.autoRotateWeekly}
              disabled={loading || savingConfig}
              onChange={(e) => handleToggleAutoRotate(e.target.checked)}
              style={{ width: 16, height: 16, cursor: 'pointer' }}
            />
            <span>🔄 Tự động mở cuộc thi tuần (Thứ 2 – CN VN)</span>
            <span className={`badge badge--${draft.autoRotateWeekly ? 'success' : 'warning'}`}>
              {draft.autoRotateWeekly ? 'Đang bật' : 'Đang tắt'}
            </span>
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Lượt/ngày:
              <input
                type="number"
                min={1}
                max={20}
                value={draft.defaultAttemptsPerDay}
                disabled={loading || savingConfig}
                onChange={(e) => handleNumberChange('defaultAttemptsPerDay', e.target.value, 1, 20)}
                style={{ width: 60, padding: '4px 6px', fontSize: 12 }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Câu/lượt:
              <input
                type="number"
                min={1}
                max={20}
                value={draft.defaultQuestionsPerAttempt}
                disabled={loading || savingConfig}
                onChange={(e) => handleNumberChange('defaultQuestionsPerAttempt', e.target.value, 1, 20)}
                style={{ width: 60, padding: '4px 6px', fontSize: 12 }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Xu/câu:
              <input
                type="number"
                min={1}
                max={1000}
                value={draft.defaultRewardPerCorrect}
                disabled={loading || savingConfig}
                onChange={(e) => handleNumberChange('defaultRewardPerCorrect', e.target.value, 1, 1000)}
                style={{ width: 68, padding: '4px 6px', fontSize: 12 }}
              />
            </label>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={loading || savingConfig}
              onClick={() => void saveConfig(draft)}
            >
              {savingConfig ? 'Đang lưu...' : '💾 Lưu mặc định'}
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--primary"
          disabled={loading || creatingWeekly}
          onClick={() => void onCreateWeekly()}
        >
          {creatingWeekly ? '⏳ Đang tạo tuần...' : '📅 Tạo nhanh Cuộc thi Tuần này'}
        </button>
      </div>
    </div>
  );
};

export default QuizWeeklyConfigBar;
