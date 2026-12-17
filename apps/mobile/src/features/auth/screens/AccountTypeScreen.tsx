
import { useState } from 'react';

import { Image } from 'expo-image';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';

import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';

import logo from '../../../../assets/splash/splash-final.png';

export type AccountType =
  | 'consumer'
  | 'business'
  | 'professional';

type AccountTypeScreenProps = {
  onContinue: (accountType: AccountType) => void;
};

const accountTypes = [
  {
    id: 'consumer',
    label: 'Consumer',
    description:
      'Verify products, make safer purchases, and protect yourself.',
    icon: 'user',
  },
  {
    id: 'business',
    label: 'Business',
    description:
      'Verify your products, build customer trust, and protect your brand.',
    icon: 'business',
  },
  {
    id: 'professional',
    label: 'Professional',
    description:
      'For regulators, auditors, and industry partners who need deeper verification tools and insights.',
    icon: 'briefcase-outline',
  },
] as const;

export function AccountTypeScreen({
  onContinue,
}: AccountTypeScreenProps) {
  const font = useTypography();

  const [selected, setSelected] =
    useState<AccountType | null>(null);

  const selectedOption = accountTypes.find(
    (item) => item.id === selected,
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* OCHUKO branding */}

        <View style={styles.logoContainer}>
          <Image
            source={logo}
            style={styles.logo}
            contentFit="contain"
            accessible={false}
          />

          <Text style={[styles.wordmark, font('semibold')]}>
            OCHUKO
          </Text>
        </View>

        {/* Introduction */}

        <View style={styles.introduction}>
          <Text
            accessibilityRole="header"
            style={[styles.heading, font('bold')]}
          >
            What type of account do you need
          </Text>

          <Text
            style={[styles.description, font('regular')]}
          >
            Choose the option that best describes how you will
            use OCHUKO.
          </Text>
        </View>

        {/* Account type options */}

        <View style={styles.options}>
          {accountTypes.map((item) => {
            const isSelected = selected === item.id;

            const iconColor = isSelected
              ? '#009B98'
              : '#777777';

            return (
              <Pressable
                key={item.id}
                onPress={() => setSelected(item.id)}
                accessibilityRole="radio"
                accessibilityLabel={`${item.label}. ${item.description}`}
                accessibilityState={{
                  checked: isSelected,
                }}
                testID={`account-type-${item.id}`}
                style={({ pressed }) => [
                  styles.card,
                  isSelected && styles.selectedCard,
                  pressed && styles.pressedCard,
                ]}
              >
                <View style={styles.cardContent}>
                  {/* Account icon */}

                  <View
                    style={[
                      styles.iconContainer,
                      isSelected &&
                        styles.selectedIconContainer,
                    ]}
                  >
                    {item.id === 'consumer' ? (
                      <FontAwesome5
                        name={item.icon}
                        size={23}
                        solid={false}
                        color={iconColor}
                        accessible={false}
                      />
                    ) : (
                      <Ionicons
                        name={item.icon}
                        size={23}
                        color={iconColor}
                        accessible={false}
                      />
                    )}
                  </View>

                  {/* Account title */}

                  <Text
                    style={[styles.cardTitle, font('bold')]}
                  >
                    {item.label}
                  </Text>

                  {/* Account description */}

                  <Text
                    style={[
                      styles.cardDescription,
                      font('regular'),
                    ]}
                  >
                    {item.description}
                  </Text>
                </View>

                {/* Radio selection */}

                <View
                  style={[
                    styles.radio,
                    isSelected && styles.selectedRadio,
                  ]}
                >
                  {isSelected && (
                    <View style={styles.radioDot} />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Continue button */}

      <View style={styles.footer}>
        <GradientButton
          label={
            selectedOption
              ? `Create with ${selectedOption.label}`
              : 'Choose an account type'
          }
          disabled={!selected}
          onPress={() => {
            if (selected) {
              onContinue(selected);
            }
          }}
          testID="account-type-continue"
          style={styles.continueButton}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
    fontSize: 24,
    lineHeight: 30,
    color: '#232323',
    maxWidth: 290,
  },

  description: {
    fontSize: 12,
    lineHeight: 19,
    color: '#717070',
    maxWidth: 280,
    marginTop: 8,
  },

  options: {
    gap: 10,
    marginTop: 30,
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#F1F1F1',
    borderRadius: 20,
    padding: 10,
    minHeight: 128,
    backgroundColor: '#FFFFFF',
  },

  selectedCard: {
    borderColor: '#C6E7E4',
    backgroundColor: '#FCFEFD',
  },

  pressedCard: {
    opacity: 0.82,
  },

  cardContent: {
    flex: 1,
    paddingRight: 16,
  },

  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  selectedIconContainer: {
    backgroundColor: '#D8FAF6',
  },

  cardTitle: {
    fontSize: 18,
    color: '#111111',
    marginBottom: 5,
  },

  cardDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: '#666666',
    maxWidth: 280,
  },

  radio: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderColor: '#E8E8E8',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  selectedRadio: {
    borderColor: brand.colors.primary,
  },

  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: brand.colors.primary,
  },

  footer: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },

  continueButton: {
    elevation: 0,
    shadowOpacity: 0,
  },
});
