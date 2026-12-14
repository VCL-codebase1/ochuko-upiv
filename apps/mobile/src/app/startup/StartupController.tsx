import { useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

import { SessionContext } from '../../services/session/session';
import { AnimatedSplash, SPLASH_DURATION } from './AnimatedSplash';

const STARTUP_TIMEOUT = 10000;

export function StartupController({ children }: PropsWithChildren) {
  const session = useContext(SessionContext);

  const [phase, setPhase] = useState<'opening' | 'playing' | 'final'>(
    'opening',
  );

  const [openingReady, setOpeningReady] = useState(false);
  const [animationReady, setAnimationReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);

  const [animationDone, setAnimationDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (active) setReducedMotion(enabled);
      },
      () => {
        if (active) setReducedMotion(true);
      },
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!openingReady || reducedMotion === null) return;

    let active = true;

    async function beginStartup() {
      try {
        await SplashScreen.hideAsync();
      } finally {
        if (active) {
          if (reducedMotion) {
            setPhase('final');
            setAnimationDone(true);
          } else {
            setPhase('playing');
          }
        }
      }
    }

    void beginStartup().catch(() => {
      if (active) {
        setPhase('final');
        setAnimationDone(true);
      }
    });

    return () => {
      active = false;
    };
  }, [openingReady, reducedMotion]);

  useEffect(() => {
    if (phase !== 'playing' || !animationReady) return;

    const timer = setTimeout(() => {
      setPhase('final');
      setAnimationDone(true);
    }, SPLASH_DURATION);

    return () => clearTimeout(timer);
  }, [phase, animationReady]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void SplashScreen.hideAsync().catch(() => undefined);
      setTimedOut(true);
    }, STARTUP_TIMEOUT);

    return () => clearTimeout(timer);
  }, []);

  const sessionReady = session !== 'loading';

  if (timedOut || (animationDone && sessionReady)) {
    return <>{children}</>;
  }

  return (
    <AnimatedSplash
      phase={phase}
      onReady={() => {
        if (phase === 'opening') setOpeningReady(true);
        if (phase === 'playing') setAnimationReady(true);
      }}
      onError={() => {
        void SplashScreen.hideAsync().catch(() => undefined);
        setPhase('final');
        setAnimationDone(true);
      }}
    />
  );
}
