import { useState, FormEvent } from 'react';
import { userService } from '../../services/userService';

export interface SpecialItemOption {
    _id: string;
    name: string;
    type: string;
    description?: string;
    imageUrl?: string;
}

export interface MysteryBoxOption {
    _id: string;
    name: string;
    rarity: string;
    description?: string;
    imageUrl?: string;
}

interface GrantInventoryModalProps {
    isOpen: boolean;
    userId: string;
    username: string;
    items: SpecialItemOption[];
    boxes: MysteryBoxOption[];
    onClose: () => void;
    onGranted: (message: string) => Promise<void>;
}

const INPUT_STYLE = {
    width: '100%',
    padding: 8,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0F172A',
    color: '#FFF',
};

const LABEL_STYLE = {
    display: 'block',
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
};

export function GrantInventoryModal({
    isOpen,
    userId,
    username,
    items,
    boxes,
    onClose,
    onGranted,
}: GrantInventoryModalProps) {
    const [itemType, setItemType] = useState<'special_item' | 'mystery_box'>('special_item');
    const [specialItemId, setSpecialItemId] = useState('');
    const [mysteryBoxId, setMysteryBoxId] = useState('');
    const [rewardForm, setRewardForm] = useState<'full' | 'fragment'>('full');
    const [quantity, setQuantity] = useState(1);
    const [reason, setReason] = useState('Admin cấp phát trực tiếp');
    const [submitting, setSubmitting] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (itemType === 'special_item' && !specialItemId) {
            alert('Vui lòng chọn vật phẩm');
            return;
        }
        if (itemType === 'mystery_box' && !mysteryBoxId) {
            alert('Vui lòng chọn rương');
            return;
        }
        setSubmitting(true);
        try {
            await userService.grantInventoryItem({
                userId,
                itemType,
                specialItem: itemType === 'special_item' ? specialItemId : undefined,
                mysteryBox: itemType === 'mystery_box' ? mysteryBoxId : undefined,
                rewardForm: itemType === 'special_item' ? rewardForm : undefined,
                quantity,
                reason: reason || 'Admin cấp phát',
            });
            setQuantity(1);
            await onGranted(`✓ Đã cấp phát thành công cho ${username}`);
            onClose();
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Thất bại';
            alert(`Lỗi cấp phát: ${msg}`);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 16 }}>
            <form onSubmit={handleSubmit} style={{ background: '#1E293B', padding: 24, borderRadius: 12, width: 440, color: '#FFF', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h3 style={{ margin: 0 }}>➕ Cấp Phát Cho {username}</h3>
                <div>
                    <label style={LABEL_STYLE}>Loại đối tượng</label>
                    <select
                        value={itemType}
                        onChange={(e) => setItemType(e.target.value === 'mystery_box' ? 'mystery_box' : 'special_item')}
                        style={INPUT_STYLE}
                    >
                        <option value="special_item">Vật phẩm đặc biệt (Item / Mảnh)</option>
                        <option value="mystery_box">Hộp quà bí ẩn (Mystery Box)</option>
                    </select>
                </div>

                {itemType === 'special_item' ? (
                    <>
                        <div>
                            <label style={LABEL_STYLE}>Chọn vật phẩm</label>
                            <select value={specialItemId} onChange={(e) => setSpecialItemId(e.target.value)} style={INPUT_STYLE} required>
                                <option value="">-- Chọn vật phẩm --</option>
                                {items.map((it) => (
                                    <option key={it._id} value={it._id}>{it.name} ({it.type})</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={LABEL_STYLE}>Hình thức</label>
                            <select
                                value={rewardForm}
                                onChange={(e) => setRewardForm(e.target.value === 'fragment' ? 'fragment' : 'full')}
                                style={INPUT_STYLE}
                            >
                                <option value="full">Nguyên bản (Full)</option>
                                <option value="fragment">Dạng Mảnh (Fragment)</option>
                            </select>
                        </div>
                    </>
                ) : (
                    <div>
                        <label style={LABEL_STYLE}>Chọn hộp quà</label>
                        <select value={mysteryBoxId} onChange={(e) => setMysteryBoxId(e.target.value)} style={INPUT_STYLE} required>
                            <option value="">-- Chọn hộp quà --</option>
                            {boxes.map((b) => (
                                <option key={b._id} value={b._id}>{b.name} ({b.rarity})</option>
                            ))}
                        </select>
                    </div>
                )}

                <div>
                    <label style={LABEL_STYLE}>Số lượng</label>
                    <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} style={INPUT_STYLE} />
                </div>
                <div>
                    <label style={LABEL_STYLE}>Lý do (Ghi log)</label>
                    <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} style={INPUT_STYLE} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button type="submit" disabled={submitting} style={{ flex: 1, padding: 10, background: '#10B981', color: '#FFF', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.6 : 1 }}>
                        {submitting ? 'Đang cấp phát...' : 'Cấp phát'}
                    </button>
                    <button type="button" onClick={onClose} disabled={submitting} style={{ flex: 1, padding: 10, background: '#64748B', color: '#FFF', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}>
                        Hủy
                    </button>
                </div>
            </form>
        </div>
    );
}
