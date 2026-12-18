import React from 'react';
import type { AvatarFrameAnimationType, AvatarFrameVisualMode } from '@shared';

interface AvatarFrameCirclePreviewProps {
    visualMode: AvatarFrameVisualMode;
    colors: string[];
    animationType?: AvatarFrameAnimationType;
    badgeIcon?: string;
    size?: number;
    avatarUrl?: string;
    initials?: string;
}

const KEYFRAMES_CSS = `
@keyframes afRingSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes afRingPulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.07); opacity: 0.85; } }
@keyframes afRingShimmer { 0% { transform: rotate(0deg); opacity: 0.92; } 50% { opacity: 1; } 100% { transform: rotate(360deg); opacity: 0.92; } }
`;

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const AvatarFrameCirclePreview: React.FC<AvatarFrameCirclePreviewProps> = ({
    visualMode,
    colors,
    animationType = 'none',
    badgeIcon,
    size = 52,
    avatarUrl,
    initials = '👤',
}) => {
    const palette = colors.length > 0 ? colors : ['#6366F1'];
    const animStyle: React.CSSProperties =
        visualMode === 'animated' && animationType === 'spin'
            ? { animation: 'afRingSpin 3.2s linear infinite' }
            : visualMode === 'animated' && animationType === 'pulse'
            ? { animation: 'afRingPulse 1.8s ease-in-out infinite' }
            : visualMode === 'animated' && animationType === 'shimmer'
            ? { animation: 'afRingShimmer 2.4s linear infinite' }
            : {};

    const renderArcs = () => {
        if (visualMode === 'solid') {
            return <circle cx={50} cy={50} r={RADIUS} fill="none" stroke={palette[0]} strokeWidth={8} />;
        }
        if (visualMode === 'split') {
            const half = CIRCUMFERENCE / 2;
            const c2 = palette[1] ?? palette[0];
            return (
                <g transform="rotate(-135 50 50)">
                    <circle
                        cx={50} cy={50} r={RADIUS} fill="none" stroke={palette[0]} strokeWidth={8}
                        strokeDasharray={`${half} ${half}`} strokeDashoffset={0} strokeLinecap="butt"
                    />
                    <circle
                        cx={50} cy={50} r={RADIUS} fill="none" stroke={c2} strokeWidth={8}
                        strokeDasharray={`${half} ${half}`} strokeDashoffset={-half} strokeLinecap="butt"
                    />
                </g>
            );
        }
        const segLen = CIRCUMFERENCE / palette.length;
        return (
            <g transform="rotate(-90 50 50)">
                {palette.map((color, idx) => (
                    <circle
                        key={`${color}-${idx}`}
                        cx={50} cy={50} r={RADIUS} fill="none" stroke={color} strokeWidth={8}
                        strokeDasharray={`${segLen + 0.6} ${CIRCUMFERENCE - segLen}`}
                        strokeDashoffset={-idx * segLen}
                        strokeLinecap="butt"
                    />
                ))}
                {visualMode === 'animated' && animationType === 'shimmer' && (
                    <circle
                        cx={50} cy={50} r={RADIUS} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={3}
                        strokeDasharray={`${CIRCUMFERENCE * 0.16} ${CIRCUMFERENCE * 0.84}`}
                        strokeLinecap="round"
                    />
                )}
            </g>
        );
    };

    const innerSize = Math.round(size * 0.74);

    return (
        <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <style>{KEYFRAMES_CSS}</style>
            <svg viewBox="0 0 100 100" width={size} height={size} style={{ position: 'absolute', inset: 0, ...animStyle }}>
                {visualMode === 'themed' && (
                    <circle cx={50} cy={50} r={48.5} fill="none" stroke={palette[palette.length - 1]} strokeOpacity={0.45} strokeWidth={1.5} />
                )}
                {renderArcs()}
            </svg>
            <div
                style={{
                    width: innerSize, height: innerSize, borderRadius: '50%', overflow: 'hidden',
                    background: '#0F172A', color: '#E2E8F0', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: Math.max(12, Math.round(size * 0.32)), fontWeight: 700,
                }}
            >
                {avatarUrl ? (
                    <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                    initials
                )}
            </div>
            {badgeIcon && (
                <span
                    style={{
                        position: 'absolute', right: -2, bottom: -2,
                        width: Math.max(18, Math.round(size * 0.34)), height: Math.max(18, Math.round(size * 0.34)),
                        borderRadius: '50%', background: '#0F172A', border: '1.5px solid #F8FAFC',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: Math.max(10, Math.round(size * 0.2)), lineHeight: 1,
                    }}
                >
                    {badgeIcon}
                </span>
            )}
        </div>
    );
};
