import { useState } from 'react';
import { AdminUserListRow, AdminUserUpdatePayload, userService } from '../../services/userService';

interface UserEditModalProps {
    user: AdminUserListRow;
    onClose: () => void;
    onSaved: () => void;
}

export function UserEditModal({ user, onClose, onSaved }: UserEditModalProps) {
    const [form, setForm] = useState<AdminUserUpdatePayload>({
        coins: user.coins,
        xp: user.xp,
        level: user.level,
        gachaTickets: user.gachaTickets || 0,
        gachaTier: user.gachaTier || 1,
        totalCoinsSpent: user.totalCoinsSpent || 0,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        totalPointsEarned: user.totalPointsEarned,
    });
    const [newPassword, setNewPassword] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const handleSave = async () => {
        setSaving(true);
        setError('');
        try {
            const payload: AdminUserUpdatePayload = { ...form };
            if (newPassword.trim().length >= 6) {
                payload.password = newPassword.trim();
            }
            await userService.updateUser(user._id, payload);
            onSaved();
            onClose();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Cập nhật thất bại');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 620 }}>
                <div className="modal__header">
                    <span className="modal__title">✏️ Chỉnh sửa: {user.username}</span>
                    <button className="modal__close" onClick={onClose}>×</button>
                </div>
                <div className="modal__body">
                    {error && <div className="badge badge--danger" style={{ marginBottom: 12, padding: '6px 12px' }}>❌ {error}</div>}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                        <div className="form-group">
                            <label>🪙 Coins</label>
                            <input type="number" value={form.coins ?? 0} onChange={(e) => setForm({ ...form, coins: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🎟️ Vé Gacha</label>
                            <input type="number" value={form.gachaTickets ?? 0} onChange={(e) => setForm({ ...form, gachaTickets: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🎡 Tầng Vòng Quay (1-10)</label>
                            <input type="number" min={1} max={10} value={form.gachaTier ?? 1} onChange={(e) => setForm({ ...form, gachaTier: Math.min(10, Math.max(1, Number(e.target.value))) })} />
                        </div>
                        <div className="form-group">
                            <label>📈 Cấp độ (Level)</label>
                            <input type="number" min={1} value={form.level ?? 1} onChange={(e) => setForm({ ...form, level: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>⭐ XP hiện tại</label>
                            <input type="number" min={0} value={form.xp ?? 0} onChange={(e) => setForm({ ...form, xp: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🏆 Tổng XP đã kiếm</label>
                            <input type="number" min={0} value={form.totalPointsEarned ?? 0} onChange={(e) => setForm({ ...form, totalPointsEarned: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>💰 Tổng Coins đã tiêu</label>
                            <input type="number" min={0} value={form.totalCoinsSpent ?? 0} onChange={(e) => setForm({ ...form, totalCoinsSpent: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🔥 Streak hiện tại</label>
                            <input type="number" min={0} value={form.currentStreak ?? 0} onChange={(e) => setForm({ ...form, currentStreak: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🔥 Streak dài nhất</label>
                            <input type="number" min={0} value={form.longestStreak ?? 0} onChange={(e) => setForm({ ...form, longestStreak: Number(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label>🔑 Đặt lại mật khẩu mới</label>
                            <input type="password" placeholder="Để trống nếu không đổi..." value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                        </div>
                    </div>
                </div>
                <div className="modal__footer">
                    <button className="btn btn--secondary" onClick={onClose} disabled={saving}>Hủy</button>
                    <button className="btn btn--primary" onClick={() => void handleSave()} disabled={saving}>
                        {saving ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                    </button>
                </div>
            </div>
        </div>
    );
}
