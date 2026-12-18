import { useEffect, useState } from 'react';
import type { StreakShieldConfigDTO } from '@shared';
import { adminApi } from '../../services/api';

const DEFAULT_CONFIG: StreakShieldConfigDTO = {
    monthlyFreeShields: 3,
    rescueWindowDays: 3,
    coinCostMode: 'per_streak_day',
    coinCostAmount: 50,
};

export default function StreakShieldConfigBar() {
    const [config, setConfig] = useState<StreakShieldConfigDTO>(DEFAULT_CONFIG);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        let active = true;
        adminApi
            .getStreakShieldConfig()
            .then((res) => {
                if (active && res.config) {
                    setConfig(res.config);
                }
            })
            .catch((err: Error) => {
                if (active) setNotice({ type: 'error', text: err.message || 'Không tải được cấu hình Khiên' });
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleSave = async () => {
        try {
            setSaving(true);
            setNotice(null);
            const res = await adminApi.updateStreakShieldConfig(config);
            if (res.config) setConfig(res.config);
            setNotice({ type: 'success', text: 'Đã lưu cấu hình Khiên Streak!' });
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Lưu cấu hình thất bại';
            setNotice({ type: 'error', text: message });
        } finally {
            setSaving(false);
        }
    };

    const preview10DayCost =
        config.coinCostMode === 'flat' ? config.coinCostAmount : 10 * config.coinCostAmount;

    return (
        <div className="card" style={{ marginBottom: 18 }}>
            <div className="card__header">
                <span className="card__title">🛡️ Cấu hình Khiên Streak & Giá Coin Cứu Chuỗi</span>
                <button className="btn btn--primary" onClick={handleSave} disabled={loading || saving}>
                    {saving ? '⏳ Đang lưu...' : '💾 Lưu cấu hình Khiên'}
                </button>
            </div>
            <div className="card__body">
                {notice && (
                    <div
                        style={{
                            padding: '8px 12px',
                            borderRadius: 8,
                            marginBottom: 12,
                            fontSize: 13,
                            background: notice.type === 'success' ? '#dcfce7' : 'var(--danger-light)',
                            color: notice.type === 'success' ? '#166534' : '#991b1b',
                        }}
                    >
                        {notice.type === 'success' ? '✅ ' : '❌ '}
                        {notice.text}
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(140px, 1fr))', gap: 14 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Số Khiên miễn phí / tháng</label>
                        <input
                            type="number"
                            min={0}
                            max={31}
                            disabled={loading}
                            value={config.monthlyFreeShields}
                            onChange={(e) =>
                                setConfig({ ...config, monthlyFreeShields: Math.max(0, Number(e.target.value) || 0) })
                            }
                        />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Cửa sổ chờ cứu (ngày)</label>
                        <input
                            type="number"
                            min={1}
                            max={30}
                            disabled={loading}
                            value={config.rescueWindowDays}
                            onChange={(e) =>
                                setConfig({ ...config, rescueWindowDays: Math.max(1, Number(e.target.value) || 1) })
                            }
                        />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Kiểu tính giá Coin</label>
                        <select
                            disabled={loading}
                            value={config.coinCostMode}
                            onChange={(e) =>
                                setConfig({
                                    ...config,
                                    coinCostMode: e.target.value === 'flat' ? 'flat' : 'per_streak_day',
                                })
                            }
                        >
                            <option value="per_streak_day">Theo mỗi ngày streak</option>
                            <option value="flat">Giá cố định</option>
                        </select>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Số Coin</label>
                        <input
                            type="number"
                            min={0}
                            disabled={loading}
                            value={config.coinCostAmount}
                            onChange={(e) =>
                                setConfig({ ...config, coinCostAmount: Math.max(0, Number(e.target.value) || 0) })
                            }
                        />
                    </div>
                </div>

                <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
                    👀 Xem trước:{' '}
                    <strong style={{ color: '#f59e0b' }}>
                        Chuỗi 10 ngày ➔ {preview10DayCost.toLocaleString()} Xu
                    </strong>{' '}
                    ({config.coinCostMode === 'flat' ? 'Áp dụng giá cố định cho mọi độ dài chuỗi' : `${config.coinCostAmount.toLocaleString()} Xu × số ngày streak`})
                </div>
            </div>
        </div>
    );
}
