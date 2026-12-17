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
  return (
    <OnboardingScreen
      renderWelcome={(motion) => (
        <WelcomeScreen
          motion={motion}
          onStartVerifying={onStartVerifying}
          onExplore={onExplore}
        />
      )}
    />
  );
}
