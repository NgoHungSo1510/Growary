import React, { useEffect, useState } from 'react';
import { QuizWeeklyAutoConfigDTO } from '@shared';

interface QuizWeeklyConfigBarProps {
  config: QuizWeeklyAutoConfigDTO;
  loading?: boolean;
  savingConfig: boolean;
  creatingWeekly: boolean;
  scheduling3Months?: boolean;
  onUpdateConfig: (next: QuizWeeklyAutoConfigDTO) => Promise<boolean>;
  onCreateWeekly: () => Promise<void>;
  onSchedule3Months?: () => Promise<void>;
}

type ConfigNumField = 'defaultAttemptsPerDay' | 'defaultQuestionsPerAttempt' | 'defaultRewardPerCorrect';

interface ConfigDraft {
  autoRotateWeekly: boolean;
  defaultAttemptsPerDay: string;
  defaultQuestionsPerAttempt: string;
  defaultRewardPerCorrect: string;
}

const NUMERIC_CONFIG_FIELDS: { field: ConfigNumField; label: string; min: number; max: number; width: number }[] = [
  { field: 'defaultAttemptsPerDay', label: 'Lượt/ngày:', min: 1, max: 20, width: 60 },
  { field: 'defaultQuestionsPerAttempt', label: 'Câu/lượt:', min: 1, max: 20, width: 60 },
  { field: 'defaultRewardPerCorrect', label: 'Xu/câu:', min: 1, max: 1000, width: 68 },
];

const toDraft = (cfg: QuizWeeklyAutoConfigDTO): ConfigDraft => ({
  autoRotateWeekly: cfg.autoRotateWeekly,
  defaultAttemptsPerDay: String(cfg.defaultAttemptsPerDay),
  defaultQuestionsPerAttempt: String(cfg.defaultQuestionsPerAttempt),
  defaultRewardPerCorrect: String(cfg.defaultRewardPerCorrect),
});

const clampInt = (raw: string, min: number, max: number): number => {
  const num = Number(raw.trim());
  if (raw.trim() === '' || !Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num)));
};

/**
 * Control bar above the Quiz Events table for weekly auto-rotation settings
 * and one-click creation of the current VN week's contest.
 */
export const QuizWeeklyConfigBar: React.FC<QuizWeeklyConfigBarProps> = ({
  config,
  loading = false,
  savingConfig,
  creatingWeekly,
  scheduling3Months = false,
  onUpdateConfig,
  onCreateWeekly,
  onSchedule3Months,
}) => {
  const [draft, setDraft] = useState<ConfigDraft>(() => toDraft(config));

  useEffect(() => {
    setDraft(toDraft(config));
  }, [config]);

  const buildNormalizedConfig = (source: ConfigDraft): QuizWeeklyAutoConfigDTO => ({
    autoRotateWeekly: source.autoRotateWeekly,
    defaultAttemptsPerDay: clampInt(source.defaultAttemptsPerDay, 1, 20),
    defaultQuestionsPerAttempt: clampInt(source.defaultQuestionsPerAttempt, 1, 20),
    defaultRewardPerCorrect: clampInt(source.defaultRewardPerCorrect, 1, 1000),
  });

  const saveConfig = async (source: ConfigDraft) => {
    const normalized = buildNormalizedConfig(source);
    setDraft(toDraft(normalized));
    const ok = await onUpdateConfig(normalized);
    if (!ok) setDraft(toDraft(config));
  };

  const handleToggleAutoRotate = (checked: boolean) => {
    const next = { ...draft, autoRotateWeekly: checked };
    setDraft(next);
    void saveConfig(next);
  };

  const handleNumberBlur = (field: ConfigNumField, min: number, max: number) => {
    setDraft((prev) => ({ ...prev, [field]: String(clampInt(prev[field], min, max)) }));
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
            {NUMERIC_CONFIG_FIELDS.map(({ field, label, min, max, width }) => (
              <label key={field} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {label}
                <input
                  type="number"
                  min={min}
                  max={max}
                  value={draft[field]}
                  disabled={loading || savingConfig}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                  onBlur={() => handleNumberBlur(field, min, max)}
                  style={{ width, padding: '4px 6px', fontSize: 12 }}
                />
              </label>
            ))}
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

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--primary"
            disabled={loading || creatingWeekly || scheduling3Months}
            onClick={() => void onCreateWeekly()}
          >
            {creatingWeekly ? '⏳ Đang tạo tuần...' : '📅 Tạo nhanh Cuộc thi Tuần này'}
          </button>
          {onSchedule3Months && (
            <button
              type="button"
              className="btn btn--secondary"
              disabled={loading || creatingWeekly || scheduling3Months}
              onClick={() => void onSchedule3Months()}
            >
              {scheduling3Months ? '⏳ Đang lên lịch...' : '🗓️ Lên lịch 3 Tháng (12 Tuần)'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuizWeeklyConfigBar;
