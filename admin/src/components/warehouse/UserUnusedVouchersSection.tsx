import { Voucher } from '@shared';

interface UserUnusedVouchersSectionProps {
    vouchers: Voucher[];
    isImageUrl: (src?: string) => boolean;
}

const STATUS_META: Record<'active' | 'pending_use', { label: string; bg: string; color: string }> = {
    active: { label: 'Chưa dùng', bg: '#064E3B', color: '#6EE7B7' },
    pending_use: { label: 'Đang chờ duyệt/giao', bg: '#78350F', color: '#FCD34D' },
};

function formatDate(value?: string): string {
    if (!value) return '—';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('vi-VN');
}

export function UserUnusedVouchersSection({ vouchers, isImageUrl }: UserUnusedVouchersSectionProps) {
    if (vouchers.length === 0) {
        return (
            <div style={{ padding: 20, textAlign: 'center', color: '#94A3B8', background: '#0F172A', borderRadius: 8, border: '1px dashed #334155' }}>
                Không có sản phẩm đã mua nào chưa sử dụng.
            </div>
        );
    }

    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
            {vouchers.map((voucher) => {
                const statusInfo = voucher.status === 'pending_use' ? STATUS_META.pending_use : STATUS_META.active;
                const title = voucher.reward?.title || voucher.rewardTitleSnapshot;
                const img = voucher.reward?.imageUrl;

                return (
                    <div
                        key={voucher._id}
                        style={{
                            background: '#0F172A',
                            border: '1px solid #334155',
                            borderRadius: 10,
                            padding: 12,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {isImageUrl(img) ? (
                                <img src={img} alt={title} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6 }} />
                            ) : (
                                <div style={{ width: 44, height: 44, borderRadius: 6, background: '#1E293B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                                    {img || '🎟️'}
                                </div>
                            )}
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, color: '#FFF', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {title}
                                </div>
                                <div style={{ fontSize: 11, color: '#38BDF8', fontFamily: 'monospace' }}>
                                    {voucher.code}
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                            <span style={{ color: '#F59E0B', fontWeight: 700 }}>
                                🪙 {voucher.pointCostSnapshot.toLocaleString()} Xu
                            </span>
                            <span style={{ padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: statusInfo.bg, color: statusInfo.color }}>
                                {statusInfo.label}
                            </span>
                        </div>

                        <div style={{ fontSize: 11, color: '#94A3B8', display: 'flex', justifyContent: 'space-between' }}>
                            <span>Mua: {formatDate(voucher.purchaseDate || voucher.createdAt)}</span>
                            <span>HSD: {formatDate(voucher.expiresAt)}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
