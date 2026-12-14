import { createContext, useContext, type PropsWithChildren } from 'react';

import type { TextStyle } from 'react-native';

import { useFonts } from 'expo-font';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

type FontWeight = keyof typeof fonts;

const fallbackWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extraBold: '800',
} as const;

const FontContext = createContext(false);

export function FontProvider({ children }: PropsWithChildren) {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  return (
    <FontContext.Provider value={loaded && !error}>
      {children}
    </FontContext.Provider>
  );
}

export function useTypography() {
  const loaded = useContext(FontContext);

  return function fontStyle(weight: FontWeight = 'regular'): TextStyle {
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
