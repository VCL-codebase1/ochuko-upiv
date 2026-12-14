import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { Image } from 'expo-image';
import { Animated } from 'react-native';

import { AnimatedSplash, SPLASH_DURATION } from './AnimatedSplash';

jest.mock('expo-image', () => ({
  Image: () => null,
}));

describe('AnimatedSplash', () => {
  const onReady = jest.fn();
  const onError = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function getImage() {
    return screen.UNSAFE_getByType(Image);
  }

  it('renders the opening frame without autoplay', () => {
    render(
      <AnimatedSplash phase="opening" onReady={onReady} onError={onError} />,
    );

    expect(getImage().props.autoplay).toBe(false);

    fireEvent(getImage(), 'display');

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('starts playback and reports readiness only once', () => {
    render(
      <AnimatedSplash phase="playing" onReady={onReady} onError={onError} />,
    );

    expect(getImage().props.autoplay).toBe(true);

    fireEvent(getImage(), 'display');
    fireEvent(getImage(), 'display');

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('reveals the brand after the eye animation finishes', () => {
    const reveal = Animated.stagger(100, []);

    const start = jest.spyOn(reveal, 'start').mockImplementation(() => {});

    jest.spyOn(reveal, 'stop').mockImplementation(() => {});

    jest.spyOn(Animated, 'stagger').mockReturnValue(reveal);

    render(
      <AnimatedSplash phase="playing" onReady={onReady} onError={onError} />,
    );

    fireEvent(getImage(), 'display');

    act(() => {
      jest.advanceTimersByTime(3211);
    });

    expect(start).not.toHaveBeenCalled();
    expect(getImage().props.autoplay).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });

    expect(start).toHaveBeenCalledTimes(1);
    expect(getImage().props.autoplay).toBe(false);

    expect(screen.getByText('OCHUKO')).toBeTruthy();
    expect(screen.getByText('UPIV-TRUSTECH')).toBeTruthy();
  });

  it('renders the final static branding', () => {
    render(
      <AnimatedSplash phase="final" onReady={onReady} onError={onError} />,
    );

    expect(getImage().props.autoplay).toBe(false);

    expect(screen.getByText('OCHUKO')).toHaveStyle({
      opacity: 1,
    });

    expect(screen.getByText('UPIV-TRUSTECH')).toHaveStyle({
      opacity: 1,
    });

    fireEvent(getImage(), 'display');

    expect(onReady).not.toHaveBeenCalled();
  });

  it('reports image loading errors', () => {
    render(
      <AnimatedSplash phase="playing" onReady={onReady} onError={onError} />,
    );

    fireEvent(getImage(), 'error', {
      error: 'Unable to load animation',
    });

    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('cleans up the reveal timer when unmounted', () => {
    const reveal = Animated.stagger(100, []);

    const start = jest.spyOn(reveal, 'start').mockImplementation(() => {});

    const stop = jest.spyOn(reveal, 'stop').mockImplementation(() => {});

    jest.spyOn(Animated, 'stagger').mockReturnValue(reveal);

    const { unmount } = render(
      <AnimatedSplash phase="playing" onReady={onReady} onError={onError} />,
    );

    fireEvent(getImage(), 'display');

    unmount();

    act(() => {
      jest.advanceTimersByTime(SPLASH_DURATION);
    });

    expect(start).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalled();
  });
});
