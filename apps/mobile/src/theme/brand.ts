export const brand = {
  colors: {
    primary: '#2072B4',

    activeMode:'#0BB6AA',
    navy: '#071737',
    accent: '#B1D8CB',
    white: '#FFFFFF',
    background: '#F3F9FB',
    surface: '#FFFFFF',
    text: '#5B5B5B',
    textSecondary: '#66747C',
    border: '#B8C5CB',
    disabled: '#DCE5E9',
    disabledText: '#647078',
    
  },

  gradients: {
    vertical: 'linear-gradient(177.96deg, #2072B4 -0.24%, #071737 98.28%)',

    horizontal: 'linear-gradient(90deg, #2072B4 0%, #092043 99.76%)',

    // surface: 'linear-gradient(135deg, #E8F5FF 0%, #FFFFFF 80%)',
    surface: 'linear-gradient(183.39deg, #E8F5FF 0.19%, #FFFFFF 98.12%)',
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },

  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 48,
    full: 999,
  },

  typography: {
    heading: 28,
    title: 24,
    body: 16,
    caption: 14,
    small: 12,
  },
} as const;
