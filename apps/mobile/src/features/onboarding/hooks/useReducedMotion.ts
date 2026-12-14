import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    let active = true;
    let preferenceChanged = false;

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        preferenceChanged = true;

        if (active) {
          setReducedMotion(enabled);
        }
      },
    );

    void AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (active && !preferenceChanged) {
          setReducedMotion(enabled);
        }
      },
      () => {
        if (active && !preferenceChanged) {
          setReducedMotion(true);
        }
      },
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reducedMotion;
}
