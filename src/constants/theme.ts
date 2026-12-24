/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

export const THEME = {
  bg: '#FAF6F0',          // Nền kem ấm hợp logo hoa hướng dương
  surface: '#FFFFFF',     // Nền card nổi
  surfaceAlt: '#F3EDE4',  // Nền ô tìm kiếm / input / ảnh chờ
  primary: '#C92A58',     // Đỏ berry dịu mắt hơn đỏ chói cũ
  primarySoft: '#FDE8EE', // Nền nhạt cho chip / icon tim
  accent: '#F59E0B',      // Vàng hoa hướng dương
  accentSoft: '#FEF3C7',  // Nền badge sao / nút Gần tôi
  text: '#1F1A17',        // Chữ chính nâu đen ấm
  textMuted: '#736B63',   // Chữ phụ
  border: '#E9E1D6',      // Viền mảnh dịu mắt
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#15803D',
  shadow: '#3B2818',
} as const;
