
import shoppingImage from '../../../../assets/onboarding/know-what-you-buy.webp';

import verificationImage from '../../../../assets/onboarding/verify-with-confidence.webp';

import transparencyImage from '../../../../assets/onboarding/trust-starts-with-transparency.webp';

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
      'Check product information before you make a purchase.',
    buttonLabel: 'Next',
  },
  {
    id: 'product-verification',
    image: verificationImage,
    title: 'Verify with confidence.',
    description:
      'Check product records and make informed decisions.',
    buttonLabel: 'Next',
  },
  {
    id: 'product-transparency',
    image: transparencyImage,
    title: 'Trust starts with transparency.',
    description:
      'Report concerns and stay informed.',
    buttonLabel: 'Get started',
  },
] as const satisfies readonly OnboardingContent[];
