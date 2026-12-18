
import {
  createContext,
  useContext,
  type PropsWithChildren,
} from 'react';

import type { TextStyle } from 'react-native';

import { useFonts } from 'expo-font';

import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
} from '@expo-google-fonts/montserrat';

export const fonts = {
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  extraBold: 'Montserrat_800ExtraBold',
} as const;

type FontWeight = keyof typeof fonts;

const fallbackWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extraBold: '800',
} as const;

type FontContextValue = {
  loaded: boolean;
  ready: boolean;
};

const FontContext = createContext<FontContextValue>({
  loaded: false,
  ready: false,
});

export function FontProvider({
  children,
}: PropsWithChildren) {
  const [loaded, error] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  return (
    <FontContext.Provider
      value={{
        loaded: loaded && !error,
        ready: loaded || Boolean(error),
      }}
    >
      {children}
    </FontContext.Provider>
  );
}

export function useFontStatus() {
  return useContext(FontContext);
}

export function useTypography() {
  const { loaded } = useContext(FontContext);

  return function fontStyle(
    weight: FontWeight = 'regular',
  ): TextStyle {
    return loaded
      ? {
        fontFamily: fonts[weight],
        fontWeight: 'normal',
      }
      : {
        fontWeight: fallbackWeights[weight],
      };
  };
}
