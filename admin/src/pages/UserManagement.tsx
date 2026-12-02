import { useState, useEffect, useCallback } from 'react';
import { AdminUserListRow, userService } from '../services/userService';
import { UserProfileDetailModal } from '../components/user/UserProfileDetailModal';
import { UserEditModal } from '../components/user/UserEditModal';

export default function UserManagement() {
    const [users, setUsers] = useState<AdminUserListRow[]>([]);
    const [search, setSearch] = useState('');
    const [detailUserId, setDetailUserId] = useState<string | null>(null);
    const [editUser, setEditUser] = useState<AdminUserListRow | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [total, setTotal] = useState(0);

    const fetchUsers = useCallback(async (searchTerm?: string) => {
        try {
            setLoading(true);
            const data = await userService.getUsers({ search: searchTerm });
            setUsers(data.users || []);
            setTotal(data.total || 0);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Không thể tải danh sách người chơi');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            void fetchUsers(search || undefined);
        }, search ? 400 : 0);
        return () => clearTimeout(timer);
    }, [search, fetchUsers]);

    const refreshList = useCallback(() => {
        void fetchUsers(search || undefined);
    }, [fetchUsers, search]);

    return (
        <div className="page">
            <div className="page__header">
                <h1 className="page__title">Quản lý Người chơi</h1>
                <p className="page__subtitle">Xem hồ sơ 6 nhóm chuyên sâu và chỉnh sửa thông số người chơi</p>
            </div>

            {error && (
                <div style={{ padding: '10px 16px', background: 'var(--danger-light)', color: '#991b1b', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
                    ❌ {error}
                    <button onClick={() => setError('')} style={{ float: 'right', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16 }}>×</button>
                </div>
            )}

            <div className="action-row">
                <div className="action-row__left">
                    <input
                        type="text"
                        placeholder="🔍 Tìm theo tên hoặc email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ width: 320 }}
                    />
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{total} người chơi</span>
            </div>

            <div className="card">
                <div className="card__body" style={{ padding: 0 }}>
                    {loading ? (
                        <div className="empty-state">
                            <div className="empty-state__icon">⏳</div>
                            <div className="empty-state__text">Đang tải...</div>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state__icon">👥</div>
                            <div className="empty-state__text">Không tìm thấy người chơi nào</div>
                        </div>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>Người chơi</th>
                                    <th>Level</th>
                                    <th>🪙 Coins</th>
                                    <th>🎟️ Vé Gacha</th>
                                    <th>🎡 Tầng</th>
                                    <th>Tổng chi</th>
                                    <th>Streak</th>
                                    <th>Ngày tạo</th>
                                    <th>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((u) => (
                                    <tr key={u._id} onClick={() => setDetailUserId(u._id)} style={{ cursor: 'pointer' }}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                {u.avatar ? (
                                                    <img src={u.avatar} alt={u.username} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} />
                                                ) : (
                                                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--accent-light)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>
                                                        {u.username[0]?.toUpperCase() || 'U'}
                                                    </div>
                                                )}
                                                <div>
                                                    <div style={{ fontWeight: 600 }}>{u.username}</div>
                                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td><span className="badge badge--info">Lv.{u.level}</span></td>
                                        <td style={{ fontWeight: 700, color: '#f59e0b' }}>{u.coins.toLocaleString()}</td>
                                        <td style={{ fontWeight: 700, color: '#10b981' }}>{u.gachaTickets || 0}</td>
                                        <td><span className="badge badge--primary" style={{ fontSize: 11 }}>Tầng {u.gachaTier || 1}</span></td>
                                        <td style={{ color: 'var(--text-muted)' }}>{u.totalCoinsSpent?.toLocaleString() || 0}</td>
                                        <td><span style={{ fontWeight: 600 }}>🔥 {u.currentStreak}</span></td>
                                        <td>{new Date(u.createdAt).toLocaleDateString('vi-VN')}</td>
                                        <td onClick={(e) => e.stopPropagation()}>
                                            <button className="btn btn--secondary btn--sm" style={{ marginRight: 8 }} onClick={() => setDetailUserId(u._id)}>
                                                👁️ Xem
                                            </button>
                                            <button className="btn btn--primary btn--sm" onClick={() => setEditUser(u)}>
                                                ✏️ Sửa
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {detailUserId && (
                <UserProfileDetailModal
                    userId={detailUserId}
                    onClose={() => setDetailUserId(null)}
                    onDataChanged={refreshList}
                />
            )}

            {editUser && (
                <UserEditModal
                    user={editUser}
                    onClose={() => setEditUser(null)}
                    onSaved={refreshList}
                />
            )}
        </div>
    );
}
