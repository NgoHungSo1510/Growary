import React, { useEffect, useState } from 'react';
import { AvatarFrameDTO, GachaItemDTO, GachaItemType, GachaRarity } from '@shared';
import {
    gachaAdminService,
    GachaItemPayload,
    GachaMysteryBoxOption,
    GachaRewardOption,
    GachaSpecialItemOption,
} from '../../services/gachaAdminService';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';
import { AvatarFrameCirclePreview } from '../warehouse/AvatarFrameCirclePreview';

interface GachaItemFormModalProps {
    visible: boolean;
    editingItem: GachaItemDTO | null;
    onClose: () => void;
    onSaved: () => void;
}

const resolveRefId = (ref?: string | { _id: string }): string =>
    !ref ? '' : typeof ref === 'string' ? ref : ref._id;

export const GachaItemFormModal: React.FC<GachaItemFormModalProps> = ({
    visible,
    editingItem,
    onClose,
    onSaved,
}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState<GachaItemType>('coins');
    const [value, setValue] = useState(10);
    const [quantity, setQuantity] = useState(1);
    const [rewardId, setRewardId] = useState('');
    const [mysteryBoxId, setMysteryBoxId] = useState('');
    const [specialItemId, setSpecialItemId] = useState('');
    const [rewardForm, setRewardForm] = useState<'full' | 'fragment'>('full');
    const [rarity, setRarity] = useState<GachaRarity>('normal');
    const [probability, setProbability] = useState(0);
    const [tier, setTier] = useState(1);
    const [isTierKey, setIsTierKey] = useState(false);
    const [rewardFrameId, setRewardFrameId] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [rewards, setRewards] = useState<GachaRewardOption[]>([]);
    const [boxes, setBoxes] = useState<GachaMysteryBoxOption[]>([]);
    const [specialItems, setSpecialItems] = useState<GachaSpecialItemOption[]>([]);
    const [frameOptions, setFrameOptions] = useState<AvatarFrameDTO[]>([]);

    useEffect(() => {
        if (!visible) return;
        setErrorMsg('');
        setName(editingItem?.name || '');
        setDescription(editingItem?.description || '');
        setType(editingItem?.type || 'coins');
        setValue(editingItem?.value ?? 10);
        setQuantity(editingItem?.quantity ?? 1);
        setRewardId(resolveRefId(editingItem?.rewardId));
        setMysteryBoxId(resolveRefId(editingItem?.mysteryBoxId));
        setSpecialItemId(resolveRefId(editingItem?.specialItemId));
        setRewardForm(editingItem?.rewardForm || 'full');
        setRarity(editingItem?.rarity || 'normal');
        setProbability(editingItem?.probability ?? 0);
        setTier(editingItem?.tier ?? 1);
        setIsTierKey(editingItem?.isTierKey ?? false);
        setRewardFrameId(editingItem?.rewardFrameId || '');
        setIsActive(editingItem?.isActive ?? true);
    }, [visible, editingItem]);

    useEffect(() => {
        if (!visible) return;
        let cancelled = false;
        if (frameOptions.length === 0) {
            avatarFrameAdminService
                .listFrames()
                .then((res) => {
                    if (cancelled) return;
                    const eligible = (res.frames || []).filter(
                        (f) => f.sourcePool === 'gacha' || f.sourcePool === 'event'
                    );
                    eligible.sort((a, b) => {
                        if (a.sourcePool !== b.sourcePool) return a.sourcePool === 'gacha' ? -1 : 1;
                        return a.order - b.order;
                    });
                    setFrameOptions(eligible);
                })
                .catch(() => {});
        }
        return () => {
            cancelled = true;
        };
    }, [visible, frameOptions.length]);

    useEffect(() => {
        if (!visible) return;
        if (type === 'item' && rewards.length === 0) {
            gachaAdminService.getRewardOptions().then((r) => setRewards(r.rewards || [])).catch(() => {});
        } else if (type === 'mystery_box' && boxes.length === 0) {
            gachaAdminService.getMysteryBoxOptions().then((r) => setBoxes(r.boxes || [])).catch(() => {});
        } else if (type === 'special_item' && specialItems.length === 0) {
            gachaAdminService.getSpecialItemOptions().then((r) => setSpecialItems(r.items || [])).catch(() => {});
        }
    }, [visible, type, rewards.length, boxes.length, specialItems.length]);

    if (!visible) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setSaving(true);
        try {
            const normalizedFrameId = rewardFrameId.trim();
            const payload: GachaItemPayload = {
                name: name.trim(),
                description: description.trim() || undefined,
                type,
                rarity,
                probability: Number(probability),
                tier: Number(tier),
                isTierKey,
                isActive,
                quantity: Number(quantity) || 1,
                ...(editingItem
                    ? { rewardFrameId: normalizedFrameId || null }
                    : normalizedFrameId
                    ? { rewardFrameId: normalizedFrameId }
                    : {}),
                ...(type === 'coins' || type === 'xp' || type === 'tickets' ? { value: Number(value) } : {}),
                ...(type === 'item' ? { rewardId } : {}),
                ...(type === 'mystery_box' ? { mysteryBoxId } : {}),
                ...(type === 'special_item' ? { specialItemId, rewardForm } : {}),
            };
            if (editingItem) await gachaAdminService.updateGachaItem(editingItem._id, payload);
            else await gachaAdminService.createGachaItem(payload);
            onSaved();
            onClose();
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Lỗi lưu vật phẩm Gacha');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="gm-modal-overlay" onClick={onClose}>
            <div className="gm-modal" onClick={(e) => e.stopPropagation()}>
                <h2>{editingItem ? 'Sửa vật phẩm Gacha' : 'Thêm vật phẩm Gacha'}</h2>
                {errorMsg && <div className="gm-error-banner">{errorMsg}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="gm-form-group">
                        <label>Tên hiển thị trên Vòng Quay</label>
                        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Rương Tân Thủ" />
                    </div>
                    <div className="gm-form-row">
                        <div className="gm-form-group">
                            <label>Loại Quà</label>
                            <select value={type} onChange={(e) => setType(e.target.value as GachaItemType)}>
                                <option value="coins">Coins (Xu)</option>
                                <option value="xp">XP (Kinh nghiệm)</option>
                                <option value="tickets">Gacha Tickets (Vé quay)</option>
                                <option value="item">Vật phẩm Shop (Voucher)</option>
                                <option value="mystery_box">Rương Bí Ẩn (Kho)</option>
                                <option value="special_item">Vật Phẩm Kho (Nguyên / Mảnh)</option>
                            </select>
                        </div>
                        <div className="gm-form-group">
                            <label>Tầng (1 - 12)</label>
                            <input type="number" min="1" max="12" required value={tier} onChange={(e) => setTier(Number(e.target.value))} />
                        </div>
                    </div>
                    {type === 'item' && (
                        <div className="gm-form-group">
                            <label>Chọn Vật Phẩm Shop</label>
                            <select value={rewardId} onChange={(e) => setRewardId(e.target.value)} required>
                                <option value="">-- Chọn vật phẩm --</option>
                                {rewards.filter((r) => r.isActive).map((r) => (
                                    <option key={r._id} value={r._id}>{r.title} (Kho: {r.stock === null ? 'Vô hạn' : r.stock})</option>
                                ))}
                            </select>
                        </div>
                    )}
                    {type === 'mystery_box' && (
                        <div className="gm-form-row">
                            <div className="gm-form-group">
                                <label>Chọn Rương từ Kho</label>
                                <select value={mysteryBoxId} onChange={(e) => setMysteryBoxId(e.target.value)} required>
                                    <option value="">-- Chọn rương --</option>
                                    {boxes.filter((b) => b.isActive).map((b) => (
                                        <option key={b._id} value={b._id}>{b.name} [{b.rarity}]</option>
                                    ))}
                                </select>
                            </div>
                            <div className="gm-form-group">
                                <label>Số lượng rương</label>
                                <input type="number" min="1" required value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
                            </div>
                        </div>
                    )}
                    {type === 'special_item' && (
                        <>
                            <div className="gm-form-group">
                                <label>Chọn Vật Phẩm Kho</label>
                                <select value={specialItemId} onChange={(e) => setSpecialItemId(e.target.value)} required>
                                    <option value="">-- Chọn vật phẩm kho --</option>
                                    {specialItems.filter((s) => s.isActive).map((s) => (
                                        <option key={s._id} value={s._id}>{s.name} ({s.type})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="gm-form-row">
                                <div className="gm-form-group">
                                    <label>Dạng Thưởng</label>
                                    <select value={rewardForm} onChange={(e) => setRewardForm(e.target.value as 'full' | 'fragment')}>
                                        <option value="full">Nguyên (Full)</option>
                                        <option value="fragment">Mảnh ghép (Fragment)</option>
                                    </select>
                                </div>
                                <div className="gm-form-group">
                                    <label>Số lượng</label>
                                    <input type="number" min="1" required value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
                                </div>
                            </div>
                        </>
                    )}
                    {(type === 'coins' || type === 'xp' || type === 'tickets') && (
                        <div className="gm-form-group">
                            <label>Mức Thưởng (Số lượng {type})</label>
                            <input type="number" min="1" required value={value} onChange={(e) => setValue(Number(e.target.value))} />
                        </div>
                    )}
                    <div className="gm-form-row">
                        <div className="gm-form-group">
                            <label>Độ Hiếm</label>
                            <select value={rarity} onChange={(e) => setRarity(e.target.value as GachaRarity)}>
                                <option value="normal">Normal</option>
                                <option value="rare">Rare</option>
                                <option value="epic">Epic</option>
                                <option value="legend">Legend</option>
                            </select>
                        </div>
                        <div className="gm-form-group">
                            <label>Xác suất ra (%)</label>
                            <input type="number" step="0.01" min="0" max="100" required value={probability} onChange={(e) => setProbability(Number(e.target.value))} />
                        </div>
                    </div>
                    <div className="gm-form-group">
                        <label>Mô tả ngắn (tùy chọn)</label>
                        <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ghi chú hiển thị" />
                    </div>
                    <div className="gm-form-group">
                        <label>Khung Avatar thưởng kèm (Pool Vòng Quay / Sự kiện - tùy chọn)</label>
                        <select value={rewardFrameId} onChange={(e) => setRewardFrameId(e.target.value)}>
                            <option value="">-- Không kèm khung avatar --</option>
                            {frameOptions.some((f) => f.sourcePool === 'gacha') && (
                                <optgroup label="Tab Khung Vòng Quay (gacha)">
                                    {frameOptions
                                        .filter((f) => f.sourcePool === 'gacha')
                                        .map((f) => (
                                            <option key={f.frameId} value={f.frameId}>
                                                {f.name} [{f.rarity}] ({f.frameId})
                                            </option>
                                        ))}
                                </optgroup>
                            )}
                            {frameOptions.some((f) => f.sourcePool === 'event') && (
                                <optgroup label="Tab Khung Sự Kiện (event)">
                                    {frameOptions
                                        .filter((f) => f.sourcePool === 'event')
                                        .map((f) => (
                                            <option key={f.frameId} value={f.frameId}>
                                                {f.name} [{f.rarity}] ({f.frameId})
                                            </option>
                                        ))}
                                </optgroup>
                            )}
                        </select>
                        {(() => {
                            const selectedFrame =
                                frameOptions.find((f) => f.frameId === rewardFrameId) ??
                                (editingItem?.rewardFrame?.frameId === rewardFrameId ? editingItem.rewardFrame : undefined);
                            if (!selectedFrame) return null;
                            return (
                                <div className="gm-frame-preview">
                                    <AvatarFrameCirclePreview
                                        visualMode={selectedFrame.visualMode}
                                        colors={selectedFrame.colors}
                                        animationType={selectedFrame.animationType}
                                        badgeIcon={selectedFrame.badgeIcon}
                                        size={38}
                                    />
                                    <div className="gm-frame-preview-meta">
                                        <strong>{selectedFrame.name}</strong>
                                        <span>
                                            {selectedFrame.rarity.toUpperCase()} • Pool: {selectedFrame.sourcePool} • {selectedFrame.frameId}
                                        </span>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                    <div className="gm-form-group checkbox-group">
                        <label>
                            <input type="checkbox" checked={isTierKey} onChange={(e) => setIsTierKey(e.target.checked)} />
                            🔑 Đánh dấu là Chìa Khóa lên tầng (isTierKey)
                        </label>
                    </div>
                    <div className="gm-form-group checkbox-group">
                        <label>
                            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                            Vật phẩm này đang Active
                        </label>
                    </div>
                    <div className="gm-form-actions">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Hủy</button>
                        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
};
