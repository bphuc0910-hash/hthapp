import { Platform } from 'react-native';

export const THEME = {
  bg: '#FFF3F6',
  bgGradientStart: '#FFEAF0',
  bgGradientMid: '#FFF6F8',
  bgGradientEnd: '#FDF5EE',
  surface: '#FFFFFF',
  surfaceAlt: '#FFF0F4',
  primary: '#C92A58',
  primarySoft: '#FCE4EC',
  accent: '#F59E0B',
  accentSoft: '#FEF3C7',
  mintSoft: '#E6F7F1',
  mintText: '#0F766E',
  text: '#23171D',
  textMuted: '#7A646E',
  border: '#F3D6E0',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#15803D',
  shadow: '#7A2744',
} as const;

export const SAKURA_UI = {
  cardRadius: 24,
  inputRadius: 16,
  pillRadius: 999,
  petalOpacity: 0.85,
} as const;

const palette = {
  text: THEME.text,
  textSecondary: THEME.textMuted,
  background: THEME.bg,
  backgroundElement: THEME.surfaceAlt,
  backgroundSelected: THEME.primarySoft,
  tint: THEME.primary,
  icon: THEME.textMuted,
  tabIconDefault: THEME.textMuted,
  tabIconSelected: THEME.primary,
  card: THEME.surface,
  border: THEME.border,
} as const;

export const Colors = {
  light: palette,
  dark: palette,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
} as const;

export const MaxContentWidth = 960;

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    serif: 'Georgia',
    mono: 'Menlo',
  },
  android: {
    sans: 'sans-serif',
    serif: 'serif',
    mono: 'monospace',
  },
  default: {
    sans: 'System',
    serif: 'serif',
    mono: 'monospace',
  },
});

export type ThemeColor = keyof typeof Colors.light;