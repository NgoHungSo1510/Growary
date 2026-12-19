import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { QuizRewardQueueAndHistoryResponseDTO, QuizRewardQueueSlotDTO } from '@shared';
import { weeklyRewardPoolService } from '../../services/weeklyRewardPoolService';
import { ConfirmModal } from '../common';
import { WeeklyRewardBundleCard } from './WeeklyRewardBundleCard';
import { QuizWeeklyHistorySection } from './QuizWeeklyHistorySection';

interface QuizSubTabConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: 'primary' | 'danger';
    onConfirm: () => Promise<void>;
}

const formatTopicProfileLabel = (topicNames: string[]): string => {
    if (topicNames.length === 0) return '📚 Tất cả chủ đề';
    if (topicNames.length === 1) return `📚 1 chuyên đề: ${topicNames[0]}`;
    return `📚 Trộn ${topicNames.length} chủ đề: ${topicNames.join(', ')}`;
};

/**
 * Sub-tab managing Quiz weekly rewards: conditional pending-confirm fast-create banner,
 * 3-slot FIFO reward queue with Reroll & manual enqueue, and historical Quiz contests with winners.
 */
export const QuizWeeklyRewardsSubTab: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const pendingSlotIdParam = searchParams.get('pendingSlotId');
    const navState = location.state as { pendingNotice?: string } | null;

    const [schedule, setSchedule] = useState<QuizRewardQueueAndHistoryResponseDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string; showBackToQuiz?: boolean } | null>(null);
    const [confirmState, setConfirmState] = useState<QuizSubTabConfirmState | null>(null);
    const [confirmLoading, setConfirmLoading] = useState(false);

    const loadSchedule = useCallback(async () => {
        setLoading(true);
        try {
            setSchedule(await weeklyRewardPoolService.getQuizSchedule(20));
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không thể tải hàng chờ & lịch sử thưởng Quiz' });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadSchedule(); }, [loadSchedule]);

    const clearPendingUrlParam = () => {
        if (!searchParams.has('pendingSlotId')) return;
        const next = new URLSearchParams(searchParams);
        next.delete('pendingSlotId');
        setSearchParams(next, { replace: true });
    };

    const runAction = async (key: string, fn: () => Promise<void>, fallbackErr: string) => {
        setBusyKey(key);
        setNotice(null);
        try {
            await fn();
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : fallbackErr });
        } finally {
            setBusyKey(null);
        }
    };

    const handleEnqueueSlot = () =>
        runAction('enqueue', async () => {
            const res = await weeklyRewardPoolService.enqueueQuizSlot();
            setNotice({ type: 'success', text: res.message || '✅ Đã thêm 1 suất thưởng Quiz vào hàng chờ.' });
            await loadSchedule();
        }, 'Không thể thêm suất thưởng vào hàng chờ');

    const handleRerollPending = (slot: QuizRewardQueueSlotDTO) =>
        runAction(`reroll-${slot._id}`, async () => {
            const res = await weeklyRewardPoolService.rerollQuizSlot(slot._id);
            setSchedule((prev) => (prev ? { ...prev, pendingSlot: res.slot } : prev));
            setNotice({ type: 'success', text: res.message || '🎲 Đã reroll gói thưởng & cấu hình cuộc thi Quiz!' });
        }, 'Lỗi reroll suất chờ xác nhận');

    const handleConfirmPending = (slot: QuizRewardQueueSlotDTO) =>
        runAction(`confirm-${slot._id}`, async () => {
            const res = await weeklyRewardPoolService.confirmPendingQuizSlot(slot._id);
            clearPendingUrlParam();
            setNotice({
                type: 'success',
                text: `✅ ${res.message || 'Đã chốt thưởng và tạo cuộc thi Quiz tuần!'} ("${res.event.title}")`,
                showBackToQuiz: true,
            });
            await loadSchedule();
        }, 'Không thể chốt thưởng & tạo cuộc thi');

    const requestCancelPending = (slot: QuizRewardQueueSlotDTO) => {
        setConfirmState({
            title: '✖ Hủy Tạo Cuộc Thi Quiz?',
            message: 'Suất thưởng chờ xác nhận này sẽ bị xóa và cuộc thi Quiz tuần sẽ không được tạo. Bạn chắc chắn muốn hủy?',
            confirmText: '✖ Hủy tạo cuộc thi',
            variant: 'danger',
            onConfirm: async () => {
                const res = await weeklyRewardPoolService.cancelPendingQuizSlot(slot._id);
                clearPendingUrlParam();
                setNotice({ type: 'success', text: res.message || 'Đã hủy suất thưởng chờ xác nhận.' });
                await loadSchedule();
            },
        });
    };

    const requestRerollQueued = (slot: QuizRewardQueueSlotDTO, index: number) => {
        setConfirmState({
            title: `🎲 Reroll Suất #${index + 1}?`,
            message: `Hệ thống sẽ random lại toàn bộ gói thưởng Top 1–2–3 cho Suất #${index + 1} theo cấu hình Kho Thưởng Tuần hiện tại.`,
            confirmText: '🎲 Reroll ngay',
            variant: 'primary',
            onConfirm: async () => {
                const res = await weeklyRewardPoolService.rerollQuizSlot(slot._id);
                setSchedule((prev) =>
                    prev ? { ...prev, queuedSlots: prev.queuedSlots.map((s) => (s._id === slot._id ? res.slot : s)) } : prev
                );
                setNotice({ type: 'success', text: res.message || `Đã reroll Suất #${index + 1}.` });
            },
        });
    };

    const executeConfirm = async () => {
        if (!confirmState) return;
        setConfirmLoading(true);
        try {
            await confirmState.onConfirm();
            setConfirmState(null);
        } catch (err: unknown) {
            setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại' });
            setConfirmState(null);
        } finally {
            setConfirmLoading(false);
        }
    };

    if (loading) {
        return <div className="card"><div className="card__body">⏳ Đang tải hàng chờ & lịch sử thưởng Quiz...</div></div>;
    }

    const pendingSlot = schedule?.pendingSlot ?? null;
    const queuedSlots = schedule?.queuedSlots ?? [];
    const maxQueueSize = schedule?.maxQueueSize ?? 3;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {notice && (
                <div
                    style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10,
                        padding: '10px 14px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                        background: notice.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)',
                        color: notice.type === 'error' ? '#991B1B' : '#065F46',
                    }}
                >
                    <span>{notice.text}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {notice.showBackToQuiz && (
                            <button type="button" className="btn btn--primary btn--sm" onClick={() => navigate('/events?tab=quiz')}>
                                ← Quay lại Quiz & Minigame
                            </button>
                        )}
                        <button type="button" onClick={() => setNotice(null)} style={{ background: 'none', color: 'inherit', fontWeight: 700 }}>
                            ✕
                        </button>
                    </div>
                </div>
            )}

            {pendingSlot && (
                <div className="card" style={{ border: '2px solid var(--accent)', background: '#FFFBEB' }}>
                    <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: 16, color: '#92400E' }}>⏳ Chờ Chốt Thưởng Tạo Cuộc Thi Quiz</h3>
                                <div style={{ fontSize: 12, color: '#78350F', marginTop: 4 }}>
                                    {navState?.pendingNotice ||
                                        (pendingSlotIdParam === pendingSlot._id
                                            ? 'Hàng chờ thưởng Quiz đang trống — đã random sẵn 1 gói thưởng & cấu hình cuộc thi. Bạn có thể bấm Reroll đến khi ưng ý rồi bấm Xác nhận chốt.'
                                            : 'Đang có 1 cuộc thi Quiz tuần chờ chốt gói thưởng trước khi tạo. Hãy Reroll nếu muốn đổi hoặc bấm Xác nhận chốt.')}
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button type="button" className="btn btn--secondary" disabled={busyKey !== null} onClick={() => void handleRerollPending(pendingSlot)}>
                                    {busyKey === `reroll-${pendingSlot._id}` ? '⏳ Đang reroll...' : '🎲 Reroll'}
                                </button>
                                <button type="button" className="btn btn--success" disabled={busyKey !== null} onClick={() => void handleConfirmPending(pendingSlot)}>
                                    {busyKey === `confirm-${pendingSlot._id}` ? '⏳ Đang tạo...' : '✅ Xác nhận chốt & Tạo cuộc thi'}
                                </button>
                                <button type="button" className="btn btn--danger" disabled={busyKey !== null} onClick={() => requestCancelPending(pendingSlot)}>
                                    ✖ Hủy tạo cuộc thi
                                </button>
                            </div>
                        </div>

                        {pendingSlot.pendingProfile && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                <span className="badge badge--info">❓ {pendingSlot.pendingProfile.questionsPerAttempt} câu/lượt</span>
                                <span className="badge badge--warning">🪙 +{pendingSlot.pendingProfile.rewardPerCorrect} xu/câu</span>
                                <span className="badge badge--success">{formatTopicProfileLabel(pendingSlot.pendingProfile.topicNames)}</span>
                            </div>
                        )}

                        <WeeklyRewardBundleCard rewards={pendingSlot.weeklyRewards} />
                    </div>
                </div>
            )}

            <div className="card">
                <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16 }}>📦 Hàng Chờ Thưởng Quiz ({queuedSlots.length} / {maxQueueSize} suất)</h3>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                                Thứ tự FIFO — khi tạo cuộc thi tuần mới, hệ thống tự động lấy Suất #1 ra dùng trước.
                            </div>
                        </div>
                        <button type="button" className="btn btn--primary" disabled={queuedSlots.length >= maxQueueSize || busyKey !== null} onClick={() => void handleEnqueueSlot()}>
                            {busyKey === 'enqueue' ? '⏳ Đang tạo...' : '+ Tạo thêm 1 suất'}
                        </button>
                    </div>

                    {queuedSlots.length === 0 ? (
                        <div style={{ padding: 14, borderRadius: 8, background: 'var(--content-bg)', fontSize: 13, color: 'var(--text-secondary)' }}>
                            Hàng chờ đang trống (0 / {maxQueueSize}). Bấm <strong>+ Tạo thêm 1 suất</strong> để chuẩn bị sẵn thưởng, hoặc bấm Tạo nhanh cuộc thi tuần ở tab Quiz để hệ thống tự random và hỏi xác nhận.
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {queuedSlots.map((slot, idx) => (
                                <div key={slot._id} style={{ padding: 12, borderRadius: 8, border: idx === 0 ? '1px solid var(--info)' : '1px solid var(--card-border)', background: 'var(--card-bg)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <strong style={{ fontSize: 14 }}>{idx === 0 ? 'Suất #1 — Ưu tiên dùng tiếp theo' : `Suất #${idx + 1}`}</strong>
                                            {idx === 0 && <span className="badge badge--info">FIFO Kế tiếp</span>}
                                        </div>
                                        <button type="button" className="btn btn--secondary btn--sm" disabled={busyKey !== null} onClick={() => requestRerollQueued(slot, idx)}>
                                            🎲 Reroll
                                        </button>
                                    </div>
                                    <WeeklyRewardBundleCard rewards={slot.weeklyRewards} compact />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <QuizWeeklyHistorySection history={schedule?.history ?? []} />

            <ConfirmModal
                isOpen={Boolean(confirmState)}
                title={confirmState?.title ?? ''}
                message={confirmState?.message ?? ''}
                confirmText={confirmState?.confirmText}
                variant={confirmState?.variant ?? 'primary'}
                isLoading={confirmLoading}
                onConfirm={() => void executeConfirm()}
                onClose={() => !confirmLoading && setConfirmState(null)}
            />
        </div>
    );
};

export default QuizWeeklyRewardsSubTab;
