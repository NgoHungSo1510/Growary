import { useState, useEffect } from 'react';
import { InventoryItem, User, Voucher } from '@shared';
import { userService } from '../../services/userService';
import { warehouseConfigService } from '../../services/warehouseConfigService';
import { GrantInventoryModal, MysteryBoxOption, SpecialItemOption } from './GrantInventoryModal';
import { UserUnusedVouchersSection } from './UserUnusedVouchersSection';

type WarehouseSubTab = 'all' | 'vouchers' | 'boxes' | 'coupons' | 'fragments' | 'consumables';
type UserSummary = User & { _id: string };

interface UserInventoryManagerTabProps {
    items: SpecialItemOption[];
    boxes: MysteryBoxOption[];
}

export function isImageUrl(src?: string): boolean {
    if (!src) return false;
    const t = src.trim();
    return /^https?:\/\//i.test(t) || t.startsWith('/') || t.startsWith('data:image/');
}

function isCouponItem(item: InventoryItem): boolean {
    const rawType = (item.type || item.specialItem?.type || '').toLowerCase();
    return rawType.includes('coupon') || rawType === 'freeship';
}

function filterInventoryByTab(inventory: InventoryItem[], tab: WarehouseSubTab): InventoryItem[] {
    if (tab === 'boxes') return inventory.filter((i) => i.itemType === 'mystery_box');
    if (tab === 'coupons') return inventory.filter((i) => i.itemType === 'special_item' && i.rewardForm !== 'fragment' && isCouponItem(i));
    if (tab === 'fragments') return inventory.filter((i) => i.itemType === 'special_item' && i.rewardForm === 'fragment');
    if (tab === 'consumables') return inventory.filter((i) => i.itemType === 'special_item' && i.rewardForm !== 'fragment' && !isCouponItem(i));
    return inventory;
}

const SUB_TABS: Array<{ id: WarehouseSubTab; label: string }> = [
    { id: 'all', label: 'Tất cả' },
    { id: 'vouchers', label: '🎟️ SP đã mua (chưa dùng)' },
    { id: 'boxes', label: '📦 Rương' },
    { id: 'coupons', label: '🏷️ Vé giảm giá & Coupon' },
    { id: 'fragments', label: '🧩 Mảnh ghép' },
    { id: 'consumables', label: '⚡ Vật phẩm tiêu hao' },
];

export function UserInventoryManagerTab({ items, boxes }: UserInventoryManagerTabProps) {
    const [users, setUsers] = useState<UserSummary[]>([]);
    const [search, setSearch] = useState('');
    const [selectedUser, setSelectedUser] = useState<UserSummary | null>(null);
    const [inventory, setInventory] = useState<InventoryItem[]>([]);
    const [unusedVouchers, setUnusedVouchers] = useState<Voucher[]>([]);
    const [subTab, setSubTab] = useState<WarehouseSubTab>('all');
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [loadingInv, setLoadingInv] = useState(false);
    const [actionMsg, setActionMsg] = useState('');
    const [showGrantModal, setShowGrantModal] = useState(false);

    const loadUserWarehouse = async (userId: string) => {
        const res = await warehouseConfigService.getAdminUserWarehouseInventory(userId);
        setInventory(res.inventory || []);
        setUnusedVouchers(res.unusedVouchers || []);
    };

    const handleSelectUser = async (user: UserSummary) => {
        setSelectedUser(user);
        setActionMsg('');
        setLoadingInv(true);
        try { await loadUserWarehouse(user._id); }
        catch { setActionMsg('Không thể tải kho của user này'); setInventory([]); setUnusedVouchers([]); }
        finally { setLoadingInv(false); }
    };

    const loadUsers = async (query = '') => {
        setLoadingUsers(true);
        try {
            const res = await userService.getUsers({ search: query, page: 1 });
            const list = (res.users || []) as UserSummary[];
            setUsers(list);
            if (!selectedUser && list.length > 0) void handleSelectUser(list[0]);
        } catch { setActionMsg('Không thể tải danh sách người dùng'); }
        finally { setLoadingUsers(false); }
    };

    useEffect(() => { void loadUsers(''); }, []);

    const handleRevoke = async (item: InventoryItem) => {
        if (!selectedUser) return;
        const rawQty = window.prompt(`Nhập số lượng muốn thu hồi (Hiện có: ${item.quantity}):`, '1');
        if (!rawQty) return;
        const revokeQty = parseInt(rawQty, 10);
        if (Number.isNaN(revokeQty) || revokeQty <= 0) { alert('Số lượng không hợp lệ'); return; }
        try {
            await userService.revokeInventoryItem({
                userId: selectedUser._id,
                itemType: item.itemType,
                specialItem: item.itemType === 'special_item' ? (item.specialItem?._id || item.id) : undefined,
                mysteryBox: item.itemType === 'mystery_box' ? (item.boxId || item.id) : undefined,
                rewardForm: item.rewardForm,
                quantity: revokeQty,
                reason: 'Admin thu hồi thủ công',
            });
            setActionMsg(`✓ Đã thu hồi ${revokeQty} ${item.displayName || 'mục'} từ ${selectedUser.username}`);
            await loadUserWarehouse(selectedUser._id);
        } catch (err: unknown) { alert(`Lỗi thu hồi: ${err instanceof Error ? err.message : 'Thất bại'}`); }
    };

    const visibleItems = filterInventoryByTab(inventory, subTab);

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 16 }}>
            <div style={{ background: '#1E293B', borderRadius: 12, padding: 16 }}>
                <h4 style={{ margin: '0 0 12px 0', color: '#38BDF8' }}>👥 Danh Sách User</h4>
                <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                    <input type="text" placeholder="Tìm tên / email..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void loadUsers(search)} style={{ flex: 1, padding: '8px 10px', borderRadius: 6, border: '1px solid #334155', background: '#0F172A', color: '#FFF', fontSize: 13 }} />
                    <button onClick={() => void loadUsers(search)} style={{ padding: '8px 12px', background: '#3B82F6', color: '#FFF', border: 'none', borderRadius: 6, fontWeight: 600 }}>Tìm</button>
                </div>
                <div style={{ maxHeight: 520, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {loadingUsers ? <p style={{ color: '#94A3B8', fontSize: 13 }}>Đang tải...</p> : users.length === 0 ? <p style={{ color: '#94A3B8', fontSize: 13 }}>Không tìm thấy người dùng.</p> : users.map((u) => {
                        const isSelected = selectedUser?._id === u._id;
                        return (
                            <div key={u._id} onClick={() => void handleSelectUser(u)} style={{ padding: '10px 12px', borderRadius: 8, cursor: 'pointer', background: isSelected ? '#3B82F6' : '#0F172A', border: isSelected ? '1px solid #60A5FA' : '1px solid transparent' }}>
                                <div style={{ fontWeight: 600, color: '#FFF', fontSize: 14 }}>{u.username}</div>
                                <div style={{ fontSize: 12, color: isSelected ? '#E0F2FE' : '#94A3B8' }}>{u.email}</div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div style={{ background: '#1E293B', borderRadius: 12, padding: 20 }}>
                {!selectedUser ? <p style={{ color: '#94A3B8' }}>Chọn một user từ danh sách bên trái để xem kho và thao tác.</p> : (
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderBottom: '1px solid #334155', paddingBottom: 14 }}>
                            <div>
                                <h3 style={{ margin: 0, color: '#FFF' }}>Kho của: <span style={{ color: '#38BDF8' }}>{selectedUser.username}</span></h3>
                                <div style={{ fontSize: 13, color: '#94A3B8' }}>ID: <code>{selectedUser._id}</code> • {selectedUser.email}</div>
                            </div>
                            <button onClick={() => setShowGrantModal(true)} style={{ padding: '8px 16px', background: '#10B981', color: '#FFF', border: 'none', borderRadius: 8, fontWeight: 700 }}>➕ Cấp Phát Thêm Vào Kho</button>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                            {SUB_TABS.map((tab) => (
                                <button key={tab.id} onClick={() => setSubTab(tab.id)} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, border: 'none', background: subTab === tab.id ? '#3B82F6' : '#0F172A', color: subTab === tab.id ? '#FFF' : '#CBD5E1' }}>
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                        {actionMsg && <div style={{ marginTop: 12, padding: '8px 12px', borderRadius: 6, background: '#064E3B', color: '#A7F3D0', fontSize: 13 }}>{actionMsg}</div>}
                        {loadingInv ? <p style={{ color: '#94A3B8', marginTop: 16 }}>Đang nạp kho vật phẩm...</p> : (
                            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
                                {(subTab === 'all' || subTab === 'vouchers') && (
                                    <div>
                                        <h4 style={{ margin: '0 0 10px 0', color: '#FCD34D', fontSize: 14 }}>🎟️ Sản phẩm đã mua chưa dùng ({unusedVouchers.length})</h4>
                                        <UserUnusedVouchersSection vouchers={unusedVouchers} isImageUrl={isImageUrl} />
                                    </div>
                                )}
                                {subTab !== 'vouchers' && (
                                    <div>
                                        {subTab === 'all' && <h4 style={{ margin: '0 0 10px 0', color: '#38BDF8', fontSize: 14 }}>🎒 Vật phẩm & Rương trong kho ({visibleItems.length})</h4>}
                                        {visibleItems.length === 0 ? <p style={{ color: '#94A3B8', padding: 20, textAlign: 'center', background: '#0F172A', borderRadius: 8 }}>Không có vật phẩm nào trong nhóm này.</p> : (
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                                                {visibleItems.map((item, idx) => {
                                                    const isBox = item.itemType === 'mystery_box';
                                                    const img = item.imageUrl || item.specialItem?.imageUrl || '';
                                                    return (
                                                        <div key={`${item.id || idx}-${item.rewardForm || 'full'}`} style={{ background: '#0F172A', border: '1px solid #334155', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                                {isImageUrl(img) ? <img src={img} alt={item.displayName} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6 }} /> : <div style={{ width: 44, height: 44, borderRadius: 6, background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{img || (isBox ? '🎁' : '💎')}</div>}
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div style={{ fontWeight: 700, color: '#FFF', fontSize: 13 }}>{item.displayName}</div>
                                                                    <div style={{ fontSize: 11, color: isBox ? '#38BDF8' : '#F59E0B' }}>{isBox ? `Rương [${item.rarity || 'normal'}]` : item.rewardForm === 'fragment' ? `Mảnh ghép${item.requiredFragments ? ` (cần ${item.requiredFragments})` : ''}` : 'Nguyên bản'}</div>
                                                                </div>
                                                            </div>
                                                            <div style={{ fontSize: 13, color: '#CBD5E1' }}>Số lượng: <strong style={{ color: '#10B981' }}>x{item.quantity}</strong></div>
                                                            <button onClick={() => void handleRevoke(item)} style={{ padding: '6px 10px', background: '#EF4444', color: '#FFF', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600 }}>➖ Thu Hồi</button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {selectedUser && (
                <GrantInventoryModal
                    isOpen={showGrantModal}
                    userId={selectedUser._id}
                    username={selectedUser.username}
                    items={items}
                    boxes={boxes}
                    onClose={() => setShowGrantModal(false)}
                    onGranted={async (msg) => { setActionMsg(msg); await loadUserWarehouse(selectedUser._id); }}
                />
            )}
        </div>
    );
}
