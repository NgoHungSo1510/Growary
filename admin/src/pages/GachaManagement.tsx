import { useState, useEffect } from 'react';
import { GachaItemDTO, GachaRarity } from '@shared';
import { gachaAdminService } from '../services/gachaAdminService';
import { GachaItemFormModal } from '../components/gacha/GachaItemFormModal';
import { GachaTierDecayModal } from '../components/gacha/GachaTierDecayModal';
import { GachaKeyConfigModal } from '../components/gacha/GachaKeyConfigModal';
import './GachaManagement.css';

const TIER_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);

export default function GachaManagement() {
    const [items, setItems] = useState<GachaItemDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [showItemModal, setShowItemModal] = useState(false);
    const [showDecayModal, setShowDecayModal] = useState(false);
    const [showKeyConfigModal, setShowKeyConfigModal] = useState(false);
    const [tierFilter, setTierFilter] = useState<number | 'all'>('all');
    const [editingItem, setEditingItem] = useState<GachaItemDTO | null>(null);

    const fetchData = async () => {
        setLoading(true);
        try {
            const gachaRes = await gachaAdminService.getGachaItems();
            setItems(gachaRes.items || []);
        } catch (error) {
            console.error('Failed to fetch Gacha data', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void fetchData();
    }, []);

    const openItemModal = (item?: GachaItemDTO) => {
        setEditingItem(item || null);
        setShowItemModal(true);
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Bạn có chắc muốn xóa vật phẩm này?')) return;
        try {
            await gachaAdminService.deleteGachaItem(id);
            await fetchData();
        } catch (error) {
            console.error('Failed to delete gacha item', error);
            alert('Lỗi xóa vật phẩm');
        }
    };

    const getRarityBadge = (r: GachaRarity) => {
        if (r === 'normal') return <span className="gacha-badge gacha-normal">Normal</span>;
        if (r === 'rare') return <span className="gacha-badge gacha-rare">Rare</span>;
        if (r === 'epic') return <span className="gacha-badge gacha-epic">Epic</span>;
        if (r === 'legend') return <span className="gacha-badge gacha-legend">Legend</span>;
        return null;
    };

    const formatReward = (item: GachaItemDTO): string => {
        if (item.type === 'coins') return `${item.value ?? 0} Coins`;
        if (item.type === 'xp') return `${item.value ?? 0} XP`;
        if (item.type === 'tickets') return `${item.value ?? 0} Tickets`;
        if (item.type === 'item') {
            return typeof item.rewardId === 'object' ? item.rewardId.title : 'Voucher Shop';
        }
        if (item.type === 'mystery_box') {
            const boxName = typeof item.mysteryBoxId === 'object' ? item.mysteryBoxId.name : 'Rương Bí Ẩn';
            return `${boxName} x${item.quantity ?? 1}`;
        }
        if (item.type === 'special_item') {
            const spName = typeof item.specialItemId === 'object' ? item.specialItemId.name : 'Vật Phẩm Kho';
            const formLabel = item.rewardForm === 'fragment' ? 'Mảnh' : 'Nguyên';
            return `[${formLabel}] ${spName} x${item.quantity ?? 1}`;
        }
        return 'N/A';
    };

    const formatSource = (item: GachaItemDTO): string => {
        if (item.type === 'mystery_box') return 'Kho: Rương Bí Ẩn';
        if (item.type === 'special_item') {
            return item.rewardForm === 'fragment' ? 'Kho: Mảnh Ghép' : 'Kho: Vật Phẩm Nguyên';
        }
        if (item.type === 'item') return 'Shop Voucher';
        return 'Trực tiếp';
    };

    if (loading) return <div>Đang tải dữ liệu Gacha...</div>;

    const itemsByTier: Record<number, GachaItemDTO[]> = {};
    items.forEach((item) => {
        if (!itemsByTier[item.tier]) itemsByTier[item.tier] = [];
        itemsByTier[item.tier].push(item);
    });

    const visibleTierKeys = Object.keys(itemsByTier)
        .filter((tierKey) => tierFilter === 'all' || Number(tierKey) === tierFilter)
        .sort((a, b) => Number(a) - Number(b));

    return (
        <div className="gacha-management">
            <div className="gm-header">
                <h2>Quản lý Vòng Quay (Gacha)</h2>
                <div className="gm-header-actions">
                    <select
                        className="gm-tier-filter"
                        aria-label="Lọc theo tầng"
                        value={tierFilter}
                        onChange={(e) =>
                            setTierFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                        }
                    >
                        <option value="all">Tất cả tầng (1–12)</option>
                        {TIER_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                                Tầng {t}
                            </option>
                        ))}
                    </select>
                    <button className="btn-secondary" onClick={() => setShowKeyConfigModal(true)}>
                        🔑 Luật Chìa Khóa
                    </button>
                    <button className="btn-secondary" onClick={() => setShowDecayModal(true)}>
                        ⚡ Kiểm tra hạ cấp tầng
                    </button>
                    <button className="btn-primary" onClick={() => openItemModal()}>
                        + Thêm vật phẩm vào vòng quay
                    </button>
                </div>
            </div>

            {visibleTierKeys.length === 0 ? (
                <div className="gm-decay-empty">Chưa có vật phẩm nào cho tầng đã chọn.</div>
            ) : (
                visibleTierKeys.map((tierKey) => {
                    const tierItems = itemsByTier[Number(tierKey)];
                    const totalProb = tierItems.reduce((sum, it) => sum + (it.isActive ? it.probability : 0), 0);
                    const isProbInvalid = Math.abs(totalProb - 100) > 0.01;

                    return (
                        <div key={tierKey} className="tier-section">
                            <div className="gm-tier-header">
                                <h3>
                                    Tầng {tierKey} (Tổng tỉ lệ active: {totalProb.toFixed(2)}%)
                                </h3>
                                {isProbInvalid && (
                                    <span className="gm-prob-warning">
                                        ⚠️ Tổng tỉ lệ tầng khác 100% ({totalProb.toFixed(2)}%)
                                    </span>
                                )}
                            </div>
                            <table className="gm-table">
                                <thead>
                                    <tr>
                                        <th>Cờ</th>
                                        <th>Tên hiển thị</th>
                                        <th>Loại quà</th>
                                        <th>Nguồn kho</th>
                                        <th>Mức thưởng</th>
                                        <th>Khung Avatar</th>
                                        <th>Độ Hiếm</th>
                                        <th>Xác suất</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tierItems.map((item) => (
                                        <tr key={item._id} className={!item.isActive ? 'gm-inactive' : ''}>
                                            <td>{item.isActive ? '🟢' : '⚪'}</td>
                                            <td>
                                                {item.name}
                                                {item.isTierKey && (
                                                    <span className="gm-key-badge" title="Chìa Khóa lên tầng">
                                                        🔑 Chìa
                                                    </span>
                                                )}
                                            </td>
                                            <td>{item.type.toUpperCase()}</td>
                                            <td>
                                                <span className="gm-source-tag">{formatSource(item)}</span>
                                            </td>
                                            <td>{formatReward(item)}</td>
                                            <td>
                                                {item.rewardFrame || item.rewardFrameId ? (
                                                    <span className="gm-frame-badge" title={item.rewardFrame?.frameId || item.rewardFrameId || ''}>
                                                        <span
                                                            className="gm-frame-dot"
                                                            style={{ background: item.rewardFrame?.colors?.[0] || '#F59E0B' }}
                                                        />
                                                        🖼️ {item.rewardFrame?.name || item.rewardFrameId}
                                                    </span>
                                                ) : (
                                                    <span className="gm-subtext">—</span>
                                                )}
                                            </td>
                                            <td>{getRarityBadge(item.rarity)}</td>
                                            <td>{item.probability}%</td>
                                            <td>
                                                <button className="btn-text btn-edit" onClick={() => openItemModal(item)}>
                                                    Sửa
                                                </button>
                                                <button className="btn-text btn-danger" onClick={() => handleDelete(item._id)}>
                                                    Xóa
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    );
                })
            )}

            <GachaItemFormModal
                visible={showItemModal}
                editingItem={editingItem}
                onClose={() => {
                    setShowItemModal(false);
                    setEditingItem(null);
                }}
                onSaved={() => {
                    void fetchData();
                }}
            />

            <GachaTierDecayModal
                visible={showDecayModal}
                onClose={() => setShowDecayModal(false)}
            />

            <GachaKeyConfigModal
                visible={showKeyConfigModal}
                onClose={() => setShowKeyConfigModal(false)}
            />
        </div>
    );
}
