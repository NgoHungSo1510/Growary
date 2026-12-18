import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import type { AvatarFrameDTO } from '@shared';
import { COLORS } from '../../theme';
import {
    ensureAvatarFrameCatalog,
    resolveAvatarFrameMeta,
    subscribeAvatarFrameCatalog,
} from '../../utils/avatarFrameMeta';

export interface AvatarFrameRingProps {
    frameId?: string | null;
    frame?: Partial<AvatarFrameDTO> | null;
    size?: number;
    ringWidth?: number;
    badgePosition?: 'bottom-right' | 'top-right';
    hideBadge?: boolean;
    children: React.ReactNode;
}

const VIEWBOX_SIZE = 100;
const CENTER = 50;

export const AvatarFrameRing = React.memo<AvatarFrameRingProps>(
    ({ frameId, frame, size = 64, ringWidth, badgePosition = 'bottom-right', hideBadge = false, children }) => {
        const [catalogTick, setCatalogTick] = useState(0);
        const animValue = useRef(new Animated.Value(0)).current;

        useEffect(() => {
            if (!frameId || Boolean(frame?.colors?.length)) {
                return undefined;
            }
            const unsub = subscribeAvatarFrameCatalog(() => setCatalogTick((t) => t + 1));
            void ensureAvatarFrameCatalog();
            return unsub;
        }, [frameId, frame?.colors?.length]);

        const meta = useMemo(() => {
            void catalogTick;
            return resolveAvatarFrameMeta(frameId, frame);
        }, [frameId, frame, catalogTick]);
        const isAnimated = meta?.visualMode === 'animated' && meta.animationType !== 'none';
        const animationType = meta?.animationType ?? 'none';

        useEffect(() => {
            animValue.setValue(0);
            if (!isAnimated) return;

            let loop: Animated.CompositeAnimation;
            if (animationType === 'spin' || animationType === 'shimmer') {
                loop = Animated.loop(
                    Animated.timing(animValue, {
                        toValue: 1,
                        duration: animationType === 'spin' ? 3200 : 2400,
                        easing: Easing.linear,
                        useNativeDriver: true,
                    })
                );
            } else {
                loop = Animated.loop(
                    Animated.sequence([
                        Animated.timing(animValue, {
                            toValue: 1,
                            duration: 900,
                            easing: Easing.inOut(Easing.ease),
                            useNativeDriver: true,
                        }),
                        Animated.timing(animValue, {
                            toValue: 0,
                            duration: 900,
                            easing: Easing.inOut(Easing.ease),
                            useNativeDriver: true,
                        }),
                    ])
                );
            }
            loop.start();
            return () => {
                loop.stop();
            };
        }, [isAnimated, animationType, meta?.frameId, animValue]);

        const strokePx = ringWidth ?? Math.max(3, Math.round(size * 0.075));
        const svgStrokeWidth = Math.min(12, Math.max(5, (strokePx / size) * VIEWBOX_SIZE));
        const radius = CENTER - svgStrokeWidth / 2 - 1;
        const circumference = 2 * Math.PI * radius;
        const innerSize = Math.max(16, size - strokePx * 2 - 2);
        const badgeSize = Math.max(16, Math.round(size * 0.3));

        const spinRotate = animValue.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
        const pulseScale = animValue.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
        const pulseOpacity = animValue.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] });

        const ringAnimStyle = useMemo(() => {
            if (!isAnimated) return undefined;
            if (animationType === 'spin' || animationType === 'shimmer') {
                return { transform: [{ rotate: spinRotate }] };
            }
            return { transform: [{ scale: pulseScale }], opacity: pulseOpacity };
        }, [isAnimated, animationType, spinRotate, pulseScale, pulseOpacity]);

        const boxStyle = useMemo(() => ({ width: size, height: size }), [size]);
        const innerBoxStyle = useMemo(
            () => ({ width: innerSize, height: innerSize, borderRadius: innerSize / 2 }),
            [innerSize]
        );
        const badgeBoxStyle = useMemo(
            () => ({
                width: badgeSize,
                height: badgeSize,
                borderRadius: badgeSize / 2,
                ...(badgePosition === 'top-right' ? { top: -2, right: -2 } : { bottom: -2, right: -2 }),
            }),
            [badgeSize, badgePosition]
        );
        const badgeTextStyle = useMemo(() => ({ fontSize: Math.max(9, Math.round(badgeSize * 0.56)) }), [badgeSize]);

        const renderSvgRing = () => {
            if (!meta) return null;
            const palette = meta.colors.length > 0 ? meta.colors : [COLORS.clayAccent2];

            if (meta.visualMode === 'solid') {
                return <Circle cx={CENTER} cy={CENTER} r={radius} fill="none" stroke={palette[0]} strokeWidth={svgStrokeWidth} />;
            }

            if (meta.visualMode === 'split') {
                const half = circumference / 2;
                const second = palette[1] ?? palette[0];
                return (
                    <G rotation={-135} origin={`${CENTER}, ${CENTER}`}>
                        <Circle
                            cx={CENTER} cy={CENTER} r={radius} fill="none" stroke={palette[0]}
                            strokeWidth={svgStrokeWidth} strokeDasharray={`${half} ${half}`}
                            strokeDashoffset={0} strokeLinecap="butt"
                        />
                        <Circle
                            cx={CENTER} cy={CENTER} r={radius} fill="none" stroke={second}
                            strokeWidth={svgStrokeWidth} strokeDasharray={`${half} ${half}`}
                            strokeDashoffset={-half} strokeLinecap="butt"
                        />
                    </G>
                );
            }

            const segLen = circumference / palette.length;
            return (
                <G rotation={-90} origin={`${CENTER}, ${CENTER}`}>
                    {meta.visualMode === 'themed' && (
                        <Circle
                            cx={CENTER} cy={CENTER} r={radius + svgStrokeWidth * 0.45}
                            fill="none" stroke={palette[palette.length - 1]} strokeOpacity={0.45} strokeWidth={1.5}
                        />
                    )}
                    {palette.map((color, idx) => (
                        <Circle
                            key={`${color}-${idx}`}
                            cx={CENTER} cy={CENTER} r={radius} fill="none" stroke={color}
                            strokeWidth={svgStrokeWidth} strokeDasharray={`${segLen + 0.8} ${circumference - segLen}`}
                            strokeDashoffset={-idx * segLen} strokeLinecap="butt"
                        />
                    ))}
                    {meta.visualMode === 'animated' && meta.animationType === 'shimmer' && (
                        <Circle
                            cx={CENTER} cy={CENTER} r={radius} fill="none" stroke="#FFFFFF" strokeOpacity={0.65}
                            strokeWidth={Math.max(2, svgStrokeWidth * 0.45)}
                            strokeDasharray={`${circumference * 0.16} ${circumference * 0.84}`}
                            strokeLinecap="round"
                        />
                    )}
                </G>
            );
        };

        return (
            <View style={[styles.container, boxStyle]}>
                {meta && (
                    <Animated.View pointerEvents="none" style={[styles.ringLayer, ringAnimStyle]}>
                        <Svg width={size} height={size} viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}>
                            {renderSvgRing()}
                        </Svg>
                    </Animated.View>
                )}
                <View style={[styles.innerSlot, innerBoxStyle]}>{children}</View>
                {!hideBadge && Boolean(meta?.badgeIcon) && (
                    <View pointerEvents="none" style={[styles.badgePill, badgeBoxStyle]}>
                        <Text style={badgeTextStyle}>{meta?.badgeIcon}</Text>
                    </View>
                )}
            </View>
        );
    }
);

AvatarFrameRing.displayName = 'AvatarFrameRing';

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    ringLayer: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
    innerSlot: {
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.warmBg,
    },
    badgePill: {
        position: 'absolute',
        backgroundColor: COLORS.tileBg,
        borderWidth: 1.5,
        borderColor: COLORS.clayCard,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
