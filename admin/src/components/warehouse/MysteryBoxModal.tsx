import React, { useState, useEffect } from 'react';
import type { AvatarFrameDTO } from '@shared';
import { adminApi } from '../../services/api';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';

interface BoxRewardInput {
    specialItem: string | { _id?: string };
    rewardForm: 'full' | 'fragment';
    amount: number;
    probability: number;
}

interface MysteryBoxInitialData {
    name?: string;
    description?: string;
    itemType?: string;
    rarity?: string;
    bonusDropChance?: number;
    isActive?: boolean;
    imageUrl?: string;
    rewards?: BoxRewardInput[];
    frameDrop?: { frameId?: string; dropChance?: number } | null;
}

interface SpecialItemOption {
    _id: string;
    name: string;
}

interface MysteryBoxModalProps {
    isOpen: boolean;
    editBoxId: string | null;
    initialData: MysteryBoxInitialData | null;
    items: SpecialItemOption[];
    onClose: () => void;
    onSaveSuccess: () => void;
}

const DEFAULT_DROP_BY_RARITY: Record<string, number> = {
    common: 8,
    rare: 14,
    epic: 22,
    legendary: 35,
};

const INPUT_STYLE: React.CSSProperties = {
    padding: 8,
    width: '100%',
    borderRadius: 4,
    border: '1px solid #334155',
    background: '#0F172A',
    color: '#FFF',
};

const LABEL_STYLE: React.CSSProperties = { display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 4 };

const createEmptyForm = () => ({
    name: '',
    description: '',
    itemType: '',
    rarity: 'common',
    bonusDropChance: 0,
    isActive: true,
    imageUrl: '',
    frameId: '',
    frameDropChance: 8,
    rewards: [] as { specialItem: string; rewardForm: 'full' | 'fragment'; amount: number; probability: number }[],
});

function getErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof Error && err.message) return err.message;
    return fallback;
}

export const MysteryBoxModal: React.FC<MysteryBoxModalProps> = ({
    isOpen,
    editBoxId,
    initialData,
    items,
    onClose,
    onSaveSuccess,
}) => {
    const [boxForm, setBoxForm] = useState(createEmptyForm);
    const [chestFrames, setChestFrames] = useState<AvatarFrameDTO[]>([]);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        avatarFrameAdminService
            .listFrames({ sourcePool: 'chest' })
            .then((res) => { if (!cancelled) setChestFrames(res.frames || []); })
            .catch(() => { if (!cancelled) setChestFrames([]); });
        return () => { cancelled = true; };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        if (initialData) {
            const rarity = initialData.rarity || 'common';
            setBoxForm({
                name: initialData.name || '',
                description: initialData.description || '',
                itemType: initialData.itemType || '',
                rarity,
                bonusDropChance: initialData.bonusDropChance || 0,
                isActive: initialData.isActive ?? true,
                imageUrl: initialData.imageUrl || '',
                frameId: initialData.frameDrop?.frameId || '',
                frameDropChance: initialData.frameDrop?.dropChance ?? (DEFAULT_DROP_BY_RARITY[rarity] || 8),
                rewards: initialData.rewards?.map((r) => ({
                    specialItem: typeof r.specialItem === 'object' ? r.specialItem?._id || '' : r.specialItem || '',
                    rewardForm: r.rewardForm || 'full',
                    amount: r.amount || 1,
                    probability: r.probability || 10,
                })) || [],
            });
        } else {
            setBoxForm(createEmptyForm());
        }
    }, [initialData, isOpen]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
            const base64 = reader.result as string;
            setUploading(true);
            try {
                const res = await adminApi.uploadImage(base64);
                setBoxForm((prev) => ({ ...prev, imageUrl: res.url }));
            } catch (err: unknown) {
                alert('Lỗi upload ảnh: ' + getErrorMessage(err, 'Không thể upload'));
            } finally {
                setUploading(false);
            }
        };
        reader.readAsDataURL(file);
    };

    if (!isOpen) return null;

    const handleSaveBox = async () => {
        if (saving) return;
        const { frameId, frameDropChance, ...rest } = boxForm;
        const payload = {
            ...rest,
            frameDrop: frameId ? { frameId, dropChance: Number(frameDropChance) || 0 } : null,
        };
        setSaving(true);
        try {
            if (editBoxId) {
                await adminApi.updateMysteryBox(editBoxId, payload);
                alert('Cập nhật Box thành công!');
            } else {
                await adminApi.createMysteryBox(payload);
                alert('Tạo Box thành công!');
            }
            onClose();
            onSaveSuccess();
        } catch (error: unknown) {
            alert('Lỗi: ' + getErrorMessage(error, 'Không thể lưu Box'));
        } finally {
            setSaving(false);
        }
    };

    const selectedFrame = chestFrames.find((f) => f.frameId === boxForm.frameId);

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, overflowY: 'auto', padding: 20 }}>
            <div style={{ background: '#1E293B', padding: 24, borderRadius: 12, width: 620, color: '#FFF', maxHeight: '90vh', overflowY: 'auto' }}>
                <h3>{editBoxId ? 'Sửa Box Đặc Biệt' : 'Tạo Box Đặc Biệt'}</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
                    <div style={{ display: 'flex', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                            <label style={LABEL_STYLE}>Tên Box</label>
                            <input placeholder="VD: Hộp Quà Tân Thủ" value={boxForm.name} onChange={(e) => setBoxForm({ ...boxForm, name: e.target.value })} style={INPUT_STYLE} />
                        </div>
                        <div style={{ flex: 1 }}>
                            <label style={LABEL_STYLE}>Loại Box (Code ID)</label>
                            <input placeholder="VD: starter_box_1" value={boxForm.itemType} onChange={(e) => setBoxForm({ ...boxForm, itemType: e.target.value })} style={INPUT_STYLE} />
                        </div>
                    </div>

                    <div>
                        <label style={LABEL_STYLE}>Mô tả Box</label>
                        <input placeholder="Nhập mô tả..." value={boxForm.description} onChange={(e) => setBoxForm({ ...boxForm, description: e.target.value })} style={INPUT_STYLE} />
                    </div>

                    <div style={{ display: 'flex', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                            <label style={LABEL_STYLE}>Phẩm chất Box</label>
                            <select value={boxForm.rarity} onChange={(e) => setBoxForm({ ...boxForm, rarity: e.target.value })} style={INPUT_STYLE}>
                                <option value="common">Thường (Common)</option>
                                <option value="rare">Hiếm (Rare)</option>
                                <option value="epic">Sử Thi (Epic)</option>
                                <option value="legendary">Huyền Thoại (Legendary)</option>
                            </select>
                        </div>
                        <div style={{ flex: 1 }}>
                            <label style={LABEL_STYLE}>Tỉ lệ rơi thêm đồ (Bonus %)</label>
                            <input type="number" min="0" max="100" value={boxForm.bonusDropChance} onChange={(e) => setBoxForm({ ...boxForm, bonusDropChance: Number(e.target.value) })} style={INPUT_STYLE} />
                        </div>
                    </div>

                    <div style={{ background: '#0F172A', padding: 12, borderRadius: 8, border: '1px solid #334155' }}>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                            <div style={{ flex: 2 }}>
                                <label style={LABEL_STYLE}>Khung Avatar Độc Quyền (Pool Rương 1-1)</label>
                                <select
                                    value={boxForm.frameId}
                                    onChange={(e) => {
                                        const nextId = e.target.value;
                                        setBoxForm((prev) => ({
                                            ...prev,
                                            frameId: nextId,
                                            frameDropChance: nextId && !prev.frameId ? (DEFAULT_DROP_BY_RARITY[prev.rarity] || 8) : prev.frameDropChance,
                                        }));
                                    }}
                                    style={INPUT_STYLE}
                                >
                                    <option value="">-- Không gắn khung --</option>
                                    {chestFrames.map((f) => {
                                        const takenByOther = Boolean(f.exclusiveBoxId && f.exclusiveBoxId !== editBoxId);
                                        return (
                                            <option key={f.frameId} value={f.frameId} disabled={takenByOther}>
                                                {f.name} ({f.rarity}){takenByOther ? ` — Đã gắn: ${f.exclusiveBoxName || 'Rương khác'}` : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>
                            <div style={{ width: 130 }}>
                                <label style={LABEL_STYLE}>Tỉ lệ rơi khung (%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.5"
                                    disabled={!boxForm.frameId}
                                    value={boxForm.frameDropChance}
                                    onChange={(e) => setBoxForm({ ...boxForm, frameDropChance: Number(e.target.value) })}
                                    style={{ ...INPUT_STYLE, opacity: boxForm.frameId ? 1 : 0.5 }}
                                />
                            </div>
                        </div>
                        {selectedFrame && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 11, color: '#CBD5E1' }}>
                                <span>Màu khung:</span>
                                {selectedFrame.colors.map((c, idx) => (
                                    <span key={`${c}-${idx}`} style={{ width: 14, height: 14, borderRadius: 999, background: c, border: '1px solid #475569', display: 'inline-block' }} />
                                ))}
                                <span>{selectedFrame.badgeIcon || ''} ({selectedFrame.frameId})</span>
                            </div>
                        )}
                    </div>

                    <div>
                        <label style={LABEL_STYLE}>Ảnh Hộp Quà</label>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <input placeholder="Link https:// hoặc tải lên từ PC..." value={boxForm.imageUrl} onChange={(e) => setBoxForm({ ...boxForm, imageUrl: e.target.value })} style={{ ...INPUT_STYLE, flex: 1 }} />
                            <label style={{ padding: '8px 12px', borderRadius: 4, background: '#38BDF8', color: '#0F172A', fontSize: 12, fontWeight: 'bold', cursor: uploading ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>
                                {uploading ? '⏳...' : '📁 Từ PC'}
                                <input type="file" accept="image/*" disabled={uploading} onChange={handleFileUpload} style={{ display: 'none' }} />
                            </label>
                        </div>
                        {boxForm.imageUrl && (
                            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <img src={boxForm.imageUrl} alt="box-preview" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '1px solid #475569' }} />
                                <span style={{ fontSize: 11, color: '#38BDF8' }}>✓ Xem trước ảnh</span>
                            </div>
                        )}
                    </div>

                    <hr style={{ borderColor: '#334155', margin: '12px 0' }} />

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h4 style={{ margin: 0, color: '#38BDF8' }}>Danh Sách Phần Thưởng (Pool)</h4>
                        <button
                            onClick={() => setBoxForm({ ...boxForm, rewards: [...boxForm.rewards, { specialItem: items[0]?._id || '', rewardForm: 'full', amount: 1, probability: 10 }] })}
                            style={{ background: '#38BDF8', color: '#0F172A', padding: '4px 12px', borderRadius: 4, border: 'none', fontWeight: 'bold' }}
                        >
                            + Thêm quà
                        </button>
                    </div>

                    {boxForm.rewards.map((r, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, background: '#0F172A', padding: 12, borderRadius: 8, alignItems: 'center' }}>
                            <div style={{ flex: 2 }}>
                                <label style={{ fontSize: 10, color: '#94A3B8' }}>Vật phẩm</label>
                                <select value={r.specialItem} onChange={(e) => { const nr = [...boxForm.rewards]; nr[i].specialItem = e.target.value; setBoxForm({ ...boxForm, rewards: nr }); }} style={{ width: '100%', padding: 4 }}>
                                    <option value="" disabled>Chọn vật phẩm...</option>
                                    {items.map((it) => <option key={it._id} value={it._id}>{it.name}</option>)}
                                </select>
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ fontSize: 10, color: '#94A3B8' }}>Dạng</label>
                                <select value={r.rewardForm} onChange={(e) => { const nr = [...boxForm.rewards]; nr[i].rewardForm = e.target.value === 'fragment' ? 'fragment' : 'full'; setBoxForm({ ...boxForm, rewards: nr }); }} style={{ width: '100%', padding: 4 }}>
                                    <option value="full">Nguyên bản</option>
                                    <option value="fragment">Dạng Mảnh</option>
                                </select>
                            </div>
                            <div style={{ width: 60 }}>
                                <label style={{ fontSize: 10, color: '#94A3B8' }}>SL</label>
                                <input type="number" min="1" value={r.amount} onChange={(e) => { const nr = [...boxForm.rewards]; nr[i].amount = Number(e.target.value); setBoxForm({ ...boxForm, rewards: nr }); }} style={{ width: '100%', padding: 4 }} />
                            </div>
                            <div style={{ width: 80 }}>
                                <label style={{ fontSize: 10, color: '#94A3B8' }}>Tỷ lệ (%)</label>
                                <input type="number" min="0" max="100" value={r.probability} onChange={(e) => { const nr = [...boxForm.rewards]; nr[i].probability = Number(e.target.value); setBoxForm({ ...boxForm, rewards: nr }); }} style={{ width: '100%', padding: 4 }} />
                            </div>
                            <button onClick={() => setBoxForm({ ...boxForm, rewards: boxForm.rewards.filter((_, idx) => idx !== i) })} style={{ background: 'transparent', border: 'none', color: '#EF4444', fontSize: 16, cursor: 'pointer', marginTop: 12 }}>✕</button>
                        </div>
                    ))}

                    <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                        <button disabled={saving} onClick={handleSaveBox} style={{ flex: 1, padding: '10px 0', background: '#3B82F6', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 'bold', opacity: saving ? 0.65 : 1, cursor: saving ? 'not-allowed' : 'pointer' }}>
                            {saving ? '⏳ Đang lưu...' : 'Lưu Box'}
                        </button>
                        <button disabled={saving} onClick={onClose} style={{ flex: 1, padding: '10px 0', background: '#64748B', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 'bold' }}>Huỷ</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MysteryBoxModal;
