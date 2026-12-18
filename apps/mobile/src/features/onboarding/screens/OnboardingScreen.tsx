
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  Animated,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { OnboardingSlide } from '../components/OnboardingSlide';
import { onboardingContent } from '../data/onboardingContent';

import {
  createSlideMotion,
  type SlideMotion,
} from '../data/onboardingMotion';

import { useReducedMotion } from '../hooks/useReducedMotion';

type OnboardingScreenProps =
  | {
    onWelcome: () => void;
    renderWelcome?: never;
  }
  | {
    onWelcome?: never;
    renderWelcome: (motion?: SlideMotion) => ReactNode;
  };


const ONBOARDING_COUNT = onboardingContent.length;

const LAST_ONBOARDING_INDEX = ONBOARDING_COUNT - 1;

const WELCOME_INDEX = ONBOARDING_COUNT;

export function OnboardingScreen({
  onWelcome,
  renderWelcome,
}: OnboardingScreenProps) {
  const { width } = useWindowDimensions();

  const reducedMotion = useReducedMotion();

  const [pageWidth, setPageWidth] = useState(
    Math.max(1, width),
  );

  const [activeIndex, setActiveIndex] = useState(0);

  const activeIndexRef = useRef(0);

  const pendingTarget = useRef<number | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);

  const scrollX = useRef(
    new Animated.Value(0),
  ).current;

  // Total number of pages, including the optional welcome screen.
  const pageCount =
    ONBOARDING_COUNT + (renderWelcome ? 1 : 0);

  const progress = scrollX.interpolate({
    inputRange: [0, Math.max(1, pageWidth)],
    outputRange: [0, 1],
    extrapolate: 'extend',
  });

  // Maintain the active page when the viewport changes.
  useEffect(() => {
    const index = Math.min(
      activeIndexRef.current,
      pageCount - 1,
    );

    const offset = index * pageWidth;

    pendingTarget.current = null;

    activeIndexRef.current = index;

    setActiveIndex(index);

    scrollRef.current?.scrollTo({
      x: offset,
      animated: false,
    });

    scrollX.setValue(offset);
  }, [pageWidth, pageCount, scrollX]);

  function updateIndex(index: number) {
    activeIndexRef.current = index;
    setActiveIndex(index);
  }

  // Centralized page navigation.
  function goToPage(
    index: number,
    animate = true,
  ) {
    const target = Math.max(
      0,
      Math.min(index, pageCount - 1),
    );

    if (target === activeIndexRef.current) {
      return;
    }

    const animated = animate && !reducedMotion;

    pendingTarget.current = animated
      ? target
      : null;

    updateIndex(target);

    scrollRef.current?.scrollTo({
      x: target * pageWidth,
      animated,
    });

    if (!animated) {
      scrollX.setValue(target * pageWidth);
    }
  }

  // Complete onboarding or display the welcome page.
  function completeOnboarding() {
    if (renderWelcome) {
      goToPage(WELCOME_INDEX);
      return;
    }

    onWelcome?.();
  }

  // Next button.
  function handleNext(index: number) {
    if (activeIndexRef.current !== index) {
      return;
    }

    if (index === LAST_ONBOARDING_INDEX) {
      completeOnboarding();
      return;
    }

    goToPage(index + 1);
  }

  // Back button.
  function handleBack(index: number) {
    if (activeIndexRef.current !== index) {
      return;
    }

    if (index <= 0) {
      return;
    }

    goToPage(index - 1);
  }

  // Skip button.
  function handleSkip(index: number) {
    if (activeIndexRef.current !== index) {
      return;
    }

    completeOnboarding();
  }

  // Synchronize navigation after a swipe.
  function handleScrollEnd(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    const offset =
      event.nativeEvent.contentOffset.x;

    const index = Math.max(
      0,
      Math.min(
        Math.round(
          offset / Math.max(1, pageWidth),
        ),
        pageCount - 1,
      ),
    );

    if (
      pendingTarget.current !== null &&
      index !== pendingTarget.current
    ) {
      return;
    }

    pendingTarget.current = null;

    updateIndex(index);

    if (reducedMotion) {
      scrollX.setValue(index * pageWidth);
    }
  }

  function handleScrollEndDrag(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    const offset =
      event.nativeEvent.contentOffset.x;

    const index = Math.round(
      offset / Math.max(1, pageWidth),
    );

    // Handle gestures that end on a page boundary.
    if (
      Math.abs(offset - index * pageWidth) < 1
    ) {
      handleScrollEnd(event);
    }
  }

  return (
    <View
      style={styles.container}
      onLayout={({ nativeEvent }) => {
        const nextWidth = Math.max(
          1,
          nativeEvent.layout.width,
        );

        setPageWidth(nextWidth);
      }}
    >
      <Animated.ScrollView
        ref={scrollRef}
        testID="onboarding-pager"
        horizontal
        pagingEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        removeClippedSubviews={false}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        onScroll={
          reducedMotion
            ? undefined
            : Animated.event(
              [
                {
                  nativeEvent: {
                    contentOffset: {
                      x: scrollX,
                    },
                  },
                },
              ],
              {
                useNativeDriver: true,
              },
            )
        }
        onScrollBeginDrag={() => {
          pendingTarget.current = null;
        }}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleScrollEnd}
      >
        {/* Onboarding slides */}
        {onboardingContent.map((content, index) => {
          const motion = reducedMotion
            ? undefined
            : createSlideMotion(progress, index);

          const isActive = activeIndex === index;

          return (
            <View
              key={content.id}
              style={[
                styles.page,
                {
                  width: pageWidth,
                },
              ]}
              accessibilityElementsHidden={!isActive}
              importantForAccessibility={
                isActive
                  ? 'auto'
                  : 'no-hide-descendants'
              }
            >


              <OnboardingSlide
                content={content}
                activeIndex={index}
                pageCount={ONBOARDING_COUNT}
                isActive={activeIndex === index}
                reducedMotion={reducedMotion}
                onNext={() => handleNext(index)}
                onBack={() => handleBack(index)}
                onSkip={() => handleSkip(index)}
                motion={motion}
                progress={
                  reducedMotion ? undefined : progress
                }
              />


            </View>
          );
        })}

        {/* Optional welcome screen */}
        {renderWelcome && (
          <View
            style={[
              styles.page,
              {
                width: pageWidth,
              },
            ]}
            accessibilityElementsHidden={
              activeIndex !== WELCOME_INDEX
            }
            importantForAccessibility={
              activeIndex === WELCOME_INDEX
                ? 'auto'
                : 'no-hide-descendants'
            }
          >
            {renderWelcome(
              reducedMotion
                ? undefined
                : createSlideMotion(
                  progress,
                  WELCOME_INDEX,
                ),
            )}
          </View>
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FCFCFC',
  },

  page: {
    flexShrink: 0,
    backgroundColor: '#FCFCFC',
  },
});
