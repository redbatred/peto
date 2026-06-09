import { palette } from './palette';
import { spacing, radii, borderWidths, iconSizes } from './spacing';
import { buildShadows, ShadowKey, ShadowToken } from './shadows';
import { buildTokens, ThemeTokens } from './tokens';

// Re-export primitive scales so consumers only need to import from '@/theme'
export { spacing, radii, borderWidths, iconSizes };

/**
 * Semantic color tokens. Components read ONLY from this interface -
 * never from `palette` directly. This ensures dark/light mode consistency.
 */
export interface ThemeColors {
  // ── Surfaces ──────────────────────────────────────────────────────────────
  background:    string;
  surface:       string;
  card:          string;
  cardElevated:  string;
  border:        string;
  borderStrong:  string;
  divider:       string;

  // ── Text ──────────────────────────────────────────────────────────────────
  textPrimary:   string;
  textSecondary: string;
  textTertiary:  string;
  textInverse:   string;
  textOnPrimary: string;

  // ── Brand / Actions ───────────────────────────────────────────────────────
  primary:        string;   // teal
  primarySoft:    string;   // teal tinted background
  primaryPressed: string;
  secondary:      string;   // purple
  secondarySoft:  string;
  accent:         string;   // coral - alerts, overdue
  accentSoft:     string;

  // ── Semantic States ───────────────────────────────────────────────────────
  success:     string;
  successSoft: string;
  warning:     string;
  warningSoft: string;
  danger:      string;
  dangerSoft:  string;
  info:        string;
  infoSoft:    string;

  // ── Input-specific ────────────────────────────────────────────────────────
  inputBackground:  string;
  inputBorder:      string;
  inputBorderFocus: string;
  inputBorderError: string;

  // ── Disabled State ────────────────────────────────────────────────────────
  disabled:     string;
  disabledText: string;

  // ── Skeleton / Loading ────────────────────────────────────────────────────
  skeleton:          string;
  skeletonHighlight: string;

  // ── Misc ──────────────────────────────────────────────────────────────────
  overlay: string;
  shadow:  string;
}

export interface AppTheme {
  mode:         'light' | 'dark';
  colors:       ThemeColors;
  spacing:      typeof spacing;
  radii:        typeof radii;
  borderWidths: typeof borderWidths;
  iconSizes:    typeof iconSizes;
  shadows:      Record<ShadowKey, ShadowToken>;
  tokens:       ThemeTokens;
}

// ── Light Mode ────────────────────────────────────────────────────────────────

const lightColors: ThemeColors = {
  background:   palette.light.background,
  surface:      palette.light.surface,
  card:         palette.light.card,
  cardElevated: palette.light.cardElevated,
  border:       palette.light.border,
  borderStrong: palette.light.borderStrong,
  divider:      palette.light.divider,

  textPrimary:   palette.light.textPrimary,
  textSecondary: palette.light.textSecondary,
  textTertiary:  palette.light.textTertiary,
  textInverse:   palette.white,
  textOnPrimary: palette.white,

  primary:        palette.teal,
  primarySoft:    palette.mint,
  primaryPressed: palette.tealDark,
  secondary:      palette.purple,
  secondarySoft:  palette.lavender,
  accent:         palette.coral,
  accentSoft:     palette.cream,

  success:     palette.green,
  successSoft: palette.greenAlpha12,
  warning:     palette.amber,
  warningSoft: palette.amberAlpha12,
  danger:      palette.coral,
  dangerSoft:  palette.roseBlush,
  info:        palette.purple,
  infoSoft:    palette.lavender,

  inputBackground:  palette.light.inputBackground,
  inputBorder:      palette.light.border,
  inputBorderFocus: palette.teal,
  inputBorderError: palette.coral,

  disabled:     palette.light.disabled,
  disabledText: palette.light.disabledText,

  skeleton:          palette.light.skeleton,
  skeletonHighlight: palette.light.skeletonHighlight,

  overlay: palette.overlayLight,
  shadow:  'rgba(13, 27, 42, 0.10)',
};

const lightShadows = buildShadows('light', 'rgba(13, 27, 42, 0.10)');

export const lightTheme: AppTheme = {
  mode:         'light',
  colors:       lightColors,
  spacing,
  radii,
  borderWidths,
  iconSizes,
  shadows:      lightShadows,
  tokens:       buildTokens(lightColors, 'light', lightShadows),
};

// ── Dark Mode ─────────────────────────────────────────────────────────────────

const darkColors: ThemeColors = {
  background:   palette.dark.background,
  surface:      palette.dark.surface,
  card:         palette.dark.card,
  cardElevated: palette.dark.cardElevated,
  border:       palette.dark.border,
  borderStrong: palette.dark.borderStrong,
  divider:      palette.dark.divider,

  textPrimary:   palette.dark.textPrimary,
  textSecondary: palette.dark.textSecondary,
  textTertiary:  palette.dark.textTertiary,
  textInverse:   palette.navy,
  textOnPrimary: palette.white,

  primary:        palette.teal,
  primarySoft:    palette.tealAlpha16,
  primaryPressed: palette.tealSoft,
  secondary:      palette.purple,
  secondarySoft:  palette.purpleAlpha18,
  accent:         palette.coral,
  accentSoft:     palette.coralAlpha16,

  success:     palette.greenLight,
  successSoft: palette.greenAlpha18,
  warning:     palette.amberLight,
  warningSoft: palette.amberAlpha18,
  danger:      palette.coral,
  dangerSoft:  palette.coralAlpha16,
  info:        palette.purpleSoft,
  infoSoft:    palette.purpleAlpha18,

  inputBackground:  palette.dark.inputBackground,
  inputBorder:      palette.dark.border,
  inputBorderFocus: palette.teal,
  inputBorderError: palette.coral,

  disabled:     palette.dark.disabled,
  disabledText: palette.dark.disabledText,

  skeleton:          palette.dark.skeleton,
  skeletonHighlight: palette.dark.skeletonHighlight,

  // Dark mode: no visible shadow - depth via surface layering
  overlay: palette.overlayDark,
  shadow:  'rgba(0, 0, 0, 0)',
};

const darkShadows = buildShadows('dark', '');

export const darkTheme: AppTheme = {
  mode:         'dark',
  colors:       darkColors,
  spacing,
  radii,
  borderWidths,
  iconSizes,
  shadows:      darkShadows,
  tokens:       buildTokens(darkColors, 'dark', darkShadows),
};
