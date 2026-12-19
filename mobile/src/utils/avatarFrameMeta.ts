import type {
    AvatarFrameAnimationType, AvatarFrameDTO, AvatarFrameRarity, AvatarFrameSourcePool, AvatarFrameVisualMode,
} from '@shared';
import { apiService } from '../services/api';
import { getAvatarFrameStyle } from './seasonPassHelpers';

export interface ResolvedAvatarFrameMeta {
    frameId: string; name: string; rarity: AvatarFrameRarity; visualMode: AvatarFrameVisualMode;
    colors: string[]; animationType: AvatarFrameAnimationType; badgeIcon?: string;
}

const catalogMap = new Map<string, AvatarFrameDTO>();
const listeners = new Set<() => void>();
let inFlightLoad: Promise<AvatarFrameDTO[]> | null = null;

/**
 * Registers fetched avatar frames in the shared in-memory lookup map and notifies ring subscribers.
 * @param frames - Catalog frames returned by `GET /api/avatar-frames`
 */
export function registerAvatarFrameCatalog(frames: AvatarFrameDTO[]): void {
    for (const frame of frames) catalogMap.set(frame.frameId, frame);
    listeners.forEach((cb) => cb());
}

/**
 * Subscribes a component to live avatar frame catalog updates.
 * @param listener - Callback invoked whenever the catalog cache updates
 * @returns Unsubscribe function
 */
export function subscribeAvatarFrameCatalog(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/**
 * Ensures the in-memory avatar frame catalog is warmed once per session using a deduplicated API request.
 * @returns Cached or freshly fetched catalog frames
 */
export async function ensureAvatarFrameCatalog(): Promise<AvatarFrameDTO[]> {
    if (catalogMap.size > 0) return Array.from(catalogMap.values());
    if (!inFlightLoad) {
        inFlightLoad = apiService.getAvatarFrames()
            .then((res) => { registerAvatarFrameCatalog(res.frames); return res.frames; })
            .catch(() => [])
            .finally(() => { inFlightLoad = null; });
    }
    return inFlightLoad;
}

/**
 * Resolves visual metadata for a `frameId` from optional overrides, the live catalog cache, or `frame_season_*` fallback.
 * @param frameId - Equipped or previewed frame identifier
 * @param overrideFrame - Optional inline frame DTO
 * @returns Normalized visual metadata or null when no frame is set
 */
export function resolveAvatarFrameMeta(
    frameId?: string | null,
    overrideFrame?: Partial<AvatarFrameDTO> | null
): ResolvedAvatarFrameMeta | null {
    const resolvedId = overrideFrame?.frameId ?? frameId;
    if (!resolvedId) return null;
    const source = overrideFrame?.colors?.length ? overrideFrame : catalogMap.get(resolvedId) ?? overrideFrame;
    if (source?.colors?.length) {
        return {
            frameId: resolvedId, name: source.name ?? resolvedId, rarity: source.rarity ?? 'common',
            visualMode: source.visualMode ?? 'solid', colors: source.colors,
            animationType: source.animationType ?? 'none', badgeIcon: source.badgeIcon,
        };
    }
    if (resolvedId.startsWith('frame_season_')) {
        const legacy = getAvatarFrameStyle(resolvedId);
        const isPrestige = resolvedId.includes('prestige');
        const isFree = resolvedId.includes('free');
        const baseColor = legacy?.borderColor ?? '#F59E0B';
        return {
            frameId: resolvedId, name: legacy?.label ?? 'Khung Sổ Sứ Mệnh',
            rarity: isPrestige ? 'legend' : isFree ? 'common' : 'epic',
            visualMode: isFree ? 'solid' : isPrestige ? 'animated' : 'themed',
            colors: isFree ? [baseColor] : [baseColor, '#6366F1', '#EC4899'],
            animationType: isPrestige ? 'shimmer' : 'none', badgeIcon: legacy?.badgeIcon ?? '👑',
        };
    }
    const fb = getAvatarFrameStyle(resolvedId);
    return {
        frameId: resolvedId, name: fb?.label ?? resolvedId, rarity: 'common',
        visualMode: 'solid', colors: [fb?.borderColor ?? '#EC4899'], animationType: 'none', badgeIcon: fb?.badgeIcon,
    };
}

/**
 * Maps frame rarity to Vietnamese label and badge colors.
 * @param rarity - Frame rarity tier
 * @returns Vietnamese label, foreground color, and pill background color
 */
export function getFrameRarityMeta(rarity: AvatarFrameRarity): { label: string; color: string; bgColor: string } {
    switch (rarity) {
        case 'legend': return { label: 'Huyền Thoại', color: '#B45309', bgColor: '#FEF3C7' };
        case 'epic': return { label: 'Sử Thi', color: '#7C3AED', bgColor: '#EDE9FE' };
        case 'rare': return { label: 'Hiếm', color: '#0284C7', bgColor: '#E0F2FE' };
        default: return { label: 'Thường', color: '#475569', bgColor: '#F1F5F9' };
    }
}

/**
 * Maps frame source pool code to a Vietnamese category label.
 * @param pool - Frame source pool
 * @returns Vietnamese pool label
 */
export function getFramePoolLabel(pool: AvatarFrameSourcePool): string {
    switch (pool) {
        case 'chest': return 'Rương Bí Ẩn';
        case 'gacha': return 'Vòng Quay';
        case 'event': return 'Sự Kiện';
        case 'season_pass': return 'Sổ Sứ Mệnh';
        case 'vip': return '👑 Hạng Thương Gia';
    }
}
