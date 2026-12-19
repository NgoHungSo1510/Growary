import React, { useCallback, useEffect, useState } from 'react';
import type { GachaWeeklyScheduleItemDTO, GachaWeeklyScheduleResponseDTO } from '@shared';
import { weeklyRewardPoolService } from '../../services/weeklyRewardPoolService';
import { ConfirmModal } from '../common';
import { WeeklyRewardBundleCard } from './WeeklyRewardBundleCard';

const formatWeekDate = (isoOrYmd?: string | null): string => {
    if (!isoOrYmd) return '—';
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrYmd.trim());
    if (ymdMatch) return `${ymdMatch[3]}/${ymdMatch[2]}/${ymdMatch[1]}`;
    const parsed = new Date(isoOrYmd);
    return Number.isNaN(parsed.getTime()) ? isoOrYmd : parsed.toLocaleDateString('vi-VN');
};

const formatDateTime = (iso?: string | null): string => {
    if (!iso) return '';
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleString('vi-VN');
};

const getGachaStatusBadge = (item: GachaWeeklyScheduleItemDTO): { cls: string; label: string } => {
    if (item.status === 'active') return { cls: 'badge--info', label: 'Đang diễn ra' };
    if (item.isDistributed || item.status === 'distributed') return { cls: 'badge--success', label: 'Đã tổng kết' };
    return { cls: 'badge--warning', label: 'Chưa tổng kết' };
};

/**
 * Sub-tab displaying Weekly Gacha next-week preview (with Reroll), current locked week,
 * and historical distributed weeks with Top 1–2–3 winners.
 */
export const GachaWeeklyRewardsSubTab: React.FC = () => {
    const [schedule, setSchedule] = useState<GachaWeeklyScheduleResponseDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [rerolling, setRerolling] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const loadSchedule = useCallback(async () => {
        setLoading(true);
        try {
            const data = await weeklyRewardPoolService.getGachaSchedule(20);
            setSchedule(data);
        } catch (err: unknown) {
            setNotice({
                type: 'error',
                text: err instanceof Error ? err.message : 'Không thể tải lịch thưởng Vòng quay tuần',
            });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadSchedule();
    }, [loadSchedule]);

    const handleConfirmReroll = async () => {
        setRerolling(true);
        setNotice(null);
        try {
            const res = await weeklyRewardPoolService.rerollNextWeekGacha();
            setSchedule((prev) => (prev ? { ...prev, nextWeek: res.nextWeek } : prev));
            setNotice({ type: 'success', text: res.message || '✅ Đã reroll phần thưởng Vòng quay tuần sau!' });
            setConfirmOpen(false);
        } catch (err: unknown) {
            setNotice({
                type: 'error',
                text: err instanceof Error ? err.message : 'Không thể reroll phần thưởng tuần sau',
            });
            setConfirmOpen(false);
        } finally {
            setRerolling(false);
        }
    };

    if (loading) {
        return <div className="card"><div className="card__body">⏳ Đang tải dữ liệu thưởng Vòng quay tuần...</div></div>;
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {notice && (
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 8,
                        background: notice.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)',
                        color: notice.type === 'error' ? '#991B1B' : '#065F46',
                        fontSize: 13,
                        fontWeight: 600,
                    }}
                >
                    <span>{notice.text}</span>
                    <button type="button" onClick={() => setNotice(null)} style={{ background: 'none', color: 'inherit', fontWeight: 700 }}>
                        ✕
                    </button>
                </div>
            )}

            {/* Top Section: Next Week Preview */}
            <div className="card" style={{ borderLeft: '4px solid var(--accent)' }}>
                <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16 }}>🔮 Thưởng Tuần Sau (Preview)</h3>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                                {schedule?.nextWeek
                                    ? `Chu kỳ: ${formatWeekDate(schedule.nextWeek.weekStart)} → ${formatWeekDate(schedule.nextWeek.weekEnd)}`
                                    : `Chu kỳ dự kiến bắt đầu từ ${formatWeekDate(schedule?.nextWeekStart)}`}
                            </div>
                        </div>
                        <button
                            type="button"
                            className="btn btn--primary"
                            disabled={rerolling || !schedule?.nextWeek}
                            onClick={() => setConfirmOpen(true)}
                        >
                            {rerolling ? '⏳ Đang reroll...' : '🎲 Reroll Tuần Sau'}
                        </button>
                    </div>

                    {schedule?.nextWeek ? (
                        <WeeklyRewardBundleCard rewards={schedule.nextWeek.weeklyRewards} />
                    ) : (
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                            Chưa có gói thưởng dự kiến cho tuần sau.
                        </div>
                    )}
                </div>
            </div>

            {/* Middle Section: Current Week (Locked) */}
            <div className="card" style={{ borderLeft: '4px solid var(--info)' }}>
                <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16 }}>🔒 Tuần Đang Diễn Ra</h3>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                                {schedule?.currentWeek
                                    ? `Chu kỳ: ${formatWeekDate(schedule.currentWeek.weekStart)} → ${formatWeekDate(schedule.currentWeek.weekEnd)}`
                                    : `Tuần hiện tại: ${formatWeekDate(schedule?.currentWeekStart)}`}
                            </div>
                        </div>
                        <span className="badge badge--warning">🔒 Đang diễn ra (Đã khóa — không thể sửa)</span>
                    </div>

                    {schedule?.currentWeek ? (
                        <WeeklyRewardBundleCard
                            rewards={schedule.currentWeek.weeklyRewards}
                            winners={schedule.currentWeek.winners}
                            isDistributed={schedule.currentWeek.isDistributed}
                        />
                    ) : (
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                            Chưa có sự kiện Vòng quay cho tuần hiện tại.
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Section: History */}
            <div className="card">
                <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <h3 style={{ margin: 0, fontSize: 16 }}>📜 Lịch Sử Thưởng Vòng Quay</h3>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            Hiển thị {schedule?.history.length ?? 0} tuần gần nhất
                        </span>
                    </div>

                    {!schedule || schedule.history.length === 0 ? (
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '12px 0' }}>
                            Chưa có lịch sử thưởng Vòng quay tuần.
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {schedule.history.map((item) => {
                                const statusBadge = getGachaStatusBadge(item);
                                return (
                                    <div
                                        key={item._id}
                                        style={{
                                            padding: 12,
                                            borderRadius: 8,
                                            border: '1px solid var(--card-border)',
                                            background: 'var(--card-bg)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 10,
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <strong style={{ fontSize: 14 }}>
                                                    📅 {formatWeekDate(item.weekStart)} → {formatWeekDate(item.weekEnd)}
                                                </strong>
                                                <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
                                                {item.status === 'active' && !item.isDistributed && (
                                                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>🏁 Đang đua top</span>
                                                )}
                                            </div>
                                            {item.distributedAt && (
                                                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                                    Tổng kết: {formatDateTime(item.distributedAt)}
                                                </span>
                                            )}
                                        </div>

                                        <WeeklyRewardBundleCard
                                            rewards={item.weeklyRewards}
                                            winners={item.winners}
                                            isDistributed={item.isDistributed}
                                            compact
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            <ConfirmModal
                isOpen={confirmOpen}
                title="🎲 Reroll Phần Thưởng Tuần Sau?"
                message="Hệ thống sẽ random lại toàn bộ gói thưởng Top 1 – Top 2 – Top 3 của Vòng quay tuần sau dựa trên cấu hình Kho Thưởng Tuần hiện tại. Tiếp tục?"
                confirmText="🎲 Reroll ngay"
                variant="primary"
                isLoading={rerolling}
                onConfirm={() => void handleConfirmReroll()}
                onClose={() => !rerolling && setConfirmOpen(false)}
            />
        </div>
    );
};

export default GachaWeeklyRewardsSubTab;
