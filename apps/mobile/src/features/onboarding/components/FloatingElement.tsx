
import type { ComponentRef, RefObject } from 'react';

import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';

import {
    Animated,
    Platform,
    StyleSheet,
    View,
} from 'react-native';

import { brand } from '../../../theme/brand';

import type {
    FloatingElementConfig,
} from '../data/floatingElements';

import {
    useFloatingAnimation,
} from '../hooks/useFloatingAnimation';

type FloatingElementProps = {
    config: FloatingElementConfig;
    width: number;
    height: number;
    active: boolean;
    slideIndex: number;
    reducedMotion?: boolean;
    progress?: Animated.AnimatedInterpolation<number>;

    blurTarget?: RefObject<ComponentRef<typeof View> | null>;
};

export function FloatingElement({
    config,
    width,
    height,
    active,
    slideIndex,
    reducedMotion = false,
    progress,
    blurTarget,
}: FloatingElementProps) {

    // Entrance and continuous floating animation.

    const animation = useFloatingAnimation({
        active,
        reducedMotion,

        entranceDistance: 110,
        entranceDuration: 850,
        entranceDelay: config.delay,

        floatAmplitude: config.amplitude,
        floatDuration: config.duration,

        rotation: config.rotation,
    });

    // Responsive card dimensions.

    const size = Math.min(
        config.size,
        width * 0.18,
    );

    const radius = size * 0.3;

    // Scroll-driven parallax.

    const translateX =
        progress && !reducedMotion
            ? progress.interpolate({
                inputRange: [
                    slideIndex - 1,
                    slideIndex,
                    slideIndex + 1,
                ],

                outputRange: [
                    config.parallax,
                    0,
                    -config.parallax,
                ],

                extrapolate: 'clamp',
            })
            : 0;

    // Native blur compatibility.

    const supportsNativeBlur =
        Platform.OS !== 'android' ||
        (
            Number(Platform.Version) >= 31 &&
            !!blurTarget
        );

    return (
        <Animated.View
            pointerEvents="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"

            style={[
                styles.card,
                {
                    width: size,
                    height: size,

                    borderRadius: radius,

                    left: Math.max(
                        0,
                        Math.min(
                            width - size,
                            width * config.x - size / 2,
                        ),
                    ),

                    top: Math.max(
                        config.amplitude,
                        Math.min(
                            height - size,
                            height * config.y - size / 2,
                        ),
                    ),

                    opacity: animation.opacity,

                    transform: [
                        { translateX },

                        {
                            translateY: animation.translateY,
                        },

                        {
                            scale: animation.scale,
                        },

                        {
                            rotate: animation.rotate,
                        },
                    ],
                },
            ]}
        >

            {/* Glass surface */}

            <View
                style={[
                    styles.glassSurface,
                    {
                        borderRadius: radius,
                    },
                ]}
            >

                {/* Native frosted background */}

                {supportsNativeBlur && (
                    <BlurView
                        intensity={38}
                        tint="light"

                        blurTarget={blurTarget}

                        blurMethod="dimezisBlurViewSdk31Plus"

                        blurReductionFactor={2}

                        style={StyleSheet.absoluteFill}
                    />
                )}

                {/* Translucent white glass tint */}

                <View
                    style={[
                        StyleSheet.absoluteFill,
                        styles.glassTint,

                        !supportsNativeBlur &&
                        styles.fallbackTint,
                    ]}
                />

                {/* Subtle upper glass reflection */}

                <View
                    style={[
                        styles.glassHighlight,
                        {
                            borderTopLeftRadius: radius,
                            borderTopRightRadius: radius,
                        },
                    ]}
                />

                {/* Subtle reflective inner edge */}

                <View
                    style={[
                        StyleSheet.absoluteFill,
                        styles.innerBorder,
                        {
                            borderRadius: radius,
                        },
                    ]}
                />

                {/* Sharp foreground icon */}

                <Image
                    source={config.image}
                    style={styles.icon}
                    contentFit="contain"
                    transition={0}
                    accessible={false}
                />

            </View>

        </Animated.View>
    );
}

const styles = StyleSheet.create({

    // Outer animated container.

    card: {
        position: 'absolute',

        backgroundColor: 'transparent',

        alignItems: 'center',
        justifyContent: 'center',

        shadowColor: brand.colors.navy,

        shadowOffset: {
            width: 0,
            height: 5,
        },

        shadowOpacity: 0.08,
        shadowRadius: 12,

        elevation: 3,
        zIndex: 2,
    },

    // Transparent glass container.

    glassSurface: {
        width: '100%',
        height: '100%',

        overflow: 'hidden',

        alignItems: 'center',
        justifyContent: 'center',

        backgroundColor: 'transparent',

        borderWidth: 0,
        borderColor: 'transparent',
    },

    // Selected 22% white glass tint.

    glassTint: {
        backgroundColor: 'rgba(255, 255, 255, 0.22)',
    },

    // Fallback for older Android devices.

    fallbackTint: {
        backgroundColor: 'rgba(235, 248, 246, 0.58)',
    },

    // Soft glass reflection.

    glassHighlight: {
        position: 'absolute',

        top: 0,
        left: 0,
        right: 0,

        height: '35%',

        backgroundColor: 'rgba(255, 255, 255, 0.08)',
    },

    // Reflective glass edge without a coloured border.

    innerBorder: {
        borderWidth: 0.8,

        borderTopColor: 'rgba(255, 255, 255, 0.65)',

        borderLeftColor: 'rgba(255, 255, 255, 0.40)',

        borderRightColor: 'rgba(255, 255, 255, 0.10)',

        borderBottomColor: 'rgba(255, 255, 255, 0.10)',
    },

    // Foreground icon.

    icon: {
        width: '76%',
        height: '76%',

        zIndex: 3,
    },

});
