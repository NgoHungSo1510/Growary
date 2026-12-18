import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
    AvatarFrameDTO,
    AvatarFrameRarity,
    QuizWeeklyRewardsDTO,
    WeeklyRewardPoolConfigDTO,
    WeeklyTierPoolConfigDTO,
} from '@shared';
import { weeklyRewardPoolService } from '../../services/weeklyRewardPoolService';
import { gachaAdminService, GachaMysteryBoxOption } from '../../services/gachaAdminService';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';
import { AvatarFrameCirclePreview } from '../warehouse/AvatarFrameCirclePreview';
import {
    BOX_RARITIES,
    FRAME_RARITIES,
    RANGE_FIELDS,
    TIERS,
    TierKey,
    buildNormalizedPoolConfig,
    clampDraftNum,
    readDraftNum,
    validatePoolDraft,
} from './weeklyRewardPoolHelpers';

/**
 * Admin UI tab for configuring the shared two-layer weekly reward pool (Gacha & Quiz Top 1–2–3)
 * and testing reward generation with a non-persistent preview roll.
 */
export const WeeklyRewardPoolTab: React.FC = () => {
    const [config, setConfig] = useState<WeeklyRewardPoolConfigDTO | null>(null);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [boxes, setBoxes] = useState<GachaMysteryBoxOption[]>([]);
    const [eventFrames, setEventFrames] = useState<AvatarFrameDTO[]>([]);
    const [preview, setPreview] = useState<QuizWeeklyRewardsDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [rolling, setRolling] = useState(false);
    const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [cfgRes, boxRes, frameRes] = await Promise.all([
                weeklyRewardPoolService.getConfig(),
                gachaAdminService.getMysteryBoxOptions(),
                avatarFrameAdminService.listFrames({ sourcePool: 'event' }),
            ]);
            setConfig(cfgRes.config);
            setDrafts({});
            setBoxes((boxRes.boxes || []).filter((b) => b.isActive));
            setEventFrames(frameRes.frames || []);
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không thể tải cấu hình Kho Thưởng Tuần' });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAll();
    }, [loadAll]);

    const validationErrors = useMemo(() => validatePoolDraft(config, drafts), [config, drafts]);
    const saturatedFramesCount = useMemo(() => {
        if (!config) return 0;
        const threshold = readDraftNum(drafts, 'ownerAlertThresholdPercent', config.ownerAlertThresholdPercent);
        return eventFrames.filter((f) => f.isActive && (f.ownerPercent ?? 0) >= threshold).length;
    }, [config, drafts, eventFrames]);

    const setDraftOnly = (key: string, raw: string) => setDrafts((prev) => ({ ...prev, [key]: raw }));

    const commitBlur = (key: string, fallback: number, min: number, max: number, integer: boolean, apply: (val: number) => void) => {
        apply(clampDraftNum(drafts[key] ?? String(fallback), fallback, min, max, integer));
        setDrafts((prev) => {
            const copy = { ...prev };
            delete copy[key];
            return copy;
        });
    };

    const updateTier = (key: TierKey, updater: (prev: WeeklyTierPoolConfigDTO) => WeeklyTierPoolConfigDTO) => {
        setConfig((prev) => (prev ? { ...prev, [key]: updater(prev[key]) } : prev));
    };

    const toggleCandidateBox = (key: TierKey, boxId: string) => {
        updateTier(key, (t) => {
            const cur = t.candidateBoxIds ?? [];
            return { ...t, candidateBoxIds: cur.includes(boxId) ? cur.filter((id) => id !== boxId) : [...cur, boxId] };
        });
    };

    const toggleFrameRarity = (key: TierKey, rarity: AvatarFrameRarity) => {
        updateTier(key, (t) => ({
            ...t,
            frameRarities: t.frameRarities.includes(rarity) ? t.frameRarities.filter((r) => r !== rarity) : [...t.frameRarities, rarity],
        }));
    };

    const handleSave = async () => {
        if (!config || validationErrors.length > 0) return;
        setSaving(true);
        setNotice(null);
        try {
            const res = await weeklyRewardPoolService.updateConfig(buildNormalizedPoolConfig(config, drafts));
            setConfig(res.config);
            setDrafts({});
            setNotice({ type: 'success', text: res.message || '✅ Đã lưu cấu hình Kho Thưởng Tuần!' });
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi lưu cấu hình Kho Thưởng Tuần' });
        } finally {
            setSaving(false);
        }
    };

    const handlePreviewRoll = async () => {
        if (!config || validationErrors.length > 0) {
            setNotice({ type: 'error', text: validationErrors[0] || 'Cấu hình chưa hợp lệ để quay thử' });
            return;
        }
        setRolling(true);
        setNotice(null);
        try {
            const res = await weeklyRewardPoolService.previewRoll(buildNormalizedPoolConfig(config, drafts));
            setPreview(res.preview);
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi quay thử Kho Thưởng Tuần' });
        } finally {
            setRolling(false);
        }
    };

    if (loading || !config) {
        return <div className="card"><div className="card__body">⏳ Đang tải cấu hình Kho Thưởng Tuần...</div></div>;
    }

    const thresholdDraft = readDraftNum(drafts, 'ownerAlertThresholdPercent', config.ownerAlertThresholdPercent);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
                <div className="card__body" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: 18 }}>🏆 Kho Thưởng Tuần (Dùng chung Vòng Quay & Quiz)</h2>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                            Lớp 1: Tỉ lệ độ hiếm Rương (%) → Lớp 2: Chọn ngẫu nhiên Rương active + dải Xu/EXP/Vé + Khung Sự Kiện ít người sở hữu nhất.
                        </div>
                        {saturatedFramesCount > 0 && (
                            <div style={{ fontSize: 12, color: '#DC2626', fontWeight: 700, marginTop: 4 }}>
                                ⚠️ Cảnh báo: {saturatedFramesCount}/{eventFrames.length} Khung Sự Kiện đã đạt ngưỡng ≥ {thresholdDraft}% sở hữu!
                            </div>
                        )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <label style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            Ngưỡng cảnh báo (%):
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={drafts['ownerAlertThresholdPercent'] ?? String(config.ownerAlertThresholdPercent)}
                                onChange={(e) => setDraftOnly('ownerAlertThresholdPercent', e.target.value)}
                                onBlur={() => commitBlur('ownerAlertThresholdPercent', config.ownerAlertThresholdPercent, 1, 100, true, (v) => setConfig((p) => (p ? { ...p, ownerAlertThresholdPercent: v } : p)))}
                                style={{ width: 64, padding: '5px 8px', fontSize: 13 }}
                            />
                        </label>
                        <button type="button" className="btn btn--secondary" disabled={rolling || saving || validationErrors.length > 0} onClick={() => void handlePreviewRoll()}>
                            {rolling ? '⏳ Đang quay thử...' : '🎲 Quay thử (Preview Roll)'}
                        </button>
                        <button type="button" className="btn btn--primary" disabled={saving || loading || rolling || validationErrors.length > 0} onClick={() => void handleSave()}>
                            {saving ? '⏳ Đang lưu...' : '💾 Lưu Kho Thưởng'}
                        </button>
                    </div>
                </div>
            </div>

            {notice && (
                <div style={{ padding: '10px 14px', borderRadius: 8, background: notice.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)', color: notice.type === 'error' ? '#991B1B' : '#065F46', fontSize: 13, fontWeight: 600 }}>
                    {notice.text}
                </div>
            )}
            {validationErrors.length > 0 && (
                <div style={{ padding: '10px 14px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 12 }}>
                    {validationErrors.map((err, i) => <div key={i}>• {err}</div>)}
                </div>
            )}

            {preview && (
                <div className="card" style={{ borderLeft: '4px solid var(--info)' }}>
                    <div className="card__body">
                        <strong style={{ fontSize: 14 }}>🎲 Kết quả Quay Thử Tuần (Preview):</strong>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginTop: 10 }}>
                            {TIERS.map(({ key, label, accent }) => {
                                const tier = preview[key];
                                return (
                                    <div key={key} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--card-border)', borderTop: `3px solid ${accent}`, background: '#F8FAFC' }}>
                                        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{label}</div>
                                        <div style={{ fontSize: 13, fontWeight: 600 }}>🎁 {tier.box.name} <span className="badge badge--info">{tier.box.rarity}</span></div>
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>🪙 {tier.coins} Xu • ⭐ {tier.xp} EXP • 🎟️ {tier.tickets} Vé</div>
                                        {tier.frame ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, padding: 6, borderRadius: 6, background: '#FFF' }}>
                                                <AvatarFrameCirclePreview visualMode={tier.frame.visualMode ?? 'solid'} colors={tier.frame.colors ?? ['#6366F1']} animationType={tier.frame.animationType ?? 'none'} badgeIcon={tier.frame.badgeIcon} size={36} />
                                                <div style={{ fontSize: 12 }}><strong>{tier.frame.name}</strong> ({tier.frame.rarity})</div>
                                            </div>
                                        ) : <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>Không rớt khung avatar</div>}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
                {TIERS.map(({ key, label, accent }) => {
                    const tier = config[key];
                    const sum = BOX_RARITIES.reduce((acc, r) => acc + readDraftNum(drafts, `${key}.w.${r.key}`, tier.rarityWeights[r.key]), 0);
                    const sumValid = Math.abs(sum - 100) <= 0.001;
                    return (
                        <div key={key} className="card" style={{ borderTop: `4px solid ${accent}` }}>
                            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <strong style={{ fontSize: 15 }}>{label}</strong>
                                    <span className={`badge ${sumValid ? 'badge--success' : 'badge--danger'}`}>Tổng Rương: {sum}%</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                                    {BOX_RARITIES.map(({ key: rKey, label: rLabel }) => {
                                        const dk = `${key}.w.${rKey}`;
                                        return (
                                            <label key={rKey} style={{ fontSize: 11, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                                {rLabel} (%)
                                                <input type="number" min={0} max={100} value={drafts[dk] ?? String(tier.rarityWeights[rKey])} onChange={(e) => setDraftOnly(dk, e.target.value)} onBlur={() => commitBlur(dk, tier.rarityWeights[rKey], 0, 100, false, (v) => updateTier(key, (t) => ({ ...t, rarityWeights: { ...t.rarityWeights, [rKey]: v } })))} style={{ padding: '5px 6px', fontSize: 12 }} />
                                            </label>
                                        );
                                    })}
                                </div>
                                <div>
                                    <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Rương ứng viên (trống = mọi Rương active đúng độ hiếm):</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 96, overflowY: 'auto' }}>
                                        {boxes.map((b) => {
                                            const checked = (tier.candidateBoxIds ?? []).includes(b._id);
                                            return (
                                                <button key={b._id} type="button" onClick={() => toggleCandidateBox(key, b._id)} style={{ padding: '3px 8px', borderRadius: 999, fontSize: 11, border: '1px solid var(--card-border)', background: checked ? '#2563EB' : '#F1F5F9', color: checked ? '#FFF' : 'var(--text-primary)' }}>
                                                    {checked ? '✓ ' : ''}{b.name} ({b.rarity})
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {RANGE_FIELDS.map(({ field, label: fLabel, maxLimit }) => {
                                        const dkMin = `${key}.${field}.min`;
                                        const dkMax = `${key}.${field}.max`;
                                        return (
                                            <div key={field} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 1fr', gap: 8, alignItems: 'center', fontSize: 12 }}>
                                                <span>{fLabel}</span>
                                                <input type="number" min={0} max={maxLimit} placeholder="Min" value={drafts[dkMin] ?? String(tier[field].min)} onChange={(e) => setDraftOnly(dkMin, e.target.value)} onBlur={() => commitBlur(dkMin, tier[field].min, 0, maxLimit, true, (v) => updateTier(key, (t) => ({ ...t, [field]: { ...t[field], min: v } })))} style={{ padding: '5px 8px', fontSize: 12 }} />
                                                <input type="number" min={0} max={maxLimit} placeholder="Max" value={drafts[dkMax] ?? String(tier[field].max)} onChange={(e) => setDraftOnly(dkMax, e.target.value)} onBlur={() => commitBlur(dkMax, tier[field].max, 0, maxLimit, true, (v) => updateTier(key, (t) => ({ ...t, [field]: { ...t[field], max: v } })))} style={{ padding: '5px 8px', fontSize: 12 }} />
                                            </div>
                                        );
                                    })}
                                </div>
                                <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                                        <strong>🖼️ Tỉ lệ rớt Khung Sự Kiện (%)</strong>
                                        <input type="number" min={0} max={100} value={drafts[`${key}.frameDropChance`] ?? String(tier.frameDropChance)} onChange={(e) => setDraftOnly(`${key}.frameDropChance`, e.target.value)} onBlur={() => commitBlur(`${key}.frameDropChance`, tier.frameDropChance, 0, 100, false, (v) => updateTier(key, (t) => ({ ...t, frameDropChance: v })))} style={{ width: 72, padding: '4px 8px', fontSize: 12 }} />
                                    </div>
                                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                        {FRAME_RARITIES.map(({ key: fr, label: fLabel, color }) => {
                                            const active = tier.frameRarities.includes(fr);
                                            return (
                                                <button key={fr} type="button" onClick={() => toggleFrameRarity(key, fr)} style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, border: `1px solid ${color}`, background: active ? color : '#FFF', color: active ? '#FFF' : color }}>
                                                    {active ? '✓ ' : ''}{fLabel}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default WeeklyRewardPoolTab;
