import shoppingImage from '../../../../assets/onboarding/know-what-you-buy.webp';
import verificationImage from '../../../../assets/onboarding/verify-with-confidence.webp';

export type OnboardingContent = {
  id: string;
  image: number;
  title: string;
  description: string;
  buttonLabel: string;
};

export const onboardingContent = [
  {
    id: 'product-awareness',
    image: shoppingImage,
    title: 'Know what you buy.',
    description:
      'Make informed purchasing decisions. Check product information and verification status before you trust a product.',
    buttonLabel: 'Next',
  },
  {
    id: 'product-verification',
    image: verificationImage,
    title: 'Verify with confidence.',
    description:
      "Scan a product's OCHUKO QR code or enter its product identifier to check available registration, batch and safety information.",
    buttonLabel: 'Continue',
  },
] as const satisfies readonly OnboardingContent[];
