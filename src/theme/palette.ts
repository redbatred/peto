/**
 * Peto brand palette - raw color tokens.
 * Never reference these directly in components; use the semantic
 * theme (`useTheme().colors`) or component tokens (`useTheme().tokens`).
 */
export const palette = {
  // ── Brand Navy ───────────────────────────────────────────────────────────
  navy: '#0D1B2A',
  navyDeep: '#06111F',
  navySurface: '#0B1728',
  navyCard: '#111F33',
  navyCardElevated: '#172B47',
  navyBorder: '#22324A',
  navyBorderStrong: '#2D4560',

  // ── Brand Teal ───────────────────────────────────────────────────────────
  teal: '#16B3A6',
  tealSoft: '#1ECBBD',
  tealDark: '#0E8A80',
  tealDeep: '#0A6860',
  tealAlpha16: 'rgba(22, 179, 166, 0.16)',
  tealAlpha24: 'rgba(22, 179, 166, 0.24)',

  // ── Brand Coral ──────────────────────────────────────────────────────────
  coral: '#FF8A65',
  coralSoft: '#FFA98A',
  coralDark: '#E56B47',
  coralAlpha16: 'rgba(255, 138, 101, 0.16)',

  // ── Brand Purple ─────────────────────────────────────────────────────────
  purple: '#7B6DFF',
  purpleSoft: '#9A8FFF',
  purpleDark: '#5A4FCC',
  purpleAlpha18: 'rgba(123, 109, 255, 0.18)',

  // ── Semantic Green ───────────────────────────────────────────────────────
  green: '#22C55E',
  greenLight: '#34D399',
  greenDark: '#16A34A',
  greenAlpha12: 'rgba(34, 197, 94, 0.12)',
  greenAlpha18: 'rgba(52, 211, 153, 0.18)',

  // ── Semantic Amber ───────────────────────────────────────────────────────
  amber: '#F59E0B',
  amberLight: '#FBBF24',
  amberDark: '#D97706',
  amberAlpha12: 'rgba(245, 158, 11, 0.12)',
  amberAlpha18: 'rgba(251, 191, 36, 0.18)',

  // ── Soft Tinted Backgrounds (light mode) ─────────────────────────────────
  mint: '#E6F7F4',
  mintStrong: '#C8EDE8',
  cream: '#FFF6EE',
  lavender: '#EEEBFF',
  roseBlush: '#FFF0EB',

  // ── Base ─────────────────────────────────────────────────────────────────
  white: '#FFFFFF',
  black: '#000000',

  // ── Light Mode Surface Tokens ─────────────────────────────────────────────
  light: {
    background: '#FFFFFF',
    surface: '#F6F9FB',
    card: '#FFFFFF',
    cardElevated: '#FFFFFF',
    inputBackground: '#F6F9FB',
    textPrimary: '#0D1B2A',
    textSecondary: '#64748B',
    textTertiary: '#94A3B8',
    border: '#E4EAF0',
    borderStrong: '#C8D6E3',
    divider: '#EEF2F6',
    disabled: '#EFF3F6',
    disabledText: '#B0BEC9',
    skeleton: '#EEF2F6',
    skeletonHighlight: '#F8FAFC',
  },

  // ── Dark Mode Surface Tokens ──────────────────────────────────────────────
  dark: {
    background: '#06111F',
    surface: '#0B1728',
    card: '#111F33',
    cardElevated: '#172B47',
    inputBackground: '#0F1E30',
    textPrimary: '#F0F6FC',
    textSecondary: '#AAB6C5',
    textTertiary: '#637587',
    border: '#1E3248',
    borderStrong: '#2D4560',
    divider: '#162537',
    disabled: '#162537',
    disabledText: '#445566',
    skeleton: '#172840',
    skeletonHighlight: '#1E3350',
  },

  // Modal scrim (theme.colors.overlay). A real dim, not a faint tint, so
  // modal backdrops actually darken the screen behind them.
  overlayLight:  'rgba(13, 27, 42, 0.50)',
  overlayLight8: 'rgba(13, 27, 42, 0.08)',
  overlayDark:   'rgba(0, 0, 0, 0.60)',
  overlayDark8:  'rgba(255, 255, 255, 0.08)',
} as const;
