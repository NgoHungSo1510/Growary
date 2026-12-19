import React from 'react';
import type { QuizEventStatus, QuizWeeklyHistoryItemDTO } from '@shared';
import { WeeklyRewardBundleCard } from './WeeklyRewardBundleCard';

interface QuizWeeklyHistorySectionProps {
    history: QuizWeeklyHistoryItemDTO[];
}

const formatDate = (raw?: string): string => {
    if (!raw) return '—';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleDateString('vi-VN');
};

const getQuizStatusBadge = (item: QuizWeeklyHistoryItemDTO): { cls: string; label: string } => {
    if (item.isDistributed) return { cls: 'badge--success', label: '🏆 Đã tổng kết' };
    const map: Record<QuizEventStatus, { cls: string; label: string }> = {
        active: { cls: 'badge--info', label: 'Đang diễn ra' },
        upcoming: { cls: 'badge--warning', label: 'Sắp mở' },
        paused: { cls: 'badge--warning', label: '⏸️ Tạm dừng' },
        completed: { cls: 'badge--danger', label: 'Đã kết thúc' },
    };
    return map[item.status] ?? { cls: 'badge--info', label: item.status };
};

/**
 * Displays historical Quiz contests with their question/coin specs, topic chips,
 * Top 1–2–3 reward bundles, and distributed winners.
 */
export const QuizWeeklyHistorySection: React.FC<QuizWeeklyHistorySectionProps> = ({ history }) => {
    return (
        <div className="card">
            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 16 }}>📜 Lịch Sử Thưởng Quiz</h3>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Hiển thị {history.length} cuộc thi gần nhất
                    </span>
                </div>

                {history.length === 0 ? (
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        Chưa có cuộc thi Quiz nào gắn gói thưởng tuần.
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {history.map((item) => {
                            const badge = getQuizStatusBadge(item);
                            const topicList = item.topicNames && item.topicNames.length > 0 ? item.topicNames : [];
                            return (
                                <div
                                    key={item._id}
                                    style={{
                                        padding: 12,
                                        borderRadius: 8,
                                        border: '1px solid var(--card-border)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 10,
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <strong style={{ fontSize: 14 }}>{item.title}</strong>
                                                <span className={`badge ${badge.cls}`}>{badge.label}</span>
                                            </div>
                                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                                📅 {formatDate(item.weekStart || item.startTime)} → {formatDate(item.weekEnd || item.endTime)}
                                                {item.distributedAt ? ` • Tổng kết: ${new Date(item.distributedAt).toLocaleString('vi-VN')}` : ''}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                            <span className="badge badge--info">❓ {item.questionsPerAttempt} câu/lượt</span>
                                            <span className="badge badge--warning">🪙 +{item.rewardPerCorrect} xu/câu</span>
                                            {topicList.length > 0 ? (
                                                topicList.map((name) => (
                                                    <span key={name} className="badge" style={{ background: '#EEF2FF', color: '#3730A3' }}>
                                                        📚 {name}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="badge" style={{ background: '#F1F5F9', color: 'var(--text-secondary)' }}>
                                                    📚 Tất cả chủ đề
                                                </span>
                                            )}
                                        </div>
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
    );
};

export default QuizWeeklyHistorySection;
