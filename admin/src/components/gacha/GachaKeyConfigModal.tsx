import React, { useEffect, useState } from 'react';
import { GachaTierKeyConfigDTO, GachaTierKeyRuleDTO } from '@shared';
import { gachaAdminService } from '../../services/gachaAdminService';

interface GachaKeyConfigModalProps {
    visible: boolean;
    onClose: () => void;
    onSaved?: () => void;
}

const DEFAULT_RULES: GachaTierKeyRuleDTO[] = [
    { tier: 1, minSpinsRequired: 20, hardPitySpins: 50 },
    { tier: 2, minSpinsRequired: 22, hardPitySpins: 52 },
    { tier: 3, minSpinsRequired: 25, hardPitySpins: 55 },
    { tier: 4, minSpinsRequired: 28, hardPitySpins: 58 },
    { tier: 5, minSpinsRequired: 30, hardPitySpins: 60 },
    { tier: 6, minSpinsRequired: 34, hardPitySpins: 64 },
    { tier: 7, minSpinsRequired: 38, hardPitySpins: 68 },
    { tier: 8, minSpinsRequired: 42, hardPitySpins: 72 },
    { tier: 9, minSpinsRequired: 45, hardPitySpins: 75 },
    { tier: 10, minSpinsRequired: 48, hardPitySpins: 78 },
    { tier: 11, minSpinsRequired: 50, hardPitySpins: 80 },
];

export const GachaKeyConfigModal: React.FC<GachaKeyConfigModalProps> = ({
    visible,
    onClose,
    onSaved,
}) => {
    const [maxTier, setMaxTier] = useState(12);
    const [rules, setRules] = useState<GachaTierKeyRuleDTO[]>(DEFAULT_RULES);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!visible) return;
        setErrorMsg('');
        setLoading(true);
        gachaAdminService
            .getTierKeyConfig()
            .then((res) => {
                const cfg: GachaTierKeyConfigDTO | undefined = res?.config;
                if (cfg) {
                    setMaxTier(cfg.maxTier || 12);
                    setRules(cfg.rules?.length ? cfg.rules : DEFAULT_RULES);
                }
            })
            .catch((err) => {
                setErrorMsg(err instanceof Error ? err.message : 'Không thể tải cấu hình chìa khóa');
            })
            .finally(() => setLoading(false));
    }, [visible]);

    if (!visible) return null;

    const updateRuleField = (
        tier: number,
        field: 'minSpinsRequired' | 'hardPitySpins',
        rawValue: string
    ) => {
        const parsed = Math.max(0, Math.floor(Number(rawValue) || 0));
        setRules((prev) =>
            prev.map((rule) => (rule.tier === tier ? { ...rule, [field]: parsed } : rule))
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        const invalid = rules.find(
            (r) => r.hardPitySpins > 0 && r.hardPitySpins < r.minSpinsRequired
        );
        if (invalid) {
            setErrorMsg(
                `Tầng ${invalid.tier}→${invalid.tier + 1}: Hard Pity (${invalid.hardPitySpins}) phải bằng 0 hoặc >= lượt tối thiểu (${invalid.minSpinsRequired}).`
            );
            return;
        }

        setSaving(true);
        try {
            await gachaAdminService.updateTierKeyConfig({ maxTier, rules });
            if (onSaved) onSaved();
            onClose();
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Lỗi lưu cấu hình chìa khóa');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="gm-modal-overlay" onClick={() => !saving && onClose()}>
            <div className="gm-modal gm-modal-wide" onClick={(e) => e.stopPropagation()}>
                <h2>🔑 Luật Chìa Khóa Lên Tầng (Tối đa Tầng {maxTier})</h2>
                <p className="gm-decay-rule">
                    User cần quay đủ số lượt tối thiểu ở mỗi tầng trước khi Chìa Khóa được mở khóa vào vòng quay. Đặt Hard Pity = 0 để tắt bảo hiểm.
                </p>

                {errorMsg && <div className="gm-error-banner">{errorMsg}</div>}

                <form onSubmit={handleSubmit}>
                    {loading ? (
                        <div className="gm-decay-empty">Đang tải cấu hình...</div>
                    ) : (
                        <div className="gm-decay-table-wrap">
                            <table className="gm-table">
                                <thead>
                                    <tr>
                                        <th>Chuyển tầng</th>
                                        <th>Lượt tối thiểu mở Chìa</th>
                                        <th>Hard Pity (0 = tắt)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rules.map((rule) => (
                                        <tr key={rule.tier}>
                                            <td>
                                                <span className="gm-tier-arrow">
                                                    Tầng {rule.tier} ➔ {rule.tier + 1}
                                                </span>
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={1000}
                                                    className="gm-key-input"
                                                    value={rule.minSpinsRequired}
                                                    onChange={(e) =>
                                                        updateRuleField(rule.tier, 'minSpinsRequired', e.target.value)
                                                    }
                                                />
                                            </td>
                                            <td>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={2000}
                                                    className="gm-key-input"
                                                    value={rule.hardPitySpins}
                                                    onChange={(e) =>
                                                        updateRuleField(rule.tier, 'hardPitySpins', e.target.value)
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="gm-form-actions">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
                            Đóng
                        </button>
                        <button type="submit" className="btn-primary" disabled={loading || saving}>
                            {saving ? 'Đang lưu...' : 'Lưu Cấu Hình'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
