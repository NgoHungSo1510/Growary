import React, { useEffect, useState } from 'react';
import { QuizStreakMilestoneDTO, QuizStreakRewardConfigDTO } from '@shared';
import { quizService } from '../../services/quizService';

interface MilestoneRowDraft {
  id: string;
  streak: string;
  bonusCoins: string;
}

const DEFAULT_CFG: QuizStreakRewardConfigDTO = {
  enabled: true,
  milestones: [
    { streak: 3, bonusCoins: 30 },
    { streak: 5, bonusCoins: 50 },
    { streak: 10, bonusCoins: 100 },
    { streak: 15, bonusCoins: 150 },
    { streak: 20, bonusCoins: 200 },
  ],
  perfectTickets: 1,
  perfectXpBonus: 100,
  speedBonusCoins: 10,
};

let rowSeq = 1;
const toRows = (items: QuizStreakMilestoneDTO[]): MilestoneRowDraft[] =>
  items.map((m) => ({ id: `m_${rowSeq++}`, streak: String(m.streak), bonusCoins: String(m.bonusCoins) }));

const parseIntStrict = (raw: string): number | null => {
  const s = raw.trim();
  if (!s || !/^-?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
};

function validateDraft(
  enabled: boolean,
  rows: MilestoneRowDraft[],
  perfectTickets: string,
  perfectXpBonus: string,
  speedBonusCoins: string
): { payload?: QuizStreakRewardConfigDTO; error?: string } {
  const milestones: QuizStreakMilestoneDTO[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    const streak = parseIntStrict(row.streak);
    const bonusCoins = parseIntStrict(row.bonusCoins);
    if (streak === null || streak < 2 || streak > 100) return { error: 'Mốc streak phải là số nguyên từ 2 đến 100.' };
    if (bonusCoins === null || bonusCoins < 0 || bonusCoins > 10000) return { error: 'Xu thưởng mốc streak phải từ 0 đến 10.000.' };
    if (seen.has(streak)) return { error: `Mốc streak ${streak} bị trùng nhau.` };
    seen.add(streak);
    milestones.push({ streak, bonusCoins });
  }
  const tickets = parseIntStrict(perfectTickets);
  const xp = parseIntStrict(perfectXpBonus);
  const speed = parseIntStrict(speedBonusCoins);
  if (tickets === null || tickets < 0 || tickets > 10) return { error: 'Vé Gacha hoàn hảo phải là số nguyên từ 0 đến 10.' };
  if (xp === null || xp < 0 || xp > 5000) return { error: 'EXP hoàn hảo phải là số nguyên từ 0 đến 5.000.' };
  if (speed === null || speed < 0 || speed > 500) return { error: 'Xu trả lời nhanh phải là số nguyên từ 0 đến 500.' };
  milestones.sort((a, b) => a.streak - b.streak);
  return { payload: { enabled, milestones, perfectTickets: tickets, perfectXpBonus: xp, speedBonusCoins: speed } };
}

/**
 * Self-contained Admin panel for configuring Quiz streak coin milestones
 * and perfect-run Gacha ticket / XP / speed bonus anti-inflation controls.
 */
export const QuizStreakConfigPanel: React.FC = () => {
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(DEFAULT_CFG.enabled);
  const [rows, setRows] = useState<MilestoneRowDraft[]>(() => toRows(DEFAULT_CFG.milestones));
  const [perfectTickets, setPerfectTickets] = useState(String(DEFAULT_CFG.perfectTickets));
  const [perfectXpBonus, setPerfectXpBonus] = useState(String(DEFAULT_CFG.perfectXpBonus));
  const [speedBonusCoins, setSpeedBonusCoins] = useState(String(DEFAULT_CFG.speedBonusCoins));
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const applyConfig = (cfg: QuizStreakRewardConfigDTO) => {
    setEnabled(cfg.enabled);
    setRows(toRows(cfg.milestones));
    setPerfectTickets(String(cfg.perfectTickets));
    setPerfectXpBonus(String(cfg.perfectXpBonus));
    setSpeedBonusCoins(String(cfg.speedBonusCoins));
  };

  useEffect(() => {
    let active = true;
    quizService.getStreakConfig()
      .then((res) => { if (active && res?.config) applyConfig(res.config); })
      .catch(() => { if (active) setFeedback({ type: 'error', text: 'Không thể tải cấu hình thưởng Streak, đang hiển thị mặc định.' }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleAddMilestone = () => {
    if (rows.length >= 20) return setFeedback({ type: 'error', text: 'Tối đa 20 mốc streak.' });
    const used = new Set(rows.map((r) => parseIntStrict(r.streak)).filter((n): n is number => n !== null));
    const maxStreak = used.size > 0 ? Math.max(...Array.from(used)) : 0;
    let next = Math.min(100, Math.max(2, maxStreak > 0 ? maxStreak + 5 : 3));
    while (used.has(next) && next < 100) next += 1;
    while (used.has(next) && next > 2) next -= 1;
    setRows((prev) => [...prev, { id: `m_${rowSeq++}`, streak: String(next), bonusCoins: String(next * 10) }]);
    setFeedback(null);
  };

  const handleSave = async () => {
    setFeedback(null);
    const { payload, error } = validateDraft(enabled, rows, perfectTickets, perfectXpBonus, speedBonusCoins);
    if (error || !payload) return setFeedback({ type: 'error', text: error ?? 'Dữ liệu không hợp lệ.' });
    try {
      setSaving(true);
      const res = await quizService.updateStreakConfig(payload);
      applyConfig(res.config);
      setFeedback({ type: 'success', text: res.message || 'Đã lưu cấu hình thưởng Streak & Hoàn hảo.' });
    } catch (err: unknown) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Lưu cấu hình thất bại.' });
    } finally {
      setSaving(false);
    }
  };

  const disabled = loading || saving;

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card__body" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={enabled} disabled={disabled} onChange={(e) => setEnabled(e.target.checked)} style={{ width: 16, height: 16 }} />
            <span>🔥 Bật thưởng Streak liên tiếp</span>
            <span className={`badge badge--${enabled ? 'success' : 'warning'}`}>{enabled ? `${rows.length} mốc` : 'Đang tắt'}</span>
          </label>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setExpanded((p) => !p)}>
            {expanded ? '▲ Thu gọn' : '▼ Mở rộng cấu hình'}
          </button>
        </div>

        {expanded && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Mốc Streak (câu đúng ➔ Xu):</span>
              {rows.map((row) => (
                <div key={row.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-secondary, #F8FAFC)' }}>
                  <input
                    type="number" min={2} max={100} aria-label="Mốc streak" value={row.streak} disabled={disabled || !enabled}
                    onChange={(e) => setRows((p) => p.map((r) => (r.id === row.id ? { ...r, streak: e.target.value } : r)))}
                    style={{ width: 52, padding: '3px 5px', fontSize: 12 }}
                  />
                  <span style={{ fontSize: 12 }}>➔</span>
                  <input
                    type="number" min={0} max={10000} aria-label="Xu thưởng mốc" value={row.bonusCoins} disabled={disabled || !enabled}
                    onChange={(e) => setRows((p) => p.map((r) => (r.id === row.id ? { ...r, bonusCoins: e.target.value } : r)))}
                    style={{ width: 64, padding: '3px 5px', fontSize: 12 }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Xu</span>
                  <button
                    type="button" className="btn btn--sm" disabled={disabled} title="Xóa mốc"
                    onClick={() => { setRows((p) => p.filter((r) => r.id !== row.id)); setFeedback(null); }}
                    style={{ padding: '2px 6px', fontSize: 11, color: '#DC2626', background: 'transparent' }}
                  >
                    ✕ Xóa
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn--secondary btn--sm" disabled={disabled || rows.length >= 20} onClick={handleAddMilestone}>
                + Thêm mốc
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>🎫 Vé Gacha hoàn hảo (0..10):</span>
                <input type="number" min={0} max={10} value={perfectTickets} disabled={disabled} onChange={(e) => setPerfectTickets(e.target.value)} style={{ width: 58, padding: '4px 6px', fontSize: 12 }} />
                <span style={{ fontSize: 11, fontStyle: 'italic' }}>(0 = tắt thưởng vé chống lạm phát)</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>⭐ EXP hoàn hảo (0..5000):</span>
                <input type="number" min={0} max={5000} value={perfectXpBonus} disabled={disabled} onChange={(e) => setPerfectXpBonus(e.target.value)} style={{ width: 72, padding: '4px 6px', fontSize: 12 }} />
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>⚡ Xu trả lời nhanh (0..500):</span>
                <input type="number" min={0} max={500} value={speedBonusCoins} disabled={disabled} onChange={(e) => setSpeedBonusCoins(e.target.value)} style={{ width: 64, padding: '4px 6px', fontSize: 12 }} />
              </label>
              <button type="button" className="btn btn--primary btn--sm" disabled={disabled} onClick={() => void handleSave()}>
                {saving ? '⏳ Đang lưu...' : '💾 Lưu cấu hình'}
              </button>
            </div>

            {feedback && (
              <div style={{ padding: '8px 12px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: feedback.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)', color: feedback.type === 'error' ? '#991B1B' : '#065F46' }}>
                {feedback.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuizStreakConfigPanel;
