import React, { useEffect, useState } from 'react';
import type {
    AvatarFrameAnimationType, AvatarFrameDTO, AvatarFrameRarity, AvatarFrameSourcePool, AvatarFrameVisualMode,
} from '@shared';
import { avatarFrameAdminService, CreateAvatarFramePayload } from '../../services/avatarFrameAdminService';
import { AvatarFrameCirclePreview } from './AvatarFrameCirclePreview';

interface AvatarFrameModalProps {
    isOpen: boolean;
    editFrame: AvatarFrameDTO | null;
    boxes: Array<{ _id: string; name: string; rarity: string }>;
    onClose: () => void;
    onSaved: () => void;
}

interface FrameFormState {
    frameId: string; name: string; description: string; rarity: AvatarFrameRarity;
    sourcePool: AvatarFrameSourcePool; visualMode: AvatarFrameVisualMode; colors: string[];
    animationType: AvatarFrameAnimationType; badgeIcon: string; themeTag: string;
    exclusiveBoxId: string; isActive: boolean; order: number;
}

const DEFAULT_COLORS = ['#10B981', '#F59E0B', '#6366F1', '#EC4899'];
const INPUT_CSS: React.CSSProperties = { width: '100%', padding: 8, borderRadius: 6, border: '1px solid #334155', background: '#0F172A', color: '#FFF' };
const LABEL_CSS: React.CSSProperties = { display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 4 };

const buildInitialState = (f: AvatarFrameDTO | null): FrameFormState => ({
    frameId: f?.frameId ?? '', name: f?.name ?? '', description: f?.description ?? '',
    rarity: f?.rarity ?? 'common', sourcePool: f?.sourcePool ?? 'event',
    visualMode: f?.visualMode ?? 'solid', colors: f?.colors?.length ? [...f.colors] : ['#10B981'],
    animationType: f?.animationType ?? 'none', badgeIcon: f?.badgeIcon ?? '',
    themeTag: f?.themeTag ?? '', exclusiveBoxId: f?.sourcePool === 'chest' ? (f.exclusiveBoxId ?? '') : '',
    isActive: f?.isActive ?? true, order: f?.order ?? 0,
});

export const AvatarFrameModal: React.FC<AvatarFrameModalProps> = ({ isOpen, editFrame, boxes, onClose, onSaved }) => {
    const [form, setForm] = useState<FrameFormState>(() => buildInitialState(editFrame));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (isOpen) { setForm(buildInitialState(editFrame)); setError(''); }
    }, [editFrame, isOpen]);

    if (!isOpen) return null;

    const ensureMinColors = (mode: AvatarFrameVisualMode, rarity: AvatarFrameRarity, curr: string[]): string[] => {
        const min = mode === 'themed' ? 3 : mode === 'split' || rarity === 'rare' ? 2 : 1;
        const next = [...curr];
        while (next.length < min) next.push(DEFAULT_COLORS[next.length % DEFAULT_COLORS.length]);
        return next;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const normalizedColors = form.colors.map((c) => c.trim()).filter(Boolean);
        if (!editFrame && !/^[a-zA-Z0-9_-]{3,80}$/.test(form.frameId.trim())) {
            setError('Mã khung (frameId) cần 3–80 ký tự chữ, số, _ hoặc -.');
            return;
        }
        if (form.name.trim().length < 2) { setError('Tên khung phải có ít nhất 2 ký tự.'); return; }
        setSaving(true);
        try {
            const base = {
                name: form.name.trim(), description: form.description.trim(), rarity: form.rarity,
                sourcePool: form.sourcePool, visualMode: form.visualMode, colors: normalizedColors,
                animationType: form.visualMode === 'animated' ? form.animationType : 'none',
                isActive: form.isActive, order: Number(form.order) || 0,
            };
            if (editFrame?._id) {
                await avatarFrameAdminService.updateFrame(editFrame._id, {
                    ...base,
                    badgeIcon: form.badgeIcon.trim() || null,
                    themeTag: form.themeTag.trim() || null,
                    exclusiveBoxId: form.sourcePool === 'chest' ? (form.exclusiveBoxId || null) : null,
                });
            } else {
                const payload: CreateAvatarFramePayload = {
                    frameId: form.frameId.trim(), ...base,
                    badgeIcon: form.badgeIcon.trim() || undefined,
                    themeTag: form.themeTag.trim() || undefined,
                    ...(form.sourcePool === 'chest' && form.exclusiveBoxId ? { exclusiveBoxId: form.exclusiveBoxId } : {}),
                };
                await avatarFrameAdminService.createFrame(payload);
            }
            onSaved();
            onClose();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Không thể lưu khung avatar');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
            <form onSubmit={(e) => void handleSubmit(e)} style={{ background: '#1E293B', color: '#FFF', borderRadius: 12, width: 620, maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3 style={{ margin: 0 }}>{editFrame ? '✏️ Sửa Khung Avatar' : '🖼️ Tạo Khung Avatar Mới'}</h3>
                    <AvatarFrameCirclePreview visualMode={form.visualMode} colors={form.colors} animationType={form.animationType} badgeIcon={form.badgeIcon || undefined} size={60} />
                </div>
                {error && <div style={{ background: '#7F1D1D', color: '#FECACA', padding: '8px 12px', borderRadius: 6, marginBottom: 12, fontSize: 13 }}>❌ {error}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                        <label style={LABEL_CSS}>Mã khung (frameId)</label>
                        <input style={INPUT_CSS} value={form.frameId} disabled={Boolean(editFrame)} placeholder="VD: frame_event_tet_2027" onChange={(e) => setForm({ ...form, frameId: e.target.value })} />
                    </div>
                    <div>
                        <label style={LABEL_CSS}>Tên hiển thị</label>
                        <input style={INPUT_CSS} value={form.name} placeholder="VD: Hào Khí Hoa Mai" onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div>
                        <label style={LABEL_CSS}>Nguồn (sourcePool)</label>
                        <select style={INPUT_CSS} value={form.sourcePool} onChange={(e) => {
                            const sourcePool = e.target.value as AvatarFrameSourcePool;
                            setForm((p) => ({ ...p, sourcePool, exclusiveBoxId: sourcePool === 'chest' ? p.exclusiveBoxId : '' }));
                        }}>
                            <option value="chest">Khung Rương (chest)</option>
                            <option value="gacha">Khung Vòng Quay (gacha)</option>
                            <option value="event">Khung Sự Kiện (event)</option>
                            <option value="season_pass">Sổ Sứ Mệnh (season_pass)</option>
                            <option value="vip">👑 Hạng Thương Gia (vip)</option>
                        </select>
                    </div>
                    <div>
                        <label style={LABEL_CSS}>Độ hiếm (rarity)</label>
                        <select style={INPUT_CSS} value={form.rarity} onChange={(e) => {
                            const rarity = e.target.value as AvatarFrameRarity;
                            setForm((p) => ({ ...p, rarity, colors: ensureMinColors(p.visualMode, rarity, p.colors) }));
                        }}>
                            <option value="common">Common (Thường)</option>
                            <option value="rare">Rare (Hiếm)</option>
                            <option value="epic">Epic (Sử Thi)</option>
                            <option value="legend">Legend (Huyền Thoại)</option>
                        </select>
                    </div>
                    <div>
                        <label style={LABEL_CSS}>Kiểu viền (visualMode)</label>
                        <select style={INPUT_CSS} value={form.visualMode} onChange={(e) => {
                            const visualMode = e.target.value as AvatarFrameVisualMode;
                            setForm((p) => ({
                                ...p, visualMode,
                                animationType: visualMode === 'animated' ? (p.animationType === 'none' ? 'spin' : p.animationType) : 'none',
                                colors: ensureMinColors(visualMode, p.rarity, p.colors),
                            }));
                        }}>
                            <option value="solid">Solid (1 màu)</option>
                            <option value="split">Split (2 nửa đối lập)</option>
                            <option value="themed">Themed (Đa sắc + Huy hiệu)</option>
                            <option value="animated">Animated (Chuyển động)</option>
                        </select>
                    </div>
                    <div>
                        <label style={LABEL_CSS}>Hiệu ứng động (animationType)</label>
                        <select style={INPUT_CSS} value={form.animationType} disabled={form.visualMode !== 'animated'} onChange={(e) => setForm({ ...form, animationType: e.target.value as AvatarFrameAnimationType })}>
                            <option value="none">Không (none)</option>
                            <option value="spin">Xoay tròn (spin)</option>
                            <option value="pulse">Nhịp đập (pulse)</option>
                            <option value="shimmer">Ánh kim (shimmer)</option>
                        </select>
                    </div>
                </div>
                <div style={{ marginTop: 10 }}>
                    <label style={LABEL_CSS}>Mô tả khung</label>
                    <input style={INPUT_CSS} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả nguồn gốc hoặc ý nghĩa..." />
                </div>
                <div style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <label style={{ ...LABEL_CSS, marginBottom: 0 }}>Bảng màu HEX ({form.colors.length}/6)</label>
                        {form.colors.length < 6 && (
                            <button type="button" onClick={() => setForm((p) => ({ ...p, colors: [...p.colors, DEFAULT_COLORS[p.colors.length % 4]] }))} style={{ background: '#334155', color: '#E2E8F0', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>+ Thêm màu</button>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {form.colors.map((c, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#0F172A', padding: '4px 6px', borderRadius: 6, border: '1px solid #334155' }}>
                                <input type="color" value={/^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#6366F1'} onChange={(e) => {
                                    const next = [...form.colors]; next[idx] = e.target.value.toUpperCase(); setForm({ ...form, colors: next });
                                }} style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'transparent' }} />
                                <input value={c} onChange={(e) => {
                                    const next = [...form.colors]; next[idx] = e.target.value; setForm({ ...form, colors: next });
                                }} style={{ width: 78, padding: '2px 4px', background: 'transparent', border: 'none', color: '#FFF', fontSize: 12 }} />
                                {form.colors.length > 1 && <button type="button" onClick={() => setForm((p) => ({ ...p, colors: p.colors.filter((_, i) => i !== idx) }))} style={{ background: 'transparent', color: '#F87171', fontSize: 12 }}>✕</button>}
                            </div>
                        ))}
                    </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px', gap: 10, marginTop: 10 }}>
                    <div><label style={LABEL_CSS}>Badge Icon</label><input style={INPUT_CSS} value={form.badgeIcon} placeholder="👑 / 🔥" onChange={(e) => setForm({ ...form, badgeIcon: e.target.value })} /></div>
                    <div><label style={LABEL_CSS}>Theme Tag</label><input style={INPUT_CSS} value={form.themeTag} placeholder="lunar_new_year" onChange={(e) => setForm({ ...form, themeTag: e.target.value })} /></div>
                    <div><label style={LABEL_CSS}>Thứ tự</label><input type="number" style={INPUT_CSS} value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></div>
                </div>
                {form.sourcePool === 'chest' && (
                    <div style={{ marginTop: 10 }}>
                        <label style={LABEL_CSS}>Gắn Rương Bí Ẩn độc quyền (tùy chọn)</label>
                        <select style={INPUT_CSS} value={form.exclusiveBoxId} onChange={(e) => setForm({ ...form, exclusiveBoxId: e.target.value })}>
                            <option value="">-- Không gắn Rương --</option>
                            {boxes.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.rarity})</option>)}
                        </select>
                    </div>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Đang kích hoạt (isActive)
                </label>
                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                    <button type="submit" disabled={saving} style={{ flex: 1, padding: '10px 0', background: saving ? '#475569' : '#3B82F6', color: '#FFF', borderRadius: 6, fontWeight: 700 }}>{saving ? '⏳ Đang lưu...' : editFrame ? 'Lưu Thay Đổi' : 'Tạo Khung Mới'}</button>
                    <button type="button" disabled={saving} onClick={onClose} style={{ flex: 1, padding: '10px 0', background: '#64748B', color: '#FFF', borderRadius: 6, fontWeight: 700 }}>Huỷ</button>
                </div>
            </form>
        </div>
    );
};
