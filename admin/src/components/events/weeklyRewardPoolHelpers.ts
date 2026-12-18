import type {
    AvatarFrameRarity,
    WeeklyPoolBoxRarity,
    WeeklyRarityWeightsDTO,
    WeeklyRewardPoolConfigDTO,
    WeeklyTierPoolConfigDTO,
} from '@shared';

export type TierKey = 'top1' | 'top2' | 'top3';
export type RangeField = 'coins' | 'xp' | 'tickets';

export const TIERS: Array<{ key: TierKey; label: string; accent: string }> = [
    { key: 'top1', label: '🥇 Top 1 (Vàng)', accent: '#F59E0B' },
    { key: 'top2', label: '🥈 Top 2 (Bạc)', accent: '#64748B' },
    { key: 'top3', label: '🥉 Top 3 (Đồng)', accent: '#D97706' },
];

export const BOX_RARITIES: Array<{ key: WeeklyPoolBoxRarity; label: string }> = [
    { key: 'common', label: 'Common' },
    { key: 'rare', label: 'Rare' },
    { key: 'epic', label: 'Epic' },
    { key: 'legendary', label: 'Legendary' },
];

export const RANGE_FIELDS: Array<{ field: RangeField; label: string; maxLimit: number }> = [
    { field: 'coins', label: 'Xu (Coins)', maxLimit: 100000 },
    { field: 'xp', label: 'EXP', maxLimit: 100000 },
    { field: 'tickets', label: 'Vé Gacha', maxLimit: 1000 },
];

export const FRAME_RARITIES: Array<{ key: AvatarFrameRarity; label: string; color: string }> = [
    { key: 'common', label: 'Common', color: '#94A3B8' },
    { key: 'rare', label: 'Rare', color: '#38BDF8' },
    { key: 'epic', label: 'Epic', color: '#A855F7' },
    { key: 'legend', label: 'Legend', color: '#F59E0B' },
];

export function readDraftNum(drafts: Record<string, string>, key: string, fallback: number): number {
    const raw = drafts[key];
    if (raw === undefined) return fallback;
    const trimmed = raw.trim();
    if (trimmed === '') return 0;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : 0;
}

export function clampDraftNum(raw: string, fallback: number, min: number, max: number, integer: boolean): number {
    const parsed = Number(raw.trim());
    if (raw.trim() === '' || !Number.isFinite(parsed)) return fallback;
    const clamped = Math.min(max, Math.max(min, parsed));
    return integer ? Math.round(clamped) : clamped;
}

export function validatePoolDraft(config: WeeklyRewardPoolConfigDTO | null, drafts: Record<string, string>): string[] {
    if (!config) return ['Đang tải...'];
    const errs: string[] = [];
    for (const { key, label } of TIERS) {
        const tier = config[key];
        const sum = BOX_RARITIES.reduce((acc, r) => acc + readDraftNum(drafts, `${key}.w.${r.key}`, tier.rarityWeights[r.key]), 0);
        if (Math.abs(sum - 100) > 0.001) errs.push(`${label}: Tổng tỉ lệ Rương phải = 100% (hiện tại ${sum}%)`);
        for (const { field, label: fLabel } of RANGE_FIELDS) {
            const minV = readDraftNum(drafts, `${key}.${field}.min`, tier[field].min);
            const maxV = readDraftNum(drafts, `${key}.${field}.max`, tier[field].max);
            if (minV < 0 || maxV < 0 || minV > maxV) errs.push(`${label} (${fLabel}): Min phải <= Max và >= 0`);
        }
        const chance = readDraftNum(drafts, `${key}.frameDropChance`, tier.frameDropChance);
        if (chance < 0 || chance > 100) errs.push(`${label}: Tỉ lệ rớt khung phải từ 0–100%`);
        if (chance > 0 && tier.frameRarities.length === 0) errs.push(`${label}: Cần chọn ít nhất 1 độ hiếm khung`);
    }
    const threshold = readDraftNum(drafts, 'ownerAlertThresholdPercent', config.ownerAlertThresholdPercent);
    if (threshold < 1 || threshold > 100) errs.push('Ngưỡng cảnh báo sở hữu phải từ 1–100%');
    return errs;
}

export function buildNormalizedPoolConfig(
    config: WeeklyRewardPoolConfigDTO,
    drafts: Record<string, string>
): WeeklyRewardPoolConfigDTO {
    const normalizeTier = (key: TierKey): WeeklyTierPoolConfigDTO => {
        const t = config[key];
        const w = (r: WeeklyPoolBoxRarity) =>
            clampDraftNum(drafts[`${key}.w.${r}`] ?? String(t.rarityWeights[r]), t.rarityWeights[r], 0, 100, false);
        const weights: WeeklyRarityWeightsDTO = { common: w('common'), rare: w('rare'), epic: w('epic'), legendary: w('legendary') };
        const range = (f: RangeField, maxL: number) => ({
            min: clampDraftNum(drafts[`${key}.${f}.min`] ?? String(t[f].min), t[f].min, 0, maxL, true),
            max: clampDraftNum(drafts[`${key}.${f}.max`] ?? String(t[f].max), t[f].max, 0, maxL, true),
        });
        return {
            ...t,
            rarityWeights: weights,
            coins: range('coins', 100000),
            xp: range('xp', 100000),
            tickets: range('tickets', 1000),
            frameDropChance: clampDraftNum(drafts[`${key}.frameDropChance`] ?? String(t.frameDropChance), t.frameDropChance, 0, 100, false),
        };
    };
    return {
        top1: normalizeTier('top1'),
        top2: normalizeTier('top2'),
        top3: normalizeTier('top3'),
        ownerAlertThresholdPercent: clampDraftNum(
            drafts['ownerAlertThresholdPercent'] ?? String(config.ownerAlertThresholdPercent),
            config.ownerAlertThresholdPercent,
            1,
            100,
            true
        ),
    };
}
