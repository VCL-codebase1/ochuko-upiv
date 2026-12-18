
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { brand } from '../../theme/brand';

import eyeImage from '../../../assets/splash/splash-final.png';

type OchukoLogoProps = {
    size?: number;
    variant?: 'horizontal' | 'vertical';
    showTagline?: boolean;
};

export function OchukoLogo({
    size = 36,
    variant = 'horizontal',
    showTagline = false,
}: OchukoLogoProps) {
    const isHorizontal = variant === 'horizontal';

    return (
        <View
            accessible
            accessibilityLabel="OCHUKO"
            style={[
                styles.container,
                {
                    flexDirection: isHorizontal
                        ? 'row'
                        : 'column',
                    gap: size * 0.16,
                },
            ]}
        >
            <Image
                source={eyeImage}
                style={{
                    width: size * (372 / 225),
                    height: size,
                }}
                contentFit="contain"
                transition={0}
                accessible={false}
            />

            <View style={styles.textContainer}>
                {/* <Text
                    style={[
                        styles.wordmark,
                        {
                            fontSize: size * 0.62,
                            letterSpacing: size * 0.045,
                        },
                    ]}
                >
                    OCHUKO
                </Text> */}

                {showTagline && (
                    <Text
                        style={[
                            styles.tagline,
                            {
                                fontSize: size * 0.2,
                                letterSpacing: size * 0.04,
                            },
                        ]}
                    >
                        UPIV-TRUSTECH
                    </Text>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },

    textContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },

    wordmark: {
        color: brand.colors.navy,
        fontWeight: '800',
        includeFontPadding: false,
    },

    tagline: {
        color: brand.colors.primary,
        fontWeight: '600',
        includeFontPadding: false,
        marginTop: 4,
    },
});
