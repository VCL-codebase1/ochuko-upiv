import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import {
  Alert,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';
import logo from '../../../../assets/splash/splash-final.png';

import {
  BUSINESS_CATEGORIES,
  INDUSTRIES,
  RELATIONSHIPS,
  buildBusinessSubmission,
  changeCategoryValues,
  emptyBusinessDocuments,
  emptyBusinessValues,
  validateBusinessStep,
  validateSelectedDocument,
  type BusinessCategory,
  type BusinessErrors,
  type BusinessRegistrationSubmission,
  type BusinessStep,
  type BusinessValues,
  type DocumentGroup,
  type SelectedDocument,
} from './businessRegistrationForm';

type BusinessRegistrationScreenProps = {
  onBack: () => void;
  onComplete: (submission: BusinessRegistrationSubmission) => void;
};

type Option = { label: string; value: string };
type PickerState = {
  title: string;
  value: string;
  options: readonly Option[];
  onSelect: (value: string) => void;
};

const PRIMARY = '#2072B4';
const TEXT = '#232323';
const MUTED = '#717070';
const BORDER = '#E7E7E7';
const DANGER = '#B42318';

function FieldLabel({
  label,
  required,
}: {
  label: string;
  required?: boolean | undefined;
}) {
  const font = useTypography();

  return (
    <Text style={[styles.label, font('medium')]}>
      {label}
      {required && <Text style={styles.required}>*</Text>}
    </Text>
  );
}

function FieldError({ error }: { error?: string | undefined }) {
  const font = useTypography();
  if (!error) return null;

  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[styles.error, font('regular')]}
    >
      {error}
    </Text>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  field: keyof BusinessValues;
  placeholder: string;
  required?: boolean | undefined;
  error?: string | undefined;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  icon?: 'location-outline';
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  required,
  error,
  field,
  keyboardType,
  autoCapitalize,
  icon,
}: FieldProps) {
  const font = useTypography();
  return (
    <View style={styles.field}>
      <FieldLabel label={label} required={required} />
      <View style={[styles.inputContainer, error && styles.invalid]}>
        <TextInput
          accessibilityLabel={required ? `${label}, required` : label}
          testID={`business-field-${field}`}
          style={[styles.input, font('regular')]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#929292"
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize={autoCapitalize ?? 'sentences'}
          autoCorrect={false}
        />
        {icon && <Ionicons name={icon} size={19} color={MUTED} />}
      </View>
      <FieldError error={error} />
    </View>
  );
}

function SelectField({
  label,
  value,
  placeholder,
  onPress,
  required,
  error,
  testID,
}: {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  required?: boolean | undefined;
  error?: string | undefined;
  testID: string;
}) {
  const font = useTypography();
  return (
    <View style={styles.field}>
      <FieldLabel label={label} required={required} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}${required ? ', required' : ''}. ${value || placeholder}`}
        testID={testID}
        onPress={onPress}
        style={({ pressed }) => [
          styles.select,
          !!value && styles.filledSelect,
          error && styles.invalid,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[
            styles.selectText,
            font('regular'),
            !value && styles.placeholder,
          ]}
        >
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-forward" size={20} color={MUTED} />
      </Pressable>
      <FieldError error={error} />
    </View>
  );
}

function UploadField({
  label,
  group,
  documents,
  busy,
  onPick,
  onRemove,
}: {
  label: string;
  group: DocumentGroup;
  documents: SelectedDocument[];
  busy: boolean;
  onPick: () => void;
  onRemove: (uri: string) => void;
}) {
  const font = useTypography();

  return (
    <View style={styles.field}>
      <FieldLabel label={label} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Select files for ${label}. Maximum 12 megabytes per file.`}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        testID={`business-pick-${group}`}
        onPress={onPick}
        style={({ pressed }) => [
          styles.upload,
          pressed && styles.pressed,
          busy && styles.pressed,
        ]}
      >
        <View style={styles.documentIcon}>
          <Ionicons name="document-text-outline" size={35} color={PRIMARY} />
        </View>
        <View style={styles.uploadCopy}>
          <Text style={[styles.uploadTitle, font('medium')]}>
            {documents.length ? 'Add more files' : 'Select your files'}
          </Text>
          <Text style={[styles.uploadHint, font('regular')]}>
            PDF, JPG or PNG · Max 12 MB per file
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={MUTED} />
      </Pressable>

      {documents.map((document, index) => (
        <View key={document.uri} style={styles.fileRow}>
          <Ionicons name="document-outline" size={20} color={PRIMARY} />
          <View style={styles.fileInfo}>
            <Text numberOfLines={1} style={[styles.fileName, font('medium')]}>
              {document.name}
            </Text>
            <Text style={[styles.uploadHint, font('regular')]}>
              {(document.size / 1_000_000).toFixed(2)} MB · Selected locally
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${document.name}`}
            testID={`business-remove-${group}-${index}`}
            onPress={() => onRemove(document.uri)}
            style={styles.removeButton}
          >
            <Ionicons name="close-circle-outline" size={23} color={MUTED} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function BusinessRegistrationScreen({
  onBack,
  onComplete,
}: BusinessRegistrationScreenProps) {
  const font = useTypography();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const pickerInFlight = useRef(false);

  const [step, setStep] = useState<BusinessStep>(1);
  const [category, setCategory] = useState<BusinessCategory | null>(null);
  const [values, setValues] = useState(emptyBusinessValues);
  const [documents, setDocuments] = useState(emptyBusinessDocuments);
  const [errors, setErrors] = useState<BusinessErrors>({});
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [pendingCategory, setPendingCategory] =
    useState<BusinessCategory | null>(null);
  const [picking, setPicking] = useState(false);

  const goToFirstStep = useCallback(() => {
    setErrors({});
    setStep(1);
    Keyboard.dismiss();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (step === 2) {
            goToFirstStep();
            return true;
          }
          return false;
        },
      );
      return () => subscription.remove();
    }, [goToFirstStep, step]),
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  function updateField(field: keyof BusinessValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function openPicker(config: PickerState) {
    Keyboard.dismiss();
    setPendingCategory(null);
    setPicker(config);
  }

  function applyCategory(next: BusinessCategory) {
    if (category && category !== next) {
      // Remove any data associated with the previous category.
      setValues(changeCategoryValues);
      setDocuments(emptyBusinessDocuments);
    }
    setCategory(next);
    setErrors({});
    setStep(1);
  }

  function chooseCategory(value: string) {
    if (value !== 'manufacturer' && value !== 'importer') return;
    applyCategory(value);
  }

  function closePicker() {
    setPendingCategory(null);
    setPicker(null);
  }

  function selectCategory() {
    if (step === 2) {
      goToFirstStep();
      return;
    }
    openPicker({
      title: 'Select business category',
      value: category ?? '',
      options: BUSINESS_CATEGORIES,
      onSelect: chooseCategory,
    });
  }

  function selectValue(
    field: keyof BusinessValues,
    title: string,
    options: readonly string[],
  ) {
    openPicker({
      title,
      value: values[field],
      options: options.map((option) => ({ label: option, value: option })),
      onSelect: (value) => updateField(field, value),
    });
  }

  async function pickDocuments(group: DocumentGroup) {
    if (pickerInFlight.current) return;
    pickerInFlight.current = true;
    setPicking(true);

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        multiple: true,
        copyToCacheDirectory: false,
      });

      if (result.canceled) return;

      const accepted: SelectedDocument[] = [];
      const rejected: string[] = [];

      for (const asset of result.assets) {
        const issue = validateSelectedDocument(asset);
        if (issue || typeof asset.size !== 'number') {
          rejected.push(`${asset.name}: ${issue || 'File size unavailable.'}`);
          continue;
        }
        accepted.push({
          name: asset.name,
          uri: asset.uri,
          size: asset.size,
          ...(asset.mimeType ? { mimeType: asset.mimeType } : {}),
        });
      }

      if (accepted.length) {
        setDocuments((current) => {
          const unique = new Map(
            current[group].map((file) => [file.uri, file]),
          );
          for (const file of accepted) unique.set(file.uri, file);
          return { ...current, [group]: Array.from(unique.values()) };
        });
      }

      if (rejected.length) {
        Alert.alert('Some files could not be selected', rejected.join('\n'));
      }
    } catch {
      Alert.alert('Could not open documents', 'Please try again.');
    } finally {
      pickerInFlight.current = false;
      setPicking(false);
    }
  }

  function removeDocument(group: DocumentGroup, uri: string) {
    setDocuments((current) => ({
      ...current,
      [group]: current[group].filter((file) => file.uri !== uri),
    }));
  }

  function continueRegistration() {
    Keyboard.dismiss();

    const nextErrors = validateBusinessStep(category, step, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !category) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    if (step === 1) {
      setStep(2);
      return;
    }

    // Validate both stages before completion as well.
    const firstStepErrors = validateBusinessStep(category, 1, values);
    if (Object.keys(firstStepErrors).length) {
      setErrors(firstStepErrors);
      setStep(1);
      return;
    }

    // Explicitly preview-only until the registration API is connected.
    if (!__DEV__) {
      Alert.alert(
        'Registration unavailable',
        'The business registration service is not connected yet.',
      );
      return;
    }

    onComplete(buildBusinessSubmission(category, values, documents));
  }

  function field(
    fieldName: keyof BusinessValues,
    label: string,
    placeholder: string,
    options: {
      required?: boolean | undefined;
      keyboardType?: TextInputProps['keyboardType'];
      autoCapitalize?: TextInputProps['autoCapitalize'];
      icon?: 'location-outline';
    } = {},
  ) {
    return (
      <Field
        field={fieldName}
        label={label}
        placeholder={placeholder}
        value={values[fieldName]}
        error={errors[fieldName]}
        onChangeText={(value) => updateField(fieldName, value)}
        {...options}
      />
    );
  }

  function upload(group: DocumentGroup, label: string) {
    return (
      <UploadField
        group={group}
        label={label}
        documents={documents[group]}
        busy={picking}
        onPick={() => {
          void pickDocuments(group);
        }}
        onRemove={(uri) => removeDocument(group, uri)}
      />
    );
  }

  const categoryLabel =
    BUSINESS_CATEGORIES.find((item) => item.value === category)?.label ?? '';

  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              testID="business-back"
              onPress={step === 2 ? goToFirstStep : onBack}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color={TEXT} />
            </Pressable>
            <View style={styles.brandContainer}>
              <Image
                source={logo}
                style={styles.logo}
                contentFit="contain"
                accessible={false}
              />
              <Text style={[styles.wordmark, font('semibold')]}>OCHUKO</Text>
            </View>
          </View>

          <View style={styles.introduction}>
            <Text
              accessibilityRole="header"
              style={[styles.heading, font('bold')]}
            >
              Select Category
            </Text>
            <Text style={[styles.description, font('regular')]}>
              {step === 1
                ? 'Enter your business details to get started with OCHUKO.'
                : 'Add the information needed to complete your business registration.'}
            </Text>
          </View>

          <View style={styles.category}>
            <SelectField
              label="Select category"
              value={categoryLabel}
              placeholder="Choose a category"
              required
              error={errors.category}
              onPress={selectCategory}
              testID="business-category-select"
            />
          </View>

          {category && <View style={styles.divider} />}

          {errorCount > 0 && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.errorSummary, font('medium')]}
            >
              Please correct the highlighted fields.
            </Text>
          )}

          {category && step === 1 && (
            <View style={styles.fields}>
              {field(
                'businessName',
                'Registered business name',
                'Enter business name',
                { required: true },
              )}
              {category === 'manufacturer' &&
                field(
                  'tradingName',
                  'Trading name (optional)',
                  'Enter trading name',
                )}
              {field(
                'cacNumber',
                'CAC registration number',
                'Enter CAC registration number',
                {
                  required: true,
                  autoCapitalize: 'characters',
                },
              )}

              {category === 'manufacturer' ? (
                <>
                  {field(
                    'businessPhone',
                    'Business phone number',
                    '+234 800 000 0000',
                    {
                      required: true,
                      keyboardType: 'phone-pad',
                      autoCapitalize: 'none',
                    },
                  )}
                  {field(
                    'businessEmail',
                    'Business email (optional)',
                    'Enter business email',
                    {
                      keyboardType: 'email-address',
                      autoCapitalize: 'none',
                    },
                  )}
                </>
              ) : (
                <>
                  {field(
                    'businessAddress',
                    'Business address',
                    'Enter business address',
                    { required: true },
                  )}
                  {field(
                    'countryOfRegistration',
                    'Country of registration',
                    'Enter country of registration',
                    {
                      required: true,
                    },
                  )}
                  {field(
                    'importerContact',
                    'Importer contact details',
                    'Enter importer contact details',
                  )}
                  <SelectField
                    label="Manufacturer relationship (optional)"
                    value={values.manufacturerRelationship}
                    placeholder="Select manufacturer relationship"
                    onPress={() =>
                      selectValue(
                        'manufacturerRelationship',
                        'Manufacturer relationship',
                        ['', ...RELATIONSHIPS],
                      )
                    }
                    testID="business-select-manufacturer-relationship"
                  />
                </>
              )}
            </View>
          )}

          {category === 'manufacturer' && step === 2 && (
            <View style={styles.fields}>
              {field(
                'businessAddress',
                'Business address',
                'Enter business address',
                { required: true },
              )}
              {field('countryState', 'Country / state', 'Nigeria / Lagos', {
                icon: 'location-outline',
              })}
              {field(
                'facilityAddress',
                'Manufacturing facility address (optional)',
                'Enter facility address',
                { icon: 'location-outline' },
              )}
              <SelectField
                label="Industry / product category"
                value={values.industry}
                placeholder="Select product category"
                required
                error={errors.industry}
                onPress={() =>
                  selectValue(
                    'industry',
                    'Select industry / product category',
                    INDUSTRIES,
                  )
                }
                testID="business-select-industry"
              />
              {field(
                'representative',
                'Authorised representative',
                'Name of representative',
              )}
              {upload('cac', 'CAC and relevant regulatory documents')}
            </View>
          )}

          {category === 'importer' && step === 2 && (
            <View style={styles.fields}>
              {field(
                'representative',
                'Authorised representative',
                'Name of representative',
                { required: true },
              )}
              {upload('conformity', 'Product conformity documentation')}
              {upload('importAuthorisation', 'Import authorisation documents')}
            </View>
          )}

          {step === 2 && (
            <Text style={[styles.previewNote, font('regular')]}>
              Files are selected locally in this preview. No documents are
              uploaded.
            </Text>
          )}

          <View style={styles.footer}>
            <GradientButton
              label="Continue"
              disabled={!category || picking}
              onPress={continueRegistration}
              testID={`business-continue-step-${step}`}
              style={styles.continueButton}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={picker !== null}
        transparent
        animationType="slide"
        onRequestClose={closePicker}
      >
        <View style={styles.modalContainer}>
          <Pressable
            style={styles.modalBackdrop}
            accessibilityRole="button"
            accessibilityLabel="Close selection"
            onPress={closePicker}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text
                accessibilityRole="header"
                style={[styles.sheetHeading, font('bold')]}
              >
                {pendingCategory ? 'Change business category?' : picker?.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={closePicker}
                style={styles.removeButton}
              >
                <Ionicons name="close" size={24} color={TEXT} />
              </Pressable>
            </View>
            {pendingCategory ? (
              <View style={styles.confirmation}>
                <Text style={[styles.confirmationText, font('regular')]}>
                  Your registered business name, CAC number and business address
                  will be kept. Category-specific details and selected documents
                  will be cleared.
                </Text>
                <GradientButton
                  label="Change category"
                  onPress={() => {
                    applyCategory(pendingCategory);
                    closePicker();
                  }}
                  testID="business-confirm-category-change"
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPendingCategory(null)}
                  style={styles.cancelChange}
                >
                  <Text style={[styles.cancelLabel, font('medium')]}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                {picker &&
                  picker.options.map((option) => {
                    const isSelected = picker.value === option.value;
                    const label = option.label || 'Not specified';
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isSelected }}
                        accessibilityLabel={label}
                        testID={`business-picker-${option.value || 'none'}`}
                        style={[
                          styles.pickerOption,
                          isSelected && styles.pickerSelected,
                        ]}
                        onPress={() => {
                          if (
                            picker.title === 'Select business category' &&
                            category &&
                            option.value !== category &&
                            (option.value === 'manufacturer' ||
                              option.value === 'importer')
                          ) {
                            setPendingCategory(option.value);
                            return;
                          }
                          const action = picker.onSelect;
                          closePicker();
                          action(option.value);
                        }}
                      >
                        <Text style={[styles.pickerLabel, font('regular')]}>
                          {label}
                        </Text>
                        {isSelected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={22}
                            color={PRIMARY}
                          />
                        )}
                      </Pressable>
                    );
                  })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandContainer: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  logo: { width: 24, height: 24 },
  wordmark: { fontSize: 17, color: brand.colors.primary },
  introduction: { marginTop: 30, marginBottom: 26 },
  heading: { fontSize: 24, lineHeight: 31, color: TEXT },
  description: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 19,
    color: MUTED,
    maxWidth: 320,
  },
  category: { marginBottom: 4 },
  divider: { height: 1, backgroundColor: '#DADADA', marginVertical: 23 },
  fields: { gap: 15 },
  field: { gap: 7 },
  label: { fontSize: 12, lineHeight: 19, color: TEXT },
  required: { color: DANGER },
  inputContainer: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 11,
    paddingHorizontal: 14,
    gap: 8,
  },
  input: {
    flex: 1,
    color: TEXT,
    fontSize: 14,
    minHeight: 48,
    paddingVertical: 10,
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: BORDER,
  },
  filledSelect: { borderColor: '#C8C8C8' },
  selectText: { flex: 1, fontSize: 14, lineHeight: 20, color: TEXT },
  placeholder: { color: '#929292' },
  invalid: { borderColor: DANGER },
  error: { fontSize: 12, color: DANGER, lineHeight: 17 },
  errorSummary: {
    fontSize: 13,
    color: DANGER,
    marginBottom: 12,
    lineHeight: 18,
  },
  upload: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 88,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: BORDER,
  },
  documentIcon: {
    backgroundColor: '#EAF4FD',
    width: 48,
    height: 56,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadCopy: { flex: 1 },
  uploadTitle: { color: TEXT, fontSize: 14, lineHeight: 20 },
  uploadHint: { color: MUTED, fontSize: 11, lineHeight: 16, marginTop: 2 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 9,
  },
  fileInfo: { flex: 1, paddingVertical: 8 },
  fileName: { color: TEXT, fontSize: 13 },
  removeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewNote: { fontSize: 12, lineHeight: 18, color: MUTED, marginTop: 20 },
  footer: { marginTop: 30 },
  continueButton: { minHeight: 54, elevation: 0, shadowOpacity: 0 },
  pressed: { opacity: 0.72 },
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#00000066',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '75%',
    padding: 16,
    paddingBottom: 32,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetHeading: { flex: 1, fontSize: 19, color: TEXT },
  pickerOption: {
    minHeight: 54,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  confirmation: { gap: 14, paddingVertical: 8 },
  confirmationText: { color: MUTED, fontSize: 14, lineHeight: 21 },
  cancelChange: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: { color: PRIMARY, fontSize: 14 },
  pickerSelected: { backgroundColor: '#EAF7F6' },
  pickerLabel: { flex: 1, color: TEXT, fontSize: 15 },
});
