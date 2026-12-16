import React, { useEffect, useState } from 'react';
import { QuizWeeklyRewardsDTO, QuizWeeklyRewardTierDTO } from '@shared';
import { GachaMysteryBoxOption } from '../../services/gachaAdminService';

interface QuizWeeklyRewardsFieldsProps {
  weeklyRewards?: QuizWeeklyRewardsDTO | null;
  mysteryBoxes: GachaMysteryBoxOption[];
  onChange: (next: QuizWeeklyRewardsDTO | null) => void;
}

const RARITY_COLOR_MAP: Record<string, string> = {
  legendary: '#F59E0B', legend: '#F59E0B', epic: '#A855F7',
  rare: '#3B82F6', common: '#94A3B8', normal: '#94A3B8',
};

const TIER_META: { key: keyof QuizWeeklyRewardsDTO; label: string; accent: string }[] = [
  { key: 'top1', label: '🥇 Top 1 (Vàng)', accent: '#F59E0B' },
  { key: 'top2', label: '🥈 Top 2 (Bạc)', accent: '#64748B' },
  { key: 'top3', label: '🥉 Top 3 (Đồng)', accent: '#D97706' },
];

const NUMERIC_FIELDS: { field: 'coins' | 'xp' | 'tickets'; label: string; max: number }[] = [
  { field: 'coins', label: 'Xu', max: 100000 },
  { field: 'xp', label: 'EXP', max: 100000 },
  { field: 'tickets', label: 'Vé Gacha', max: 1000 },
];

export const DEFAULT_QUIZ_WEEKLY_REWARDS: QuizWeeklyRewardsDTO = {
  top1: { box: { name: 'Rương Sử Thi Ma Thuật', rarity: 'epic', color: '#A855F7' }, coins: 1500, xp: 500, tickets: 3 },
  top2: { box: { name: 'Rương Thần Bí Hoàng Kim', rarity: 'rare', color: '#3B82F6' }, coins: 1000, xp: 250, tickets: 1 },
  top3: { box: { name: 'Rương Gỗ Rừng Sâu', rarity: 'common', color: '#94A3B8' }, coins: 500, xp: 100, tickets: 0 },
};

function buildInitialRewards(mysteryBoxes: GachaMysteryBoxOption[]): QuizWeeklyRewardsDTO {
  const activeBoxes = mysteryBoxes.filter((b) => b.isActive);
  const pickBox = (rarities: string[], fb: QuizWeeklyRewardTierDTO['box']): QuizWeeklyRewardTierDTO['box'] => {
    const found = activeBoxes.find((b) => rarities.includes(b.rarity));
    return found
      ? { boxId: found._id, name: found.name, rarity: found.rarity, color: RARITY_COLOR_MAP[found.rarity] ?? fb.color }
      : fb;
  };
  return {
    top1: { ...DEFAULT_QUIZ_WEEKLY_REWARDS.top1, box: pickBox(['epic', 'legendary', 'legend'], DEFAULT_QUIZ_WEEKLY_REWARDS.top1.box) },
    top2: { ...DEFAULT_QUIZ_WEEKLY_REWARDS.top2, box: pickBox(['rare'], DEFAULT_QUIZ_WEEKLY_REWARDS.top2.box) },
    top3: { ...DEFAULT_QUIZ_WEEKLY_REWARDS.top3, box: pickBox(['common', 'normal'], DEFAULT_QUIZ_WEEKLY_REWARDS.top3.box) },
  };
}

const clampRewardNum = (raw: string, max: number): number => {
  const num = Number(raw.trim());
  if (raw.trim() === '' || !Number.isFinite(num)) return 0;
  return Math.min(max, Math.max(0, Math.round(num)));
};

/**
 * Editable Top 1-2-3 MysteryBox & currency rewards section for QuizEventModal.
 */
export const QuizWeeklyRewardsFields: React.FC<QuizWeeklyRewardsFieldsProps> = ({
  weeklyRewards,
  mysteryBoxes,
  onChange,
}) => {
  const [rawDrafts, setRawDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!weeklyRewards) setRawDrafts({});
  }, [weeklyRewards]);

  if (!weeklyRewards) {
    return (
      <div style={{ padding: 12, borderRadius: 8, border: '1px dashed var(--card-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          🏆 Sự kiện chưa gắn phần thưởng Rương Top 1–2–3 tuần
        </span>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange(buildInitialRewards(mysteryBoxes))}>
          + Cấu hình Rương Top 1–2–3
        </button>
      </div>
    );
  }

  const updateTier = (key: keyof QuizWeeklyRewardsDTO, updater: (prev: QuizWeeklyRewardTierDTO) => QuizWeeklyRewardTierDTO) => {
    onChange({ ...weeklyRewards, [key]: updater(weeklyRewards[key]) });
  };

  return (
    <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--card-border)', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 13 }}>🏆 Phần thưởng Rương Top 1–2–3 Tuần</strong>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange(null)}>
          Bỏ thưởng Top 3
        </button>
      </div>

      {TIER_META.map(({ key, label, accent }) => {
        const tier = weeklyRewards[key];
        const selectedBoxId = tier.box.boxId ?? '';
        const boxInList = mysteryBoxes.some((b) => b._id === selectedBoxId);

        return (
          <div
            key={key}
            style={{
              padding: 10, borderRadius: 8, background: '#fff',
              border: '1px solid var(--card-border)', borderLeft: `4px solid ${accent}`,
              display: 'flex', flexDirection: 'column', gap: 8,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700 }}>{label}</div>
            <select
              value={boxInList ? selectedBoxId : ''}
              onChange={(e) => {
                const chosen = mysteryBoxes.find((b) => b._id === e.target.value);
                if (!chosen) return;
                updateTier(key, (prev) => ({
                  ...prev,
                  box: { boxId: chosen._id, name: chosen.name, rarity: chosen.rarity, color: RARITY_COLOR_MAP[chosen.rarity] ?? '#94A3B8' },
                }));
              }}
              style={{ padding: '6px 10px', fontSize: 13 }}
            >
              {!boxInList && <option value="">{tier.box.name} ({tier.box.rarity}) — mặc định</option>}
              {mysteryBoxes.map((b) => (
                <option key={b._id} value={b._id}>{b.name} ({b.rarity}){b.isActive ? '' : ' [Ẩn]'}</option>
              ))}
            </select>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {NUMERIC_FIELDS.map(({ field, label: fieldLabel, max }) => {
                const draftKey = `${key}.${field}`;
                return (
                  <label key={field} style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {fieldLabel}
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={rawDrafts[draftKey] ?? String(tier[field])}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setRawDrafts((prev) => ({ ...prev, [draftKey]: raw }));
                        updateTier(key, (p) => ({ ...p, [field]: clampRewardNum(raw, max) }));
                      }}
                      onBlur={() => {
                        setRawDrafts((prev) => {
                          const next = { ...prev };
                          delete next[draftKey];
                          return next;
                        });
                      }}
                      style={{ padding: '5px 8px', fontSize: 13 }}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default QuizWeeklyRewardsFields;
