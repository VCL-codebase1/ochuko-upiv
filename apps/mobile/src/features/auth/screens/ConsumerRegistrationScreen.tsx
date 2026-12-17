
import { useState } from 'react';

import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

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
    type TextInputProps,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';

import logo from '../../../../assets/splash/splash-final.png';

type FormValues = {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
};

type FormErrors = Partial<
    Record<keyof FormValues | 'terms', string>
>;

export type ConsumerRegistrationPayload = Omit<
    FormValues,
    'confirmPassword'
> & {
    acceptedTerms: boolean;
};

type ConsumerRegistrationScreenProps = {
    onSubmit: (values: ConsumerRegistrationPayload) => void;
    onSignIn: () => void;
};

const initialValues: FormValues = {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
};

function validate(
    values: FormValues,
    acceptedTerms: boolean,
): FormErrors {
    const errors: FormErrors = {};

    if (!values.firstName.trim()) {
        errors.firstName = 'Enter your first name.';
    }

    if (!values.lastName.trim()) {
        errors.lastName = 'Enter your last name.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
        errors.email = 'Enter a valid email address.';
    }

    const phone = values.phone.replace(/[\s()-]/g, '');

    if (!/^\+?\d{7,15}$/.test(phone)) {
        errors.phone = 'Enter a valid phone number.';
    }

    if (!values.password) {
        errors.password = 'Enter a password.';
    }

    if (!values.confirmPassword) {
        errors.confirmPassword = 'Confirm your password.';
    } else if (values.password !== values.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
    }

    if (!acceptedTerms) {
        errors.terms = 'You must accept the terms to continue.';
    }

    return errors;
}

type FormFieldProps = TextInputProps & {
    label: string;
    error?: string;
};

function FormField({
    label,
    error,
    ...inputProps
}: FormFieldProps) {
    const font = useTypography();

    return (
        <View style={styles.field}>
            <Text style={[styles.label, font('medium')]}>
                {label}
                <Text style={styles.required}>*</Text>
            </Text>

            <TextInput
                {...inputProps}
                accessibilityLabel={label}
                placeholderTextColor="#858585"
                style={[
                    styles.input,
                    font('regular'),
                    error && styles.invalidInput,
                ]}
            />

            {error && (
                <Text
                    accessibilityLiveRegion="polite"
                    style={[styles.errorText, font('regular')]}
                >
                    {error}
                </Text>
            )}
        </View>
    );
}

export function ConsumerRegistrationScreen({
    onSubmit,
    onSignIn,
}: ConsumerRegistrationScreenProps) {
    const font = useTypography();

    const [values, setValues] =
        useState<FormValues>(initialValues);

    const [acceptedTerms, setAcceptedTerms] = useState(false);

    const [submitted, setSubmitted] = useState(false);

    const errors = submitted
        ? validate(values, acceptedTerms)
        : {};

    function updateField(
        field: keyof FormValues,
        value: string,
    ) {
        setValues((previous) => ({
            ...previous,
            [field]: value,
        }));
    }

    function handleSubmit() {
        setSubmitted(true);

        const validationErrors = validate(
            values,
            acceptedTerms,
        );

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        onSubmit({
            firstName: values.firstName.trim(),
            lastName: values.lastName.trim(),
            email: values.email.trim(),
            phone: values.phone.trim(),
            password: values.password,
            acceptedTerms,
        });
    }

    return (
        <SafeAreaView style={styles.container}>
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
                    keyboardDismissMode="on-drag"
                >
                    {/* OCHUKO branding */}

                    <View style={styles.logoContainer}>
                        <Image
                            source={logo}
                            style={styles.logo}
                            contentFit="contain"
                            accessible={false}
                        />

                        <Text
                            style={[styles.wordmark, font('semibold')]}
                        >
                            OCHUKO
                        </Text>
                    </View>

                    {/* Introduction */}

                    <View style={styles.introduction}>
                        <Text
                            accessibilityRole="header"
                            style={[styles.heading, font('bold')]}
                        >
                            Create your account
                        </Text>

                        <Text
                            style={[styles.description, font('regular')]}
                        >
                            Enter your details to get started with OCHUKO.
                        </Text>
                    </View>

                    {/* Registration form */}

                    <View style={styles.form}>
                        <FormField
                            label="First Name"
                            placeholder="Enter first name"
                            value={values.firstName}
                            onChangeText={(value) =>
                                updateField('firstName', value)
                            }
                            error={errors.firstName}
                            autoCapitalize="words"
                            autoComplete="given-name"
                            testID="registration-first-name"
                        />

                        <FormField
                            label="Last Name"
                            placeholder="Enter last name"
                            value={values.lastName}
                            onChangeText={(value) =>
                                updateField('lastName', value)
                            }
                            error={errors.lastName}
                            autoCapitalize="words"
                            autoComplete="family-name"
                            testID="registration-last-name"
                        />

                        <FormField
                            label="Email address"
                            placeholder="name@example.com"
                            value={values.email}
                            onChangeText={(value) =>
                                updateField('email', value)
                            }
                            error={errors.email}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="email"
                            testID="registration-email"
                        />

                        <FormField
                            label="Phone number"
                            placeholder="+234 800 000 0000"
                            value={values.phone}
                            onChangeText={(value) =>
                                updateField('phone', value)
                            }
                            error={errors.phone}
                            keyboardType="phone-pad"
                            autoComplete="tel"
                            testID="registration-phone"
                        />

                        <FormField
                            label="Password"
                            placeholder="Create a password"
                            value={values.password}
                            onChangeText={(value) =>
                                updateField('password', value)
                            }
                            error={errors.password}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            testID="registration-password"
                        />

                        <FormField
                            label="Confirm password"
                            placeholder="Re-enter password"
                            value={values.confirmPassword}
                            onChangeText={(value) =>
                                updateField('confirmPassword', value)
                            }
                            error={errors.confirmPassword}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            testID="registration-confirm-password"
                        />
                    </View>

                    {/* Terms and conditions */}

                    <Pressable
                        onPress={() =>
                            setAcceptedTerms((previous) => !previous)
                        }
                        accessibilityRole="checkbox"
                        accessibilityState={{
                            checked: acceptedTerms,
                        }}
                        accessibilityLabel="I agree to OCHUKO's Terms of Service and Privacy Policy"
                        testID="registration-accept-terms"
                        style={styles.termsContainer}
                    >
                        <View
                            style={[
                                styles.checkbox,
                                acceptedTerms && styles.checkboxSelected,
                            ]}
                        >
                            {acceptedTerms && (
                                <Ionicons
                                    name="checkmark"
                                    size={13}
                                    color="#FFFFFF"
                                />
                            )}
                        </View>

                        <Text
                            style={[styles.termsText, font('regular')]}
                        >
                            I agree to OCHUKO's Terms of Service and Privacy
                            Policy.
                        </Text>
                    </Pressable>

                    {errors.terms && (
                        <Text
                            accessibilityLiveRegion="polite"
                            style={[styles.errorText, font('regular')]}
                        >
                            {errors.terms}
                        </Text>
                    )}

                    {/* Create account */}

                    <GradientButton
                        label="Create an account"
                        onPress={handleSubmit}
                        testID="registration-submit"
                        style={styles.submitButton}
                    />

                    {/* Sign in */}

                    <View style={styles.footer}>
                        <Text
                            style={[styles.footerText, font('regular')]}
                        >
                            Already have an account?{' '}
                            <Text
                                accessibilityRole="link"
                                onPress={onSignIn}
                                style={[styles.signInLink, font('medium')]}
                            >
                                Sign in
                            </Text>
                        </Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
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
        paddingTop: 16,
        paddingBottom: 24,
    },

    logoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },

    logo: {
        width: 24,
        height: 24,
    },

    wordmark: {
        fontSize: 17,
        color: brand.colors.primary,
    },

    introduction: {
        marginTop: 34,
    },

    heading: {
        fontSize: 25,
        lineHeight: 30,
        color: '#232323',
        // maxWidth: 220,
    },

    description: {
        fontSize: 13,
        lineHeight: 18,
        color: '#717070',
        maxWidth: 250,
        marginTop: 8,
    },

    form: {
        marginTop: 34,
        gap: 16,
    },

    field: {
        gap: 8,
    },

    label: {
        fontSize: 13,
        color: '#222222',
    },

    required: {
        color: '#C34040',
    },

    input: {
        width: '100%',
        minHeight: 50,
        borderRadius: 12,
        backgroundColor: '#FAFAFA',
        borderWidth: 1,
        borderColor: '#F0F0F0',
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 13,
        color: '#222222',
    },

    invalidInput: {
        borderColor: '#C34040',
    },

    errorText: {
        fontSize: 11,
        lineHeight: 16,
        color: '#B42318',
    },

    termsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 12,
        minHeight: 44,
    },

    checkbox: {
        width: 16,
        height: 16,
        borderRadius: 5,
        borderWidth: 1,
        borderColor: brand.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },

    checkboxSelected: {
        backgroundColor: brand.colors.primary,
    },

    termsText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 17,
        color: '#666666',
    },

    submitButton: {
        marginTop: 20,
        elevation: 0,
        shadowOpacity: 0,
    },

    footer: {
        alignItems: 'center',
        marginTop: 24,
        marginBottom: 12,
    },

    footerText: {
        fontSize: 12,
        color: '#717070',
        textAlign: 'center',
    },

    signInLink: {
        color: '#007F7C',
    },
});
