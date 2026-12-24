import { Platform } from 'react-native';

export const THEME = {
  bg: '#FFF5F9',
  bgGradientStart: '#FBD7E6',
  bgGradientMid: '#FDF0F6',
  bgGradientEnd: '#FFF7FA',
  surface: '#FFFFFF',
  surfaceAlt: '#FCEBF2',
  primary: '#E03377',
  primaryStart: '#F04E8E',
  primaryEnd: '#CE2468',
  primarySoft: '#FDE6F0',
  accent: '#F5B335',
  accentSoft: '#FFF3D1',
  mintSoft: '#D8F6ED',
  mintText: '#0F8F73',
  noteBg: '#F9EDF2',
  priceBg: '#FDEEF4',
  logoBorder: '#F3D28A',
  text: '#261820',
  textMuted: '#6E5A64',
  border: '#F4CFE0',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#15803D',
  shadow: '#D94B87',
} as const;

export const SAKURA_UI = {
  cardRadius: 24,
  inputRadius: 28,
  pillRadius: 999,
  petalOpacity: 0.9,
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