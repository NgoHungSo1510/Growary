import type { AdminUserProfileDetailDTO } from '@shared';

export type ProfileSectionKey = 'shopVip' | 'seasonPass' | 'streak' | 'gacha' | 'eventsAndQuests';

interface UserProfileSectionTabsProps {
    profile: AdminUserProfileDetailDTO;
    activeSection: ProfileSectionKey;
}

const VOUCHER_STATUS_LABEL: Record<string, { text: string; cls: string }> = {
    active: { text: 'Chưa dùng', cls: 'badge badge--info' },
    pending_use: { text: 'Chờ duyệt', cls: 'badge badge--warning' },
    used: { text: 'Đã dùng', cls: 'badge badge--success' },
    expired: { text: 'Hết hạn', cls: 'badge badge--danger' },
};

function MetricTile({ label, value, color }: { label: string; value: string | number; color?: string }) {
    return (
        <div className="card" style={{ background: 'var(--content-bg)' }}>
            <div className="card__body" style={{ padding: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: 17, fontWeight: 700, color: color || 'var(--text-primary)' }}>{value}</div>
            </div>
        </div>
    );
}

function formatDate(val?: string | null): string {
    if (!val) return '—';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
}

export function UserProfileSectionTabs({ profile, activeSection }: UserProfileSectionTabsProps) {
    if (activeSection === 'shopVip') {
        const s = profile.shopVip;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span className="badge" style={{ background: s.vipColor, color: '#fff' }}>VIP {s.vipTier} — {s.vipTierName}</span>
                    <span className="badge badge--info">Hoàn tiền {s.cashbackPercent}%</span>
                    <span className="badge badge--warning">Giảm giá {s.discountPercent}%</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    <MetricTile label="Tổng chi tiêu" value={`${s.totalCoinsSpent.toLocaleString()} Xu`} color="#f59e0b" />
                    <MetricTile label="Chi tháng này" value={`${s.monthlySpending.toLocaleString()} Xu`} />
                    <MetricTile label="Cashback chờ" value={`${s.pendingCashback.toLocaleString()} Xu`} color="#10b981" />
                    <MetricTile label="Còn để lên hạng" value={s.coinsToNextTier !== null ? `${s.coinsToNextTier.toLocaleString()} Xu` : 'Tối đa'} />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
                    <span className="badge badge--info">Chưa dùng: {s.voucherCounts.active}</span>
                    <span className="badge badge--warning">Chờ duyệt: {s.voucherCounts.pending_use}</span>
                    <span className="badge badge--success">Đã dùng: {s.voucherCounts.used}</span>
                    <span className="badge badge--danger">Hết hạn: {s.voucherCounts.expired}</span>
                    <span className="badge">Tổng: {s.voucherCounts.total}</span>
                </div>
                {s.recentVouchers.length > 0 && (
                    <table>
                        <thead><tr><th>Mã</th><th>Sản phẩm</th><th>Giá</th><th>Trạng thái</th><th>Ngày mua</th></tr></thead>
                        <tbody>
                            {s.recentVouchers.map((v) => {
                                const st = VOUCHER_STATUS_LABEL[v.status] || { text: v.status, cls: 'badge' };
                                return (
                                    <tr key={v._id}>
                                        <td><code>{v.code}</code></td>
                                        <td>{v.rewardTitle}</td>
                                        <td>{v.pointCostSnapshot.toLocaleString()} Xu</td>
                                        <td><span className={st.cls}>{st.text}</span></td>
                                        <td>{formatDate(v.purchaseDate)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        );
    }

    if (activeSection === 'seasonPass') {
        const sp = profile.seasonPass;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <strong>{sp.seasonTitle || 'Chưa tham gia mùa nào'}</strong>
                    {sp.seasonCode && <span className="badge badge--info">{sp.seasonCode}</span>}
                    <span className={sp.isEliteUnlocked ? 'badge badge--warning' : 'badge'}>
                        {sp.isEliteUnlocked ? `Elite (${sp.eliteUnlockedVia || 'mở khóa'})` : 'Free Track'}
                    </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    <MetricTile label="Cấp hiện tại" value={`Lv.${sp.currentLevel} (Max ${sp.highestLevelReached})`} color="#6366f1" />
                    <MetricTile label="Tổng Pass XP" value={sp.totalPassXp.toLocaleString()} />
                    <MetricTile label="Két sắt mùa" value={`${sp.vaultCoins.toLocaleString()} Xu`} color="#f59e0b" />
                    <MetricTile label="Rương dư" value={sp.claimedOverflowChests} />
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                    <span>Đã gửi két: <strong>{sp.vaultDepositedTotal.toLocaleString()} Xu</strong></span>
                    <span>• Đã rút két: <strong>{sp.vaultWithdrawnTotal.toLocaleString()} Xu</strong></span>
                    <span>• Quà Free: <strong>{sp.claimedFreeCount}</strong></span>
                    <span>• Quà Elite: <strong>{sp.claimedEliteCount}</strong></span>
                </div>
            </div>
        );
    }

    if (activeSection === 'streak') {
        const st = profile.streak;
        const sh = st.streakShieldInfo;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    <MetricTile label="🔥 Streak hiện tại" value={`${st.currentStreak} ngày`} color="#ef4444" />
                    <MetricTile label="🏆 Dài nhất" value={`${st.longestStreak} ngày`} />
                    <MetricTile label="🛡️ Khiên tháng này" value={`${sh.remaining}/${sh.limit} (Đã dùng ${sh.used})`} color="#3b82f6" />
                    <MetricTile label="🎖️ Mốc đã nhận" value={st.claimedMilestonesCount} color="#10b981" />
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={sh.inRescueWindow ? 'badge badge--warning' : 'badge badge--success'}>
                        {sh.inRescueWindow ? `Đang chờ cứu (Giá ${sh.rescueCost.toLocaleString()} Xu)` : 'Không trong cửa sổ cứu'}
                    </span>
                    <span className={st.pendingPenaltiesCount > 0 ? 'badge badge--danger' : 'badge'}>
                        Phạt chờ: {st.pendingPenaltiesCount} ({st.pendingPenaltiesTotalAmount.toLocaleString()} Xu)
                    </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>Lần dùng khiên cuối: <strong>{formatDate(sh.lastShieldUsedDate)}</strong></div>
                    <div>Hạn cứu chuỗi: <strong>{formatDate(sh.rescueDeadline)}</strong></div>
                    <div>Ngày lỡ streak: <strong>{formatDate(st.missedStreakDate)}</strong></div>
                    <div>Grace Period: <strong>{st.streakGracePeriod ? 'Đang bật' : 'Không'}</strong></div>
                </div>
            </div>
        );
    }

    if (activeSection === 'gacha') {
        const g = profile.gacha;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                    <MetricTile label="🎡 Tầng Gacha" value={`Tầng ${g.gachaTier}`} color="#8b5cf6" />
                    <MetricTile label="🎟️ Vé Gacha" value={g.gachaTickets} color="#10b981" />
                    <MetricTile label="⏳ Còn trước hạ tầng" value={g.daysUntilDecay !== null ? `${g.daysUntilDecay} ngày` : 'An toàn'} />
                    <MetricTile label="🎲 Tổng lượt quay" value={g.totalSpinsAllTime} />
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 13, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                    <span>Đã ở tầng: <strong>{g.daysInCurrentTier} ngày</strong></span>
                    <span>• Điểm tuần: <strong>{g.currentWeekScore}</strong></span>
                    <span>• Quay tuần: <strong>{g.currentWeekSpins}</strong></span>
                    <span>• Hiếm nhất tuần: <strong>{g.currentWeekBestRarity || '—'}</strong></span>
                </div>
                {g.recentSpins.length > 0 && (
                    <table>
                        <thead><tr><th>Phần thưởng</th><th>Loại</th><th>Độ hiếm</th><th>Tầng</th><th>Thời gian</th></tr></thead>
                        <tbody>
                            {g.recentSpins.map((sp) => (
                                <tr key={sp._id}>
                                    <td>{sp.itemName}</td>
                                    <td>{sp.type}</td>
                                    <td><span className="badge badge--info">{sp.rarity}</span></td>
                                    <td>T{sp.tier}</td>
                                    <td>{formatDate(sp.createdAt)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        );
    }

    const eq = profile.eventsAndQuests;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                <MetricTile label="🐉 Boss đang mở" value={eq.activeBoss ? eq.activeBoss.bossTitle : 'Chưa tham gia'} color="#ef4444" />
                <MetricTile label="📚 BST Boss" value={`${eq.bossCollectionsUnlocked} mở / ${eq.bossCollectionsCompleted} xong`} />
                <MetricTile label="❓ Quiz (Best)" value={`${eq.quizAttemptsTotal} lần (${eq.quizBestScore}đ)`} color="#3b82f6" />
                <MetricTile label="📋 Nhiệm vụ hôm nay" value={`${eq.todayPlan.completedTasks}/${eq.todayPlan.totalTasks}`} color="#10b981" />
            </div>
            {eq.activeBoss && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Sát thương Boss: <strong>{eq.activeBoss.totalDamageDealt.toLocaleString()}</strong> • Xu tích lũy: <strong>{eq.activeBoss.accumulatedCoins.toLocaleString()}</strong> • Điểm đánh: <strong>{eq.activeBoss.attackPoints}</strong>
                </div>
            )}
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Tổng xu Quiz: <strong>{eq.quizTotalCoinsEarned.toLocaleString()} Xu</strong> • XP kế hoạch hôm nay: <strong>{eq.todayPlan.totalPointsEarned}</strong>
            </div>
        </div>
    );
}
