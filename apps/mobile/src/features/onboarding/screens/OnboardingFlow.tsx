import { useState } from 'react';

import { OnboardingScreen } from './OnboardingScreen';
import { WelcomeScreen } from './WelcomeScreen';

type OnboardingFlowProps = {
  onStartVerifying: () => void;
  onExplore: () => void;
};

export function OnboardingFlow({
  onStartVerifying,
  onExplore,
}: OnboardingFlowProps) {
  const [showWelcome, setShowWelcome] = useState(false);

  if (showWelcome) {
    return (
      <WelcomeScreen
        onStartVerifying={onStartVerifying}
        onExplore={onExplore}
      />
    );
  }

  return <OnboardingScreen onWelcome={() => setShowWelcome(true)} />;
}
