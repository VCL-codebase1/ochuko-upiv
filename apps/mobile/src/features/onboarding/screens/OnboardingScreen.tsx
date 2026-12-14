import { useState } from 'react';

import { OnboardingSlide } from '../components/OnboardingSlide';
import { onboardingContent } from '../data/onboardingContent';

type OnboardingScreenProps = {
  onWelcome: () => void;
};

export function OnboardingScreen({ onWelcome }: OnboardingScreenProps) {
  const [activeIndex, setActiveIndex] = useState<0 | 1>(0);

  function handleNext() {
    if (activeIndex === 0) {
      setActiveIndex(1);
      return;
    }

    onWelcome();
  }

  function handleSkip() {
    onWelcome();
  }

  return (
    <OnboardingSlide
      content={onboardingContent[activeIndex]}
      activeIndex={activeIndex}
      pageCount={3}
      onNext={handleNext}
      onSkip={handleSkip}
    />
  );
}
