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

/**
 * Global design tokens adhering to frontend-design and Vercel React Native design principles.
 * Centralizes palette, border radii, spacing steps, and typography variants so screens
 * and components stay visually consistent without raw literals.
 */
export const DesignTokens = {
  colors: {
    bgPrimary: '#0B0F17',
    bgCard: '#151B26',
    bgElevated: '#1E293B',
    bgSurface: '#111827',
    bgOverlaySolid: '#0F172A',
    borderSubtle: '#232B3A',
    borderFocus: '#334155',
    accentCyan: '#38BDF8',
    accentEmerald: '#10B981',
    accentRose: '#F43F5E',
    accentAmber: '#F59E0B',
    accentBlue: '#0284C7',
    accentDanger: '#EF4444',
    accentCrimson: '#E11D48',
    textPrimary: '#F8FAFC',
    textLight: '#E2E8F0',
    textLabel: '#CBD5E1',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    textDim: '#475569',
    white: '#FFFFFF',
    black: '#000000',
    brandGoogle: '#EA4335',
    cyanTint: 'rgba(56, 189, 248, 0.12)',
    cyanTintSubtle: 'rgba(56, 189, 248, 0.08)',
    cyanTintMedium: 'rgba(56, 189, 248, 0.15)',
    cyanTintStrong: 'rgba(56, 189, 248, 0.22)',
    cyanBorder: 'rgba(56, 189, 248, 0.3)',
    cyanBorderSoft: 'rgba(56, 189, 248, 0.25)',
    cyanBorderMedium: 'rgba(56, 189, 248, 0.35)',
    cyanBorderStrong: 'rgba(56, 189, 248, 0.5)',
    emeraldTint: 'rgba(16, 185, 129, 0.12)',
    emeraldTintMedium: 'rgba(16, 185, 129, 0.15)',
    emeraldBorder: 'rgba(16, 185, 129, 0.25)',
    emeraldBorderStrong: 'rgba(16, 185, 129, 0.3)',
    roseTintSubtle: 'rgba(244, 63, 94, 0.1)',
    roseTint: 'rgba(244, 63, 94, 0.15)',
    roseTintMedium: 'rgba(244, 63, 94, 0.25)',
    roseBorder: 'rgba(244, 63, 94, 0.3)',
    dangerTintSubtle: 'rgba(239, 68, 68, 0.08)',
    dangerTintLight: 'rgba(239, 68, 68, 0.1)',
    dangerTint: 'rgba(239, 68, 68, 0.12)',
    dangerBorder: 'rgba(239, 68, 68, 0.25)',
    dangerBorderStrong: 'rgba(239, 68, 68, 0.3)',
    amberTint: 'rgba(245, 158, 11, 0.15)',
    amberBorder: 'rgba(245, 158, 11, 0.35)',
    googleTint: 'rgba(234, 67, 53, 0.1)',
    overlayDark: 'rgba(11, 15, 23, 0.72)',
    overlayDarkStrong: 'rgba(11, 15, 23, 0.85)',
    overlayCardLight: 'rgba(21, 27, 38, 0.88)',
    overlayCard: 'rgba(21, 27, 38, 0.92)',
    overlayFloating: 'rgba(15, 23, 42, 0.92)',
    overlayFloatingStrong: 'rgba(15, 23, 42, 0.94)',
    overlayVideoPill: 'rgba(15, 23, 42, 0.85)',
    overlayBorder: 'rgba(51, 65, 85, 0.6)',
    scrimLight: 'rgba(0, 0, 0, 0.6)',
    scrimDark: 'rgba(0, 0, 0, 0.65)',
    scrimModal: 'rgba(0, 0, 0, 0.75)',
    whiteMuted: 'rgba(255, 255, 255, 0.75)',
    whiteSubtle: 'rgba(255, 255, 255, 0.65)',
    whiteBorder: 'rgba(255, 255, 255, 0.1)',
    hairline: 'rgba(255, 255, 255, 0.06)',
    hairlineSubtle: 'rgba(255, 255, 255, 0.04)',
  },
  radii: {
    xxs: 4,
    xs: 6,
    sm: 8,
    md: 10,
    base: 12,
    lg: 14,
    card: 16,
    xl: 18,
    xxl: 20,
    pill: 22,
    modal: 24,
    full: 9999,
  },
  spacing: {
    xxs: 2,
    xs: 4,
    sm: 6,
    md: 8,
    compact: 10,
    base: 12,
    lg: 14,
    xl: 16,
    card: 18,
    xxl: 20,
    xxxl: 24,
    section: 32,
    empty: 48,
  },
  typography: {
    heroTitle: {
      fontSize: 32,
      fontWeight: '800' as const,
      letterSpacing: -0.6,
    },
    displayTitle: {
      fontSize: 26,
      fontWeight: '700' as const,
      letterSpacing: -0.4,
    },
    screenTitle: {
      fontSize: 22,
      fontWeight: '700' as const,
      letterSpacing: -0.5,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700' as const,
    },
    sectionHeading: {
      fontSize: 18,
      fontWeight: '700' as const,
      letterSpacing: -0.3,
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: '600' as const,
      letterSpacing: -0.3,
    },
    bodyLg: {
      fontSize: 16,
      fontWeight: '600' as const,
    },
    body: {
      fontSize: 15,
      fontWeight: '400' as const,
    },
    bodyMedium: {
      fontSize: 15,
      fontWeight: '500' as const,
    },
    bodyBold: {
      fontSize: 15,
      fontWeight: '600' as const,
    },
    label: {
      fontSize: 14,
      fontWeight: '600' as const,
    },
    button: {
      fontSize: 14,
      fontWeight: '700' as const,
    },
    caption: {
      fontSize: 13,
      fontWeight: '500' as const,
    },
    captionBold: {
      fontSize: 13,
      fontWeight: '600' as const,
    },
    screenSubtitle: {
      fontSize: 12,
      fontWeight: '400' as const,
    },
    meta: {
      fontSize: 12,
      fontWeight: '500' as const,
    },
    metaBold: {
      fontSize: 12,
      fontWeight: '600' as const,
    },
    badge: {
      fontSize: 11,
      fontWeight: '600' as const,
    },
    micro: {
      fontSize: 10,
      fontWeight: '600' as const,
    },
    tiny: {
      fontSize: 9,
      fontWeight: '800' as const,
    },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '600' as const,
      textTransform: 'uppercase' as const,
      letterSpacing: 0.5,
    },
    weights: {
      regular: '400' as const,
      medium: '500' as const,
      semibold: '600' as const,
      bold: '700' as const,
      extrabold: '800' as const,
    },
  },
} as const;
