import React, { useEffect, useState } from 'react';
import { GachaTierDecayCandidateDTO, GachaTierDecayRunResultDTO } from '@shared';
import { gachaAdminService } from '../../services/gachaAdminService';

interface GachaTierDecayModalProps {
    visible: boolean;
    onClose: () => void;
    onCompleted?: () => void;
}

export const GachaTierDecayModal: React.FC<GachaTierDecayModalProps> = ({
    visible,
    onClose,
    onCompleted,
}) => {
    const [loading, setLoading] = useState(false);
    const [running, setRunning] = useState(false);
    const [candidates, setCandidates] = useState<GachaTierDecayCandidateDTO[]>([]);
    const [runResult, setRunResult] = useState<GachaTierDecayRunResultDTO | null>(null);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!visible) return;
        setRunResult(null);
        setErrorMsg('');
        setLoading(true);
        gachaAdminService
            .previewTierDecay()
            .then((res) => setCandidates(res.candidates || []))
            .catch((err) => {
                setErrorMsg(err instanceof Error ? err.message : 'Không thể tải danh sách kiểm tra hạ tầng');
            })
            .finally(() => setLoading(false));
    }, [visible]);

    if (!visible) return null;

    const handleRunDecay = async () => {
        setRunning(true);
        setErrorMsg('');
        try {
            const res = await gachaAdminService.runTierDecay();
            setRunResult(res);
            const refreshed = await gachaAdminService.previewTierDecay();
            setCandidates(refreshed.candidates || []);
            if (onCompleted) onCompleted();
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi chạy hạ cấp tầng');
        } finally {
            setRunning(false);
        }
    };

    return (
        <div className="gm-modal-overlay" onClick={onClose}>
            <div className="gm-modal gm-modal-wide" onClick={(e) => e.stopPropagation()}>
                <h2>⚡ Kiểm Tra &amp; Hạ Cấp Tầng Gacha (14 Ngày)</h2>
                <p className="gm-decay-rule">
                    Tầng 1 &amp; Tầng 3 giữ nguyên vĩnh viễn. Tầng 2 sau 14 ngày hạ về 1; Tầng 4–10 sau 14 ngày hạ 1 tầng nhưng chặn sàn ở Tầng 3.
                </p>

                {errorMsg && <div className="gm-error-banner">{errorMsg}</div>}

                {runResult && (
                    <div className="gm-decay-summary">
                        <span>Đã kiểm tra: <strong>{runResult.checkedUsers}</strong></span>
                        <span>Đã hạ tầng: <strong>{runResult.decayedCount}</strong></span>
                        <span>Backfill mốc mới: <strong>{runResult.backfilledCount}</strong></span>
                    </div>
                )}

                {loading ? (
                    <div className="gm-decay-empty">Đang quét danh sách user đủ điều kiện...</div>
                ) : candidates.length === 0 ? (
                    <div className="gm-decay-empty">
                        Không có user nào đủ điều kiện hạ cấp tầng tại thời điểm hiện tại.
                    </div>
                ) : (
                    <div className="gm-decay-table-wrap">
                        <table className="gm-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Tầng hiện tại ➔ Tầng mới</th>
                                    <th>Số ngày ở tầng</th>
                                </tr>
                            </thead>
                            <tbody>
                                {candidates.map((c) => (
                                    <tr key={c.userId}>
                                        <td>
                                            <div>{c.username}</div>
                                            <small className="gm-subtext">{c.email}</small>
                                        </td>
                                        <td>
                                            <span className="gm-tier-arrow">Tầng {c.currentTier} ➔ Tầng {c.nextTier}</span>
                                        </td>
                                        <td>{c.daysInTier} ngày</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="gm-form-actions">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={running}>
                        Đóng
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={handleRunDecay}
                        disabled={loading || running}
                    >
                        {running ? 'Đang xử lý...' : 'Chạy Hạ Cấp Ngay'}
                    </button>
                </div>
            </div>
        </div>
    );
};
