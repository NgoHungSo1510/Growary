import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AvatarFrameDTO, AvatarFrameDuplicateConfigDTO, AvatarFrameRarity, AvatarFrameSourcePool } from '@shared';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';
import { AvatarFrameCirclePreview } from './AvatarFrameCirclePreview';
import { AvatarFrameGrantPanel } from './AvatarFrameGrantPanel';
import { AvatarFrameModal } from './AvatarFrameModal';

interface AvatarFrameWarehouseTabProps {
    boxes: Array<{ _id: string; name: string; rarity: string }>;
}

type PoolFilter = 'all' | AvatarFrameSourcePool;

const POOL_TABS: Array<{ key: PoolFilter; label: string }> = [
    { key: 'all', label: 'Tất cả' },
    { key: 'chest', label: 'Khung Rương' },
    { key: 'gacha', label: 'Khung Vòng Quay' },
    { key: 'event', label: 'Khung Sự Kiện' },
    { key: 'season_pass', label: 'Sổ Mùa' },
    { key: 'vip', label: '👑 Hạng Thương Gia' },
];
const RARITY_COLOR: Record<AvatarFrameRarity, string> = { common: '#94A3B8', rare: '#38BDF8', epic: '#A855F7', legend: '#F59E0B' };
const POOL_LABEL: Record<AvatarFrameSourcePool, string> = { chest: 'Rương', gacha: 'Vòng Quay', event: 'Sự Kiện', season_pass: 'Sổ Mùa', vip: '👑 Hạng Thương Gia' };
const DEFAULT_ALERT_THRESHOLD = 80;

export const AvatarFrameWarehouseTab: React.FC<AvatarFrameWarehouseTabProps> = ({ boxes }) => {
    const [poolFilter, setPoolFilter] = useState<PoolFilter>('all');
    const [rarityFilter, setRarityFilter] = useState<'all' | AvatarFrameRarity>('all');
    const [search, setSearch] = useState('');
    const [alertThresholdPercent, setAlertThresholdPercent] = useState(DEFAULT_ALERT_THRESHOLD);
    const [frames, setFrames] = useState<AvatarFrameDTO[]>([]);
    const [totalUsers, setTotalUsers] = useState(0);
    const [dupConfig, setDupConfig] = useState<AvatarFrameDuplicateConfigDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [savingDup, setSavingDup] = useState(false);
    const [showDupTable, setShowDupTable] = useState(false);
    const [showGrantPanel, setShowGrantPanel] = useState(true);
    const [selectedGrantFrameId, setSelectedGrantFrameId] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingFrame, setEditingFrame] = useState<AvatarFrameDTO | null>(null);
    const [statusMsg, setStatusMsg] = useState('');

    const loadCatalog = useCallback(async () => {
        setLoading(true);
        try {
            const res = await avatarFrameAdminService.listFrames();
            setFrames(res.frames);
            setTotalUsers(res.totalUsers);
            setDupConfig(res.duplicateConfig);
        } catch (err: unknown) {
            setStatusMsg(err instanceof Error ? err.message : 'Không thể tải danh sách khung avatar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadCatalog(); }, [loadCatalog]);

    const filteredFrames = useMemo(() => {
        const q = search.trim().toLowerCase();
        return frames.filter((f) => {
            if (poolFilter !== 'all' && f.sourcePool !== poolFilter) return false;
            if (rarityFilter !== 'all' && f.rarity !== rarityFilter) return false;
            return !q || f.name.toLowerCase().includes(q) || f.frameId.toLowerCase().includes(q);
        });
    }, [frames, poolFilter, rarityFilter, search]);

    const saturatedCount = useMemo(() => frames.filter((f) => (f.ownerPercent ?? 0) >= alertThresholdPercent).length, [frames, alertThresholdPercent]);

    const handleDelete = async (frame: AvatarFrameDTO) => {
        if (!frame._id || !window.confirm(`Xóa khung "${frame.name}" (${frame.frameId})?`)) return;
        try {
            await avatarFrameAdminService.deleteFrame(frame._id);
            setStatusMsg(`🗑️ Đã xóa khung "${frame.name}"`);
            void loadCatalog();
        } catch (err: unknown) {
            alert(err instanceof Error ? err.message : 'Xóa khung thất bại');
        }
    };

    const handleSaveDupConfig = async () => {
        if (!dupConfig) return;
        setSavingDup(true);
        try {
            const res = await avatarFrameAdminService.updateDuplicateConfig(dupConfig);
            setDupConfig(res.config);
            setStatusMsg('✅ Đã lưu bảng quy đổi khung trùng.');
        } catch (err: unknown) {
            alert(err instanceof Error ? err.message : 'Lưu bảng quy đổi thất bại');
        } finally {
            setSavingDup(false);
        }
    };

    const updateDupField = (rarity: AvatarFrameRarity, field: 'coins' | 'tickets' | 'xp', val: number) => {
        setDupConfig((prev) => (prev ? { ...prev, [rarity]: { ...prev[rarity], [field]: Math.max(0, Math.floor(val || 0)) } } : prev));
    };

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <div>
                    <h3 style={{ margin: 0, color: '#0F172A' }}>🖼️ Kho Khung Avatar ({frames.length} khung • {totalUsers} user)</h3>
                    {saturatedCount > 0 && (
                        <div style={{ marginTop: 4, fontSize: 12, color: '#DC2626', fontWeight: 700 }}>
                            ⚠️ Cảnh báo: {saturatedCount} khung đạt ≥ {alertThresholdPercent}% người chơi sở hữu — nên bổ sung khung mới!
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={() => setShowGrantPanel((v) => !v)} style={{ background: '#0EA5E9', color: '#FFF', padding: '8px 12px', borderRadius: 8, fontWeight: 600 }}>
                        {showGrantPanel ? 'Ẩn Cấp Khung' : '🎁 Cấp Khung User'}
                    </button>
                    <button onClick={() => setShowDupTable((v) => !v)} style={{ background: '#6366F1', color: '#FFF', padding: '8px 12px', borderRadius: 8, fontWeight: 600 }}>
                        ♻️ Bảng Quy Đổi Trùng
                    </button>
                    <button onClick={() => { setEditingFrame(null); setModalOpen(true); }} style={{ background: '#10B981', color: '#FFF', padding: '8px 14px', borderRadius: 8, fontWeight: 700 }}>
                        + Tạo Khung Mới
                    </button>
                </div>
            </div>
            {statusMsg && <div style={{ marginBottom: 10, padding: '8px 12px', borderRadius: 8, background: '#1E293B', color: '#E2E8F0', fontSize: 13 }}>{statusMsg}</div>}
            {showGrantPanel && <AvatarFrameGrantPanel frames={frames} initialFrameId={selectedGrantFrameId} onCompleted={() => void loadCatalog()} />}
            {showDupTable && dupConfig && (
                <div style={{ background: '#1E293B', borderRadius: 12, padding: 16, marginBottom: 16, color: '#FFF', border: '1px solid #334155' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <h4 style={{ margin: 0 }}>♻️ Cấu hình Quy đổi khi nhận Khung Avatar trùng</h4>
                        <button disabled={savingDup} onClick={() => void handleSaveDupConfig()} style={{ background: '#10B981', color: '#FFF', padding: '6px 14px', borderRadius: 6, fontWeight: 700 }}>
                            {savingDup ? '⏳ Đang lưu...' : 'Lưu Quy Đổi'}
                        </button>
                    </div>
                    <table>
                        <thead><tr><th>Độ hiếm</th><th>🪙 Xu (Coins)</th><th>🎟️ Vé Gacha</th><th>⭐ EXP</th></tr></thead>
                        <tbody>
                            {(['common', 'rare', 'epic', 'legend'] as const).map((r) => (
                                <tr key={r}>
                                    <td style={{ color: RARITY_COLOR[r], fontWeight: 700 }}>{r.toUpperCase()}</td>
                                    {(['coins', 'tickets', 'xp'] as const).map((f) => (
                                        <td key={f}><input type="number" min={0} value={dupConfig[r][f]} onChange={(e) => updateDupField(r, f, Number(e.target.value))} style={{ width: 100, background: '#0F172A', color: '#FFF', borderColor: '#334155' }} /></td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {POOL_TABS.map((t) => (
                        <button key={t.key} onClick={() => setPoolFilter(t.key)} style={{ padding: '6px 12px', borderRadius: 8, background: poolFilter === t.key ? '#2563EB' : '#334155', color: '#FFF', fontWeight: 600, fontSize: 13 }}>{t.label}</button>
                    ))}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input placeholder="Tìm tên / frameId..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 190 }} />
                    <select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value as 'all' | AvatarFrameRarity)}>
                        <option value="all">Mọi độ hiếm</option><option value="common">Common</option><option value="rare">Rare</option><option value="epic">Epic</option><option value="legend">Legend</option>
                    </select>
                    <label style={{ fontSize: 12, color: '#475569', display: 'flex', alignItems: 'center', gap: 4 }}>
                        Ngưỡng %: <input type="number" min={1} max={100} value={alertThresholdPercent} onChange={(e) => { const raw = Number(e.target.value); setAlertThresholdPercent(Number.isFinite(raw) ? Math.min(100, Math.max(1, Math.round(raw))) : DEFAULT_ALERT_THRESHOLD); }} style={{ width: 62 }} />
                    </label>
                </div>
            </div>
            <div style={{ background: '#1E293B', borderRadius: 12, padding: 14 }}>
                {loading ? <p style={{ color: '#94A3B8' }}>⏳ Đang tải kho khung...</p> : filteredFrames.length === 0 ? <p style={{ color: '#94A3B8' }}>Không có khung nào phù hợp bộ lọc.</p> : (
                    <table>
                        <thead><tr style={{ color: '#94A3B8' }}><th>Preview</th><th>Tên & Mã</th><th>Nguồn / Độ hiếm</th><th>Hiệu ứng</th><th>Sở hữu (%)</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                        <tbody>
                            {filteredFrames.map((f) => {
                                const pct = f.ownerPercent ?? 0;
                                const isAlert = pct >= alertThresholdPercent;
                                return (
                                    <tr key={f.frameId} style={{ color: '#F8FAFC' }}>
                                        <td><AvatarFrameCirclePreview visualMode={f.visualMode} colors={f.colors} animationType={f.animationType} badgeIcon={f.badgeIcon} size={46} /></td>
                                        <td>
                                            <div style={{ fontWeight: 700 }}>{f.name}</div>
                                            <div style={{ fontSize: 11, color: '#94A3B8' }}><code>{f.frameId}</code></div>
                                            {f.exclusiveBoxName && <div style={{ fontSize: 11, color: '#FCD34D' }}>🎁 Độc quyền: {f.exclusiveBoxName}</div>}
                                        </td>
                                        <td><span style={{ fontSize: 12, color: '#CBD5E1' }}>{POOL_LABEL[f.sourcePool]}</span>{' • '}<span style={{ color: RARITY_COLOR[f.rarity], fontWeight: 800, fontSize: 12 }}>{f.rarity.toUpperCase()}</span></td>
                                        <td style={{ fontSize: 12 }}>{f.visualMode}{f.animationType !== 'none' ? ` (${f.animationType})` : ''}</td>
                                        <td>
                                            <span style={{ fontWeight: 700 }}>{f.ownerCount ?? 0}</span> / {totalUsers} ({pct}%)
                                            {isAlert && <div style={{ display: 'inline-block', marginLeft: 6, background: '#DC2626', color: '#FFF', padding: '1px 6px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>⚠️ ≥{alertThresholdPercent}%</div>}
                                        </td>
                                        <td>{f.isActive ? '🟢 Bật' : '⚪ Tắt'}</td>
                                        <td>
                                            <div style={{ display: 'flex', gap: 6 }}>
                                                <button onClick={() => { setEditingFrame(f); setModalOpen(true); }} style={{ background: '#3B82F6', color: '#FFF', padding: '4px 10px', borderRadius: 4, fontSize: 12 }}>Sửa</button>
                                                <button onClick={() => { setSelectedGrantFrameId(f.frameId); setShowGrantPanel(true); }} style={{ background: '#10B981', color: '#FFF', padding: '4px 10px', borderRadius: 4, fontSize: 12 }}>Cấp</button>
                                                <button onClick={() => void handleDelete(f)} style={{ background: '#EF4444', color: '#FFF', padding: '4px 10px', borderRadius: 4, fontSize: 12 }}>Xóa</button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
            <AvatarFrameModal isOpen={modalOpen} editFrame={editingFrame} boxes={boxes} onClose={() => setModalOpen(false)} onSaved={() => void loadCatalog()} />
        </div>
    );
};
