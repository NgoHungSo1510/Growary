import React from 'react';
import { adminApi } from '../../services/api';
import type { VipTierInfo } from '../../types';

interface VipConfigTabProps {
    vipTiers: VipTierInfo[];
    setVipTiers: React.Dispatch<React.SetStateAction<VipTierInfo[]>>;
}

export const VipConfigTab: React.FC<VipConfigTabProps> = ({ vipTiers, setVipTiers }) => {
    const handleSaveVip = async () => {
        try {
            await adminApi.updateVipConfig(vipTiers);
            alert('Lưu cấu hình VIP thành công!');
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Lỗi không xác định';
            alert('Lỗi khi lưu VIP: ' + msg);
        }
    };

    const handleResetVip = async () => {
        const userId = prompt('Nhập ID User muốn reset VIP:');
        if (!userId) return;
        const tierStr = prompt('Nhập Tier muốn reset về (0-11, mặc định 0):', '0');
        const resetToTier = parseInt(tierStr || '0', 10);

        try {
            const res = await adminApi.resetVip(userId, resetToTier);
            alert(`Reset VIP thành công cho User: ${res.user?.username || userId}`);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Lỗi không xác định';
            alert('Lỗi khi reset VIP: ' + msg);
        }
    };

    const updateTierField = (
        idx: number,
        field: 'minSpending' | 'cashbackPercent' | 'discountPercent',
        rawValue: string
    ) => {
        const numeric = Number(rawValue);
        const safeValue = Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
        const clampedValue =
            field === 'minSpending' ? safeValue : Math.min(100, safeValue);

        setVipTiers((prev) =>
            prev.map((item, i) =>
                i === idx ? { ...item, [field]: clampedValue } : item
            )
        );
    };

    return (
        <div className="card">
            <div className="card__header">
                <h3 className="card__title">👑 Cấu hình Thẻ Hạng (VIP)</h3>
                <div style={{ display: 'flex', gap: 12 }}>
                    <button className="btn btn--danger" onClick={handleResetVip}>⚠️ Reset VIP User</button>
                    <button className="btn btn--primary" onClick={handleSaveVip}>💾 Lưu VIP</button>
                </div>
            </div>
            <div className="card__body" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', minWidth: 680 }}>
                    <thead>
                        <tr>
                            <th>Cấp</th>
                            <th>Icon</th>
                            <th>Tên hạng</th>
                            <th>Chi tiêu tối thiểu (G)</th>
                            <th>Hoàn tiền cuối tháng (%)</th>
                            <th>Chiết khấu mua hàng (%)</th>
                            <th>Màu sắc</th>
                        </tr>
                    </thead>
                    <tbody>
                        {vipTiers.map((tier, idx) => (
                            <tr key={tier.tier ?? idx}>
                                <td>{tier.tier}</td>
                                <td style={{ fontSize: '20px' }}>{tier.icon}</td>
                                <td style={{ fontWeight: 'bold', color: tier.color }}>{tier.name}</td>
                                <td>
                                    <input
                                        type="number"
                                        min={0}
                                        value={tier.minSpending}
                                        onChange={e => updateTierField(idx, 'minSpending', e.target.value)}
                                        style={{ width: 100, padding: 8 }}
                                    />
                                </td>
                                <td>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={tier.cashbackPercent}
                                        onChange={e => updateTierField(idx, 'cashbackPercent', e.target.value)}
                                        style={{ width: 80, padding: 8 }}
                                    />
                                </td>
                                <td>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={tier.discountPercent ?? 0}
                                        onChange={e => updateTierField(idx, 'discountPercent', e.target.value)}
                                        style={{ width: 80, padding: 8 }}
                                    />
                                </td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <div style={{ width: 20, height: 20, backgroundColor: tier.color, borderRadius: 4, border: '1px solid #334155' }}></div>
                                        <span>{tier.color}</span>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default VipConfigTab;
