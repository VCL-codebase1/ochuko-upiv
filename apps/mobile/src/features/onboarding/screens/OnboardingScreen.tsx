import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  Animated,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { brand } from '../../../theme/brand';

import { OnboardingSlide } from '../components/OnboardingSlide';
import { onboardingContent } from '../data/onboardingContent';

import { createSlideMotion, type SlideMotion } from '../data/onboardingMotion';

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

export function OnboardingScreen({
  onWelcome,
  renderWelcome,
}: OnboardingScreenProps) {
  const { width } = useWindowDimensions();

  const reducedMotion = useReducedMotion();

  const [pageWidth, setPageWidth] = useState(width);
  const [activeIndex, setActiveIndex] = useState(0);

  const activeIndexRef = useRef(0);

  const pendingTarget = useRef<number | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);

  const scrollX = useRef(new Animated.Value(0)).current;

  const pageCount = renderWelcome ? 3 : 2;

  const progress = scrollX.interpolate({
    inputRange: [0, Math.max(1, pageWidth)],
    outputRange: [0, 1],
    extrapolate: 'extend',
  });

  useEffect(() => {
    const offset = activeIndexRef.current * pageWidth;

    pendingTarget.current = null;

    scrollRef.current?.scrollTo({
      x: offset,
      animated: false,
    });

    scrollX.setValue(offset);
  }, [pageWidth, scrollX]);

  function updateIndex(index: number) {
    activeIndexRef.current = index;
    setActiveIndex(index);
  }

  function goToPage(index: number, animate = true) {
    const target = Math.max(0, Math.min(index, pageCount - 1));

    const animated = animate && !reducedMotion;

    pendingTarget.current = target;

    updateIndex(target);

    scrollRef.current?.scrollTo({
      x: target * pageWidth,
      animated,
    });

    if (!animated) {
      scrollX.setValue(target * pageWidth);
    }
  }

  function handleNext(index: number) {
    if (activeIndexRef.current !== index) {
      return;
    }

    if (index === 1 && !renderWelcome) {
      onWelcome?.();
      return;
    }

    goToPage(index + 1);
  }

  function handleSkip(index: number) {
    if (activeIndexRef.current !== index) {
      return;
    }

    if (renderWelcome) {
      goToPage(2, false);
      return;
    }

    onWelcome?.();
  }

  function handleScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.x;

    const index = Math.max(
      0,
      Math.min(Math.round(offset / Math.max(1, pageWidth)), pageCount - 1),
    );

    if (pendingTarget.current !== null && index !== pendingTarget.current) {
      return;
    }

    pendingTarget.current = null;

    updateIndex(index);
  }

  function handleScrollEndDrag(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.x;
    const index = Math.round(offset / Math.max(1, pageWidth));

    // Handle gestures that end exactly on a page boundary.
    if (Math.abs(offset - index * pageWidth) < 1) {
      handleScrollEnd(event);
    }
  }

  return (
    <View
      style={styles.container}
      onLayout={({ nativeEvent }) => {
        setPageWidth(Math.max(1, nativeEvent.layout.width));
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
                { useNativeDriver: true },
              )
        }
        onScrollBeginDrag={() => {
          pendingTarget.current = null;
        }}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleScrollEnd}
      >
        {onboardingContent.map((content, index) => (
          <View
            key={content.id}
            style={[styles.page, { width: pageWidth }]}
            accessibilityElementsHidden={activeIndex !== index}
            importantForAccessibility={
              activeIndex === index ? 'auto' : 'no-hide-descendants'
            }
          >
            <OnboardingSlide
              content={content}
              activeIndex={activeIndex}
              pageCount={3}
              motion={
                reducedMotion ? undefined : createSlideMotion(progress, index)
              }
              progress={reducedMotion ? undefined : progress}
              onNext={() => handleNext(index)}
              onSkip={() => handleSkip(index)}
            />
          </View>
        ))}

        {renderWelcome && (
          <View
            style={[styles.page, { width: pageWidth }]}
            accessibilityElementsHidden={activeIndex !== 2}
            importantForAccessibility={
              activeIndex === 2 ? 'auto' : 'no-hide-descendants'
            }
          >
            {renderWelcome(
              reducedMotion ? undefined : createSlideMotion(progress, 2),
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
    backgroundColor: brand.colors.background,
  },

  page: {
    flexShrink: 0,
  },
});
