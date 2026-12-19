import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { WeeklyRewardPoolConfigSubTab } from './WeeklyRewardPoolConfigSubTab';
import { GachaWeeklyRewardsSubTab } from './GachaWeeklyRewardsSubTab';
import { QuizWeeklyRewardsSubTab } from './QuizWeeklyRewardsSubTab';

type RewardPoolSubTab = 'config' | 'gacha' | 'quiz';

const SUB_TABS: Array<{ key: RewardPoolSubTab; label: string }> = [
    { key: 'config', label: '⚙️ Cấu hình Tỷ lệ' },
    { key: 'gacha', label: '🎡 Thưởng Vòng quay' },
    { key: 'quiz', label: '🧠 Thưởng Quiz' },
];

const normalizeSubTab = (raw: string | null): RewardPoolSubTab => {
    if (raw === 'gacha' || raw === 'quiz' || raw === 'config') return raw;
    return 'config';
};

/**
 * 3-sub-tab Admin shell for 🏆 Kho Thưởng Tuần, synchronized with URL query params
 * (`?tab=reward-pool&subtab=config|gacha|quiz`).
 */
export const WeeklyRewardPoolTab: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const activeSubTab = normalizeSubTab(searchParams.get('subtab'));
    const hasPendingSlot = Boolean(searchParams.get('pendingSlotId'));

    const handleSelectSubTab = (subtab: RewardPoolSubTab) => {
        const next = new URLSearchParams(searchParams);
        next.set('tab', 'reward-pool');
        next.set('subtab', subtab);
        if (subtab !== 'quiz') {
            next.delete('pendingSlotId');
        }
        setSearchParams(next, { replace: true });
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
                <div
                    className="card__body"
                    style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                    }}
                >
                    <div>
                        <h2 style={{ margin: 0, fontSize: 18 }}>🏆 Kho Thưởng Tuần</h2>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            Quản lý tỷ lệ random thưởng, xem trước & reroll Vòng quay tuần sau, hàng chờ 3 suất Quiz và lịch sử người thắng cuộc.
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {SUB_TABS.map(({ key, label }) => {
                            const active = activeSubTab === key;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleSelectSubTab(key)}
                                    style={{
                                        padding: '8px 16px',
                                        borderRadius: 10,
                                        border: active ? '1px solid var(--accent)' : '1px solid var(--card-border)',
                                        background: active ? 'var(--accent)' : 'var(--card-bg)',
                                        color: active ? '#FFFFFF' : 'var(--text-secondary)',
                                        fontWeight: 700,
                                        fontSize: 13,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    <span>{label}</span>
                                    {key === 'quiz' && hasPendingSlot && (
                                        <span
                                            className="badge"
                                            style={{
                                                background: active ? '#FFFFFF' : '#FEE2E2',
                                                color: '#B91C1C',
                                                fontSize: 10,
                                                padding: '0 6px',
                                            }}
                                        >
                                            Chờ chốt
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {activeSubTab === 'config' && <WeeklyRewardPoolConfigSubTab />}
            {activeSubTab === 'gacha' && <GachaWeeklyRewardsSubTab />}
            {activeSubTab === 'quiz' && <QuizWeeklyRewardsSubTab />}
        </div>
    );
};

export default WeeklyRewardPoolTab;
