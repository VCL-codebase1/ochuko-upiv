
import {
  useCallback,
  useEffect,
  useMemo,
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

import { OnboardingFooter } from '../components/OnboardingFooter';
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

// Activate incoming animations almost immediately.
const ANIMATION_THRESHOLD = 0.02;

// Keep outgoing animations until almost completely hidden.
const DEACTIVATION_THRESHOLD = 0.01;

export function OnboardingScreen({
  onWelcome,
  renderWelcome,
}: OnboardingScreenProps) {
  const { width } = useWindowDimensions();

  const reducedMotion = useReducedMotion();

  const [pageWidth, setPageWidth] = useState(
    Math.max(1, width),
  );

  // Navigation state.

  const [activeIndex, setActiveIndex] = useState(0);

  const activeIndexRef = useRef(0);

  // Independent floating animation state.

  const [animationIndices, setAnimationIndices] =
    useState<number[]>([0]);

  const animationIndicesRef = useRef<number[]>([0]);

  const pendingTarget = useRef<number | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);

  const scrollX = useRef(
    new Animated.Value(0),
  ).current;

  const pageCount =
    ONBOARDING_COUNT + (renderWelcome ? 1 : 0);

  // Stable animated scroll progress.
  // Prevents recreating the interpolation on every render.

  const progress = useMemo(
    () =>
      scrollX.interpolate({
        inputRange: [0, Math.max(1, pageWidth)],
        outputRange: [0, 1],
        extrapolate: 'extend',
      }),
    [scrollX, pageWidth],
  );
  const footerAnimation = useMemo(
    () => ({
      opacity: progress.interpolate({
        inputRange: [
          LAST_ONBOARDING_INDEX,
          LAST_ONBOARDING_INDEX + 0.35,
        ],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),

      translateY: progress.interpolate({
        inputRange: [
          LAST_ONBOARDING_INDEX,
          WELCOME_INDEX,
        ],
        outputRange: [0, 100],
        extrapolate: 'clamp',
      }),
    }),
    [progress],
  );
  // Stable animation objects for all slides.

  const slideMotions = useMemo(
    () =>
      Array.from(
        { length: pageCount },
        (_, index) =>
          reducedMotion
            ? undefined
            : createSlideMotion(progress, index),
      ),
    [progress, pageCount, reducedMotion],
  );

  // Update floating animation state only when necessary.

  const updateAnimationIndices = useCallback(
    (indices: number[]) => {
      const previous = animationIndicesRef.current;

      const unchanged =
        previous.length === indices.length &&
        previous.every(
          (value, index) => value === indices[index],
        );

      if (unchanged) {
        return;
      }

      animationIndicesRef.current = indices;

      setAnimationIndices(indices);
    },
    [],
  );

  // Determine which slides are currently visible.

  const updateVisibleSlides = useCallback(
    (offset: number) => {
      const currentProgress = Math.max(
        0,
        Math.min(
          offset / Math.max(1, pageWidth),
          pageCount - 1,
        ),
      );

      const visibleIndices: number[] = [];

      for (
        let index = 0;
        index < ONBOARDING_COUNT;
        index++
      ) {
        const distance = Math.abs(
          currentProgress - index,
        );

        const visibility = Math.max(
          0,
          1 - distance,
        );

        const wasActive =
          animationIndicesRef.current.includes(index);

        const threshold = wasActive
          ? DEACTIVATION_THRESHOLD
          : ANIMATION_THRESHOLD;

        if (visibility >= threshold) {
          visibleIndices.push(index);
        }
      }

      updateAnimationIndices(visibleIndices);
    },
    [
      pageWidth,
      pageCount,
      updateAnimationIndices,
    ],
  );

  // Stable scroll listener.

  const handleScroll = useCallback(
    (
      event: NativeSyntheticEvent<NativeScrollEvent>,
    ) => {
      const offset =
        event.nativeEvent.contentOffset.x;

      updateVisibleSlides(offset);
    },
    [updateVisibleSlides],
  );

  // Native-driven scroll animation.
  // Shared by the slides and persistent footer.

  const animatedScrollHandler = useMemo(
    () =>
      Animated.event(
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
          listener: handleScroll,
        },
      ),
    [scrollX, handleScroll],
  );

  // Maintain the active page when viewport size changes.

  useEffect(() => {
    const index = Math.min(
      activeIndexRef.current,
      pageCount - 1,
    );

    const offset = index * pageWidth;

    pendingTarget.current = null;

    activeIndexRef.current = index;

    setActiveIndex(index);

    updateAnimationIndices(
      index < ONBOARDING_COUNT ? [index] : [],
    );

    scrollRef.current?.scrollTo({
      x: offset,
      animated: false,
    });

    scrollX.setValue(offset);
  }, [
    pageWidth,
    pageCount,
    scrollX,
    updateAnimationIndices,
  ]);

  // Synchronize navigation state.

  const updateIndex = useCallback(
    (index: number) => {
      if (activeIndexRef.current === index) {
        return;
      }

      activeIndexRef.current = index;

      setActiveIndex(index);
    },
    [],
  );

  // Centralized page navigation.

  const goToPage = useCallback(
    (
      index: number,
      animate = true,
    ) => {
      const target = Math.max(
        0,
        Math.min(index, pageCount - 1),
      );

      if (target === activeIndexRef.current) {
        return;
      }

      const animated =
        animate && !reducedMotion;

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

        updateAnimationIndices(
          target < ONBOARDING_COUNT
            ? [target]
            : [],
        );
      }
    },
    [
      pageCount,
      pageWidth,
      reducedMotion,
      scrollX,
      updateIndex,
      updateAnimationIndices,
    ],
  );

  // Complete onboarding.

  const completeOnboarding = useCallback(() => {
    if (renderWelcome) {
      goToPage(WELCOME_INDEX);
      return;
    }

    onWelcome?.();
  }, [
    renderWelcome,
    goToPage,
    onWelcome,
  ]);

  // Next slide.

  const handleNext = useCallback(
    (index: number) => {
      if (activeIndexRef.current !== index) {
        return;
      }

      if (index === LAST_ONBOARDING_INDEX) {
        completeOnboarding();
        return;
      }

      goToPage(index + 1);
    },
    [completeOnboarding, goToPage],
  );

  // Previous slide.

  const handleBack = useCallback(
    (index: number) => {
      if (activeIndexRef.current !== index) {
        return;
      }

      if (index <= 0) {
        return;
      }

      goToPage(index - 1);
    },
    [goToPage],
  );

  // Persistent footer button.

  const handleContinue = useCallback(() => {
    // Prevent repeated presses during navigation.

    if (pendingTarget.current !== null) {
      return;
    }

    handleNext(activeIndexRef.current);
  }, [handleNext]);

  // Synchronize navigation after scrolling finishes.

  const handleScrollEnd = useCallback(
    (
      event: NativeSyntheticEvent<NativeScrollEvent>,
    ) => {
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

      updateAnimationIndices(
        index < ONBOARDING_COUNT
          ? [index]
          : [],
      );

      if (reducedMotion) {
        scrollX.setValue(index * pageWidth);
      }
    },
    [
      pageWidth,
      pageCount,
      reducedMotion,
      scrollX,
      updateIndex,
      updateAnimationIndices,
    ],
  );

  // Handle gestures that finish on a page boundary.

  const handleScrollEndDrag = useCallback(
    (
      event: NativeSyntheticEvent<NativeScrollEvent>,
    ) => {
      const offset =
        event.nativeEvent.contentOffset.x;

      const index = Math.round(
        offset / Math.max(1, pageWidth),
      );

      if (
        Math.abs(offset - index * pageWidth) < 1
      ) {
        handleScrollEnd(event);
      }
    },
    [pageWidth, handleScrollEnd],
  );

  // Cancel a pending programmatic target
  // when the user manually starts swiping.

  const handleScrollBeginDrag = useCallback(() => {
    pendingTarget.current = null;
  }, []);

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
        style={styles.pager}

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
            ? handleScroll
            : animatedScrollHandler
        }

        onScrollBeginDrag={handleScrollBeginDrag}

        onScrollEndDrag={handleScrollEndDrag}

        onMomentumScrollEnd={handleScrollEnd}
      >
        {/* Swipeable onboarding content */}

        {onboardingContent.map((content, index) => {
          const motion = slideMotions[index];

          const isActive =
            activeIndex === index;

          const isAnimationActive =
            animationIndices.includes(index);

          return (
            <View
              key={content.id}
            style={[
  styles.page,
  {
    width: pageWidth,
    paddingBottom: 176,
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

                isActive={isActive}

                isAnimationActive={isAnimationActive}

                reducedMotion={reducedMotion}

                onNext={() => handleNext(index)}

                onBack={() => handleBack(index)}

                motion={motion}

                progress={
                  reducedMotion
                    ? undefined
                    : progress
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
              slideMotions[WELCOME_INDEX],
            )}
          </View>
        )}
      </Animated.ScrollView>

      {/* Persistent shared onboarding footer */}

      {(activeIndex < ONBOARDING_COUNT ||
        (!reducedMotion && renderWelcome)) && (
          <Animated.View
            pointerEvents={
              activeIndex < ONBOARDING_COUNT
                ? 'auto'
                : 'none'
            }
            accessibilityElementsHidden={
              activeIndex >= ONBOARDING_COUNT
            }
            importantForAccessibility={
              activeIndex < ONBOARDING_COUNT
                ? 'auto'
                : 'no-hide-descendants'
            }
            style={[
              styles.footerWrapper,
              {
                opacity: reducedMotion
                  ? 1
                  : footerAnimation.opacity,

                transform: [
                  {
                    translateY: reducedMotion
                      ? 0
                      : footerAnimation.translateY,
                  },
                ],
              },
            ]}
          >
            <OnboardingFooter
              activeIndex={Math.min(
                activeIndex,
                LAST_ONBOARDING_INDEX,
              )}
              pageCount={ONBOARDING_COUNT}
              onContinue={handleContinue}
              progress={progress}
              reducedMotion={reducedMotion}
            />
          </Animated.View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },

  pager: {
    flex: 1,
  },
  footerWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  page: {
    flexShrink: 0,
    backgroundColor: '#ffffff',
  },
});
