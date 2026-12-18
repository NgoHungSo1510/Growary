import { useState, useEffect, useCallback } from 'react';
import type { AdminUserProfileDetailDTO, AvatarFrameDTO } from '@shared';
import { userService } from '../../services/userService';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';
import { ProfileSectionKey, UserProfileSectionTabs } from './UserProfileSectionTabs';

interface UserProfileDetailModalProps {
    userId: string;
    onClose: () => void;
    onDataChanged: () => void;
}

const SECTION_BUTTONS: Array<{ key: ProfileSectionKey; label: string }> = [
    { key: 'shopVip', label: '[2] 🛒 Shop & VIP' },
    { key: 'seasonPass', label: '[3] 📜 Sổ Sứ Mệnh' },
    { key: 'streak', label: '[4] 🛡️ Streak & Khiên' },
    { key: 'gacha', label: '[5] 🎡 Vòng Quay Gacha' },
    { key: 'eventsAndQuests', label: '[6] ⚔️ Sự Kiện & Nhiệm Vụ' },
];

export function UserProfileDetailModal({ userId, onClose, onDataChanged }: UserProfileDetailModalProps) {
    const [profile, setProfile] = useState<AdminUserProfileDetailDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeSection, setActiveSection] = useState<ProfileSectionKey>('shopVip');
    const [pointAdjust, setPointAdjust] = useState(0);
    const [adjusting, setAdjusting] = useState(false);
    const [catalogFrames, setCatalogFrames] = useState<AvatarFrameDTO[]>([]);
    const [grantFrameId, setGrantFrameId] = useState('');
    const [frameBusy, setFrameBusy] = useState(false);

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [data, frameRes] = await Promise.all([
                userService.getUserProfileDetail(userId),
                avatarFrameAdminService.listFrames().catch(() => ({ frames: [] as AvatarFrameDTO[] })),
            ]);
            setProfile(data);
            setCatalogFrames(frameRes.frames);
            setGrantFrameId((prev) => prev || frameRes.frames[0]?.frameId || '');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Không thể tải hồ sơ người chơi');
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        void loadProfile();
    }, [loadProfile]);

    const handleAdjustPoints = async () => {
        if (!profile || pointAdjust === 0) return;
        setAdjusting(true);
        try {
            await userService.adjustPoints(userId, pointAdjust, 'Admin adjustment');
            setPointAdjust(0);
            await loadProfile();
            onDataChanged();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Điều chỉnh điểm thất bại');
        } finally {
            setAdjusting(false);
        }
    };

    const handleFrameAction = async (action: 'grant' | 'revoke', targetFrameId: string) => {
        if (!user || !targetFrameId || frameBusy) return;
        setFrameBusy(true);
        setError('');
        try {
            if (action === 'grant') {
                await avatarFrameAdminService.grantFrame({ userIdOrEmail: user.email || userId, frameId: targetFrameId });
            } else {
                await avatarFrameAdminService.revokeFrame({ userIdOrEmail: user.email || userId, frameId: targetFrameId });
            }
            await loadProfile();
            onDataChanged();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Thao tác khung avatar thất bại');
        } finally {
            setFrameBusy(false);
        }
    };

    const user = profile?.user;
    const createdStr = user?.createdAt ? new Date(user.createdAt).toLocaleDateString('vi-VN') : '—';

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 820 }}>
                <div className="modal__header">
                    <span className="modal__title">👤 Hồ sơ Người chơi (6 Nhóm)</span>
                    <button className="modal__close" onClick={onClose}>×</button>
                </div>
                <div className="modal__body">
                    {error && <div className="badge badge--danger" style={{ marginBottom: 12, padding: '6px 12px' }}>❌ {error}</div>}
                    {loading ? (
                        <div className="empty-state" style={{ padding: 32 }}>⏳ Đang tải hồ sơ chi tiết...</div>
                    ) : !profile || !user ? (
                        <div className="empty-state" style={{ padding: 32 }}>Không có dữ liệu người chơi.</div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                            {/* Nhóm 1 (Mặc định): Hồ sơ & Tiến độ */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: 14, borderRadius: 10, background: 'var(--content-bg)', border: '1px solid var(--card-border)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    {user.avatar ? (
                                        <img src={user.avatar} alt={user.username} style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--accent)' }} />
                                    ) : (
                                        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--accent-light)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 22 }}>
                                            {user.username[0]?.toUpperCase() || 'U'}
                                        </div>
                                    )}
                                    <div>
                                        <div style={{ fontWeight: 800, fontSize: 17 }}>{user.username}</div>
                                        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user.email} • Tạo: {createdStr}</div>
                                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                                            <span className="badge badge--info">Lv.{user.level}</span>
                                            {user.avatarFrame && <span className="badge badge--warning">Khung: {user.avatarFrame}</span>}
                                            {(user.seasonBadges || []).map((b) => (
                                                <span key={b.seasonCode} className="badge badge--success">{b.rankIcon} {b.seasonCode}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    <input
                                        type="number"
                                        value={pointAdjust}
                                        onChange={(e) => setPointAdjust(Number(e.target.value))}
                                        placeholder="+100 / -50"
                                        style={{ width: 110 }}
                                    />
                                    <button className="btn btn--primary btn--sm" onClick={() => void handleAdjustPoints()} disabled={adjusting || pointAdjust === 0}>
                                        {adjusting ? 'Đang lưu...' : pointAdjust >= 0 ? '➕ Cộng Coins/XP' : '➖ Trừ Coins/XP'}
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                                <div className="card" style={{ background: 'var(--content-bg)' }}><div className="card__body" style={{ textAlign: 'center', padding: 10 }}><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>🪙 Coins</div><div style={{ fontSize: 20, fontWeight: 800, color: '#f59e0b' }}>{user.coins.toLocaleString()}</div></div></div>
                                <div className="card" style={{ background: 'var(--content-bg)' }}><div className="card__body" style={{ textAlign: 'center', padding: 10 }}><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>⭐ XP hiện tại</div><div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>{user.xp.toLocaleString()}</div></div></div>
                                <div className="card" style={{ background: 'var(--content-bg)' }}><div className="card__body" style={{ textAlign: 'center', padding: 10 }}><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>🏆 Tổng XP</div><div style={{ fontSize: 20, fontWeight: 800 }}>{user.totalPointsEarned.toLocaleString()}</div></div></div>
                                <div className="card" style={{ background: 'var(--content-bg)' }}><div className="card__body" style={{ textAlign: 'center', padding: 10 }}><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>🎟️ Vé Gacha</div><div style={{ fontSize: 20, fontWeight: 800, color: '#10b981' }}>{user.gachaTickets || 0}</div></div></div>
                            </div>

                            <div style={{ padding: 12, borderRadius: 10, background: 'var(--content-bg)', border: '1px solid var(--card-border)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                                    <strong style={{ fontSize: 13 }}>🖼️ Khung Avatar đã mở khóa ({user.unlockedAvatarFrames?.length ?? 0})</strong>
                                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                        <select value={grantFrameId} onChange={(e) => setGrantFrameId(e.target.value)} style={{ maxWidth: 260, padding: '4px 8px', fontSize: 12 }}>
                                            {catalogFrames.map((f) => (
                                                <option key={f.frameId} value={f.frameId}>{f.name} ({f.rarity})</option>
                                            ))}
                                        </select>
                                        <button className="btn btn--success btn--sm" disabled={frameBusy || !grantFrameId} onClick={() => void handleFrameAction('grant', grantFrameId)}>
                                            {frameBusy ? '...' : '+ Cấp khung'}
                                        </button>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    {(user.unlockedAvatarFrames || []).length === 0 ? (
                                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Chưa sở hữu khung avatar nào.</span>
                                    ) : (
                                        (user.unlockedAvatarFrames || []).map((fid) => {
                                            const meta = catalogFrames.find((f) => f.frameId === fid);
                                            const isEquipped = user.avatarFrame === fid;
                                            return (
                                                <span key={fid} className={`badge ${isEquipped ? 'badge--warning' : 'badge--info'}`} style={{ gap: 6 }}>
                                                    {isEquipped ? '⭐ ' : ''}{meta?.name || fid}
                                                    <button type="button" disabled={frameBusy} onClick={() => void handleFrameAction('revoke', fid)} style={{ background: 'transparent', color: '#991B1B', fontWeight: 800, fontSize: 11, padding: 0 }}>✕</button>
                                                </span>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            {/* Thanh nút chuyển 5 nhóm còn lại (2..6) */}
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderTop: '1px solid var(--card-border)', paddingTop: 14 }}>
                                {SECTION_BUTTONS.map((btn) => (
                                    <button
                                        key={btn.key}
                                        className={`btn btn--sm ${activeSection === btn.key ? 'btn--primary' : 'btn--secondary'}`}
                                        onClick={() => setActiveSection(btn.key)}
                                    >
                                        {btn.label}
                                    </button>
                                ))}
                            </div>

                            <UserProfileSectionTabs profile={profile} activeSection={activeSection} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
