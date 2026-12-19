import React from 'react';
import type { QuizWeeklyRewardsDTO, WeeklyWinnerSummaryDTO } from '@shared';
import { AvatarFrameCirclePreview } from '../warehouse/AvatarFrameCirclePreview';
import { TIERS } from './weeklyRewardPoolHelpers';

export interface WeeklyRewardBundleCardProps {
    rewards: QuizWeeklyRewardsDTO;
    winners?: WeeklyWinnerSummaryDTO[];
    isDistributed?: boolean;
    compact?: boolean;
}

const RARITY_COLOR_MAP: Record<string, string> = {
    common: '#64748B',
    rare: '#2563EB',
    epic: '#9333EA',
    legend: '#D97706',
    legendary: '#D97706',
};

const getRarityColor = (rarity: string, fallback?: string): string =>
    fallback || RARITY_COLOR_MAP[rarity.toLowerCase()] || '#475569';

/**
 * Reusable Top 1–2–3 weekly reward bundle display card (Mystery Box, Coins, XP, Tickets,
 * optional Avatar Frame preview, and optional distributed Top 1–2–3 winners).
 */
export const WeeklyRewardBundleCard: React.FC<WeeklyRewardBundleCardProps> = ({
    rewards,
    winners,
    isDistributed = false,
    compact = false,
}) => {
    const hasWinners = Boolean(winners && winners.length > 0);
    const pad = compact ? 10 : 12;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                    gap: compact ? 10 : 12,
                }}
            >
                {TIERS.map(({ key, label, accent }, idx) => {
                    const tier = rewards[key];
                    const rankNum = (idx + 1) as 1 | 2 | 3;
                    const winner = winners?.find((w) => w.rank === rankNum);
                    const boxColor = getRarityColor(tier.box.rarity, tier.box.color);

                    return (
                        <div
                            key={key}
                            style={{
                                padding: pad,
                                borderRadius: 8,
                                border: '1px solid var(--card-border)',
                                borderTop: `3px solid ${accent}`,
                                background: 'var(--content-bg)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                            }}
                        >
                            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
                                {label}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 13, fontWeight: 600 }}>
                                <span
                                    style={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: '50%',
                                        background: boxColor,
                                        display: 'inline-block',
                                        flexShrink: 0,
                                    }}
                                />
                                <span>🎁 {tier.box.name}</span>
                                <span
                                    className="badge"
                                    style={{
                                        background: `${boxColor}1A`,
                                        color: boxColor,
                                        fontSize: 11,
                                        padding: '1px 8px',
                                        textTransform: 'capitalize',
                                    }}
                                >
                                    {tier.box.rarity}
                                </span>
                            </div>

                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                🪙 {tier.coins.toLocaleString('vi-VN')} Xu • ⭐ {tier.xp.toLocaleString('vi-VN')} EXP • 🎟️ {tier.tickets} Vé
                            </div>

                            {tier.frame ? (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: 6,
                                        borderRadius: 6,
                                        background: 'var(--card-bg)',
                                        border: '1px solid var(--card-border)',
                                    }}
                                >
                                    <AvatarFrameCirclePreview
                                        visualMode={tier.frame.visualMode ?? 'solid'}
                                        colors={tier.frame.colors ?? ['#6366F1']}
                                        animationType={tier.frame.animationType ?? 'none'}
                                        badgeIcon={tier.frame.badgeIcon}
                                        size={compact ? 32 : 36}
                                    />
                                    <div style={{ fontSize: 12, minWidth: 0 }}>
                                        <div style={{ fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {tier.frame.name}
                                        </div>
                                        <span
                                            className="badge"
                                            style={{
                                                background: `${getRarityColor(tier.frame.rarity)}1A`,
                                                color: getRarityColor(tier.frame.rarity),
                                                fontSize: 10,
                                                padding: '0 6px',
                                                textTransform: 'capitalize',
                                            }}
                                        >
                                            {tier.frame.rarity}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    Không rớt khung avatar
                                </div>
                            )}

                            {hasWinners && (
                                <div
                                    style={{
                                        marginTop: 'auto',
                                        padding: '5px 8px',
                                        borderRadius: 6,
                                        background: winner ? 'var(--success-light)' : '#F1F5F9',
                                        color: winner ? '#065F46' : 'var(--text-muted)',
                                        fontSize: 12,
                                        fontWeight: 600,
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    {winner ? (
                                        <>
                                            <span>🏆 {winner.username}</span>
                                            <span>{winner.score.toLocaleString('vi-VN')} điểm</span>
                                        </>
                                    ) : (
                                        <span>— Không có hạng {rankNum}</span>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {isDistributed && !hasWinners && (
                <div
                    style={{
                        padding: '6px 10px',
                        borderRadius: 6,
                        background: '#F1F5F9',
                        color: 'var(--text-secondary)',
                        fontSize: 12,
                        fontWeight: 600,
                    }}
                >
                    ℹ️ Chưa có người tham gia
                </div>
            )}
        </div>
    );
};

export default WeeklyRewardBundleCard;
