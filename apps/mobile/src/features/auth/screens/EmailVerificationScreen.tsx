
import { useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';

import emailIllustration from
    '../../../../assets/auth/email-verification.webp';
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';

const CODE_LENGTH = 5;

type EmailVerificationScreenProps = {
    mode: 'preview' | 'live';
    onBack: () => void;
    onVerify: (code: string) => Promise<void>;
    onResend: () => Promise<void>;
};

export function EmailVerificationScreen({
    mode,
    onBack,
    onVerify,
    onResend,
}: EmailVerificationScreenProps) {
    const font = useTypography();

    const { height } = useWindowDimensions();

    const [code, setCode] = useState('');
    const [focused, setFocused] = useState(false);

    const [pending, setPending] = useState<
        'verify' | 'resend' | null
    >(null);

    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const isPreview = mode === 'preview';
    const isComplete = code.length === CODE_LENGTH;

    function handleCodeChange(value: string) {
        const digits = value
            .replace(/\D/g, '')
            .slice(0, CODE_LENGTH);

        setCode(digits);
        setError('');
        setNotice('');
    }

    async function handleVerify() {
        if (!isComplete || pending) {
            return;
        }

        setPending('verify');
        setError('');
        setNotice('');

        try {
            await onVerify(code);
        } catch {
            setError(
                'Unable to verify the code. Check it and try again.',
            );
        } finally {
            setPending(null);
        }
    }

    async function handleResend() {
        if (pending) {
            return;
        }

        setPending('resend');
        setError('');
        setNotice('');

        try {
            await onResend();

            setCode('');

            setNotice(
                isPreview
                    ? 'Preview code: 22222. No email was sent.'
                    : 'A new verification code has been sent.',
            );
        } catch {
            setError(
                'Unable to resend the code. Please try again.',
            );
        } finally {
            setPending(null);
        }
    }

    return (
        <LinearGradient
            colors={['#F4F5F6', '#EDF6F7', '#D9F2F2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.8 }}
            style={styles.container}
        >
            <SafeAreaView style={styles.safeArea}>
                <StatusBar barStyle="dark-content" />

                <KeyboardAvoidingView
                    style={styles.keyboardContainer}
                    behavior={
                        Platform.OS === 'ios' ? 'padding' : undefined
                    }
                >
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {/* Back button */}

                        <Pressable
                            onPress={onBack}
                            accessibilityRole="button"
                            accessibilityLabel="Go back"
                            disabled={pending !== null}
                            style={styles.backButton}
                        >
                            <Ionicons
                                name="arrow-back"
                                size={24}
                                color="#222222"
                            />
                        </Pressable>

                        {/* Email illustration */}

                        <View
                            style={[
                                styles.hero,
                                {
                                    paddingTop: Math.min(
                                        height * 0.13,
                                        110,
                                    ),
                                },
                            ]}
                        >
                            <Image
                                source={emailIllustration}
                                style={styles.illustration}
                                contentFit="contain"
                                accessible={false}
                                transition={0}
                            />

                            <Text
                                accessibilityRole="header"
                                style={[styles.heading, font('bold')]}
                            >
                                Verify your email
                            </Text>

                            <Text
                                style={[
                                    styles.description,
                                    font('regular'),
                                ]}
                            >
                                {!isPreview
                                    ? 'Development preview. Enter 222222 to continue. No email has been sent.'
                                    : "We've sent a verification code to your registered email address. Enter the code to continue."}
                            </Text>
                        </View>

                        {/* Verification code */}

                        <View style={styles.verificationContainer}>
                            <View style={styles.codeContainer}>
                                <View
                                    style={styles.codeRow}
                                    pointerEvents="none"
                                    accessible={false}
                                    accessibilityElementsHidden
                                    importantForAccessibility="no-hide-descendants"
                                >
                                    {Array.from(
                                        { length: CODE_LENGTH },
                                        (_, index) => {
                                            const digit = code[index];

                                            const isActive =
                                                focused && code.length === index;

                                            return (
                                                <View
                                                    key={index}
                                                    style={[
                                                        styles.codeBox,
                                                        digit && styles.filledCodeBox,
                                                        isActive && styles.activeCodeBox,
                                                        error && styles.errorCodeBox,
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.codeText,
                                                            font('medium'),
                                                            !digit && styles.placeholder,
                                                        ]}
                                                    >
                                                        {digit || '—'}
                                                    </Text>
                                                </View>
                                            );
                                        },
                                    )}
                                </View>

                                <TextInput
                                    value={code}
                                    onChangeText={handleCodeChange}
                                    onFocus={() => setFocused(true)}
                                    onBlur={() => setFocused(false)}
                                    keyboardType="number-pad"
                                    maxLength={CODE_LENGTH}
                                    textContentType="oneTimeCode"
                                    autoComplete="one-time-code"
                                    autoCorrect={false}
                                    caretHidden={true}
                                    cursorColor="transparent"
                                    selectionColor="transparent"
                                    underlineColorAndroid="transparent"
                                    editable={pending === null}
                                    accessibilityLabel="Six-digit email verification code"
                                    testID="email-verification-code"
                                    style={styles.hiddenInput}
                                />
                            </View>

                            {error !== '' && (
                                <Text
                                    accessibilityLiveRegion="polite"
                                    style={[styles.errorText, font('regular')]}
                                >
                                    {error}
                                </Text>
                            )}

                            {notice !== '' && (
                                <Text
                                    accessibilityLiveRegion="polite"
                                    style={[styles.noticeText, font('regular')]}
                                >
                                    {notice}
                                </Text>
                            )}

                            {/* Resend code */}

                            <Pressable
                                onPress={() => {
                                    void handleResend();
                                }}
                                disabled={pending !== null}
                                accessibilityRole="button"
                                accessibilityLabel="Resend verification code"
                                style={styles.resendContainer}
                            >
                                <Text
                                    style={[styles.resendText, font('regular')]}
                                >
                                    {pending === 'resend'
                                        ? 'Please wait...'
                                        : "Didn't receive a code? "}
                                    {pending !== 'resend' && (
                                        <Text
                                            style={[
                                                styles.resendLink,
                                                font('medium'),
                                            ]}
                                        >
                                            Resend code
                                        </Text>
                                    )}
                                </Text>
                            </Pressable>
                        </View>

                        {/* Verify email button */}

                        <View style={styles.footer}>
                            <GradientButton
                                label={
                                    pending === 'verify'
                                        ? 'Verifying...'
                                        : 'Verify email'
                                }
                                disabled={!isComplete || pending !== null}
                                onPress={() => {
                                    void handleVerify();
                                }}
                                testID="email-verification-submit"
                                style={[
                                    styles.verifyButton,
                                    !isComplete && styles.disabledButton,
                                ]}
                            />
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },

    safeArea: {
        flex: 1,
    },

    keyboardContainer: {
        flex: 1,
    },

    scrollContent: {
        flexGrow: 1,
        width: '100%',
        maxWidth: 520,
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 24,
    },

    backButton: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'flex-start',
    },

    hero: {
        alignItems: 'center',
    },

    heading: {
        fontSize: 24,
        lineHeight: 32,
        color: brand.colors.primary,
        textAlign: 'center',
        marginTop: 30,
    },

    description: {
        fontSize: 13,
        lineHeight: 18,
        color: '#666666',
        textAlign: 'center',
        maxWidth: 310,
        marginTop: 10,
    },

    verificationContainer: {
        marginTop: 44,
        alignItems: 'center',
    },

    codeContainer: {
        position: 'relative',
        width: '100%',
        maxWidth: 360,
    },

    codeRow: {
        flexDirection: 'row',
        width: '100%',
        gap: 8,
    },

    codeBox: {
        flex: 1,
        minHeight: 52,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#DCDCDC',
        backgroundColor: '#F0F0F0',
        alignItems: 'center',
        justifyContent: 'center',
    },
    illustration: {
        width: 150,
        height: 150,
    },
    filledCodeBox: {
        borderColor: '#A9CFCE',
        backgroundColor: '#EFF7F7',
    },

    activeCodeBox: {
        borderColor: brand.colors.primary,
        borderWidth: 1.5,
    },

    errorCodeBox: {
        borderColor: '#C34040',
    },

    codeText: {
        fontSize: 24,
        color: '#111111',
    },

    placeholder: {
        color: '#B5B5B5',
        fontSize: 20,
    },

    hiddenInput: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        opacity: 0.01,
        color: 'transparent',
        backgroundColor: 'transparent',
        borderWidth: 0,
        padding: 0,
        fontSize: 1,
    },


    resendContainer: {
        minHeight: 44,
        paddingHorizontal: 14,
        paddingVertical: 12,
        backgroundColor: 'rgba(235,235,235,0.55)',
        borderRadius: 12,
        justifyContent: 'center',
        marginTop: 32,
    },

    resendText: {
        fontSize: 12,
        color: '#333333',
        textAlign: 'center',
    },

    resendLink: {
        color: '#2072B4',
    },

    errorText: {
        color: '#B42318',
        fontSize: 12,
        lineHeight: 17,
        textAlign: 'center',
        marginTop: 12,
    },

    noticeText: {
        color: '#007F7C',
        fontSize: 12,
        lineHeight: 17,
        textAlign: 'center',
        marginTop: 12,
    },

    footer: {
        flexGrow: 1,
        justifyContent: 'flex-end',
        paddingTop: 40,
    },

    verifyButton: {
        minHeight: 58,
        elevation: 0,
        shadowOpacity: 0,
    },

    disabledButton: {
        backgroundColor: '#ABCDD1',
    },
});
