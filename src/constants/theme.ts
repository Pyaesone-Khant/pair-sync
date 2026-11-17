import '@/global.css';

/**
 * Global design tokens adhering to frontend-design and Vercel React Native design principles.
 * Centralizes a minimal, consistent palette, border radii, spacing steps, and typography variants
 * so screens and components stay visually cohesive without token bloat.
 */
export const DesignTokens = {
  colors: {
    // Surfaces & Borders
    bgPrimary: '#0B0F17',
    bgSurface: '#111827',
    bgCard: '#151B26',
    bgElevated: '#1E293B',
    borderSubtle: '#232B3A',
    borderFocus: '#334155',
    hairline: 'rgba(255, 255, 255, 0.06)',

    // Text
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',

    // Brand & Semantic Accents (+ Tint / Border pairs)
    accentCyan: '#38BDF8',
    accentBlue: '#0284C7',
    cyanTint: 'rgba(56, 189, 248, 0.14)',
    cyanBorder: 'rgba(56, 189, 248, 0.32)',

    accentEmerald: '#10B981',
    emeraldTint: 'rgba(16, 185, 129, 0.14)',
    emeraldBorder: 'rgba(16, 185, 129, 0.30)',

    accentDanger: '#EF4444',
    accentRose: '#F43F5E',
    dangerTint: 'rgba(239, 68, 68, 0.12)',
    dangerBorder: 'rgba(239, 68, 68, 0.28)',

    accentAmber: '#F59E0B',
    amberTint: 'rgba(245, 158, 11, 0.15)',
    brandGoogle: '#EA4335',

    // Neutrals & Overlays
    white: '#FFFFFF',
    whiteMuted: 'rgba(255, 255, 255, 0.72)',
    black: '#000000',
    overlayCard: 'rgba(21, 27, 38, 0.90)',
    overlayDark: 'rgba(11, 15, 23, 0.80)',
    scrim: 'rgba(0, 0, 0, 0.70)',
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
