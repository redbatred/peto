import { ViewStyle } from 'react-native';
import type { WithSpringConfig, WithTimingConfig } from 'react-native-reanimated';
import type { ThemeColors } from './theme';
import type { ShadowToken, ShadowKey } from './shadows';
import { spacing, radii, borderWidths } from './spacing';

// ── Card Tokens ───────────────────────────────────────────────────────────────

export interface CardTokens {
  /** Standard flat card - use for most lists */
  base: ViewStyle;
  /** Lifted card with shadow - use for featured / hero items */
  elevated: ViewStyle;
  /** Card with explicit border, no shadow - use inside surfaces */
  outlined: ViewStyle;
  /** Teal-tinted card - use for primary CTAs, highlighted items */
  tinted: ViewStyle;
}

// ── Button Tokens ─────────────────────────────────────────────────────────────

export interface ButtonVariant {
  container:        ViewStyle;
  containerPressed: ViewStyle;
  containerDisabled: ViewStyle;
  labelColor:        string;
  labelColorDisabled: string;
}

export interface ButtonTokens {
  /** Dominant CTA - teal fill, white label */
  primary:  ButtonVariant;
  /** Supporting action - soft teal fill / outlined */
  secondary: ButtonVariant;
  /** Inline / icon-adjacent action - no background */
  ghost:    ButtonVariant;
  /** Destructive action - coral fill */
  danger:   ButtonVariant;
  /** Neutral bordered action */
  outline:  ButtonVariant;
}

// ── Input Tokens ──────────────────────────────────────────────────────────────

export interface InputTokens {
  container:         ViewStyle;
  containerFocused:  ViewStyle;
  containerError:    ViewStyle;
  containerDisabled: ViewStyle;
}

// ── Badge Tokens ──────────────────────────────────────────────────────────────

export interface BadgeColorPair {
  bg: string;
  fg: string;
}

export interface BadgeTokens {
  primary:   BadgeColorPair;
  secondary: BadgeColorPair;
  accent:    BadgeColorPair;
  success:   BadgeColorPair;
  warning:   BadgeColorPair;
  danger:    BadgeColorPair;
  neutral:   BadgeColorPair;
  /** Vaccine / appointment past due */
  overdue:   BadgeColorPair;
  /** Due within 30 days */
  upcoming:  BadgeColorPair;
  /** Booking confirmed / active */
  active:    BadgeColorPair;
}

// ── Animation Tokens ──────────────────────────────────────────────────────────

export interface AnimationTokens {
  /** Default spring - interactive press feedback */
  spring:       WithSpringConfig;
  /** Snappy spring - micro-interactions, toggles */
  snappySpring: WithSpringConfig;
  /** Smooth spring - page / sheet transitions */
  smoothSpring: WithSpringConfig;
  timing: {
    fast:   WithTimingConfig;
    normal: WithTimingConfig;
    slow:   WithTimingConfig;
  };
}

// ── Divider Token ─────────────────────────────────────────────────────────────

export interface DividerToken {
  hairline: ViewStyle;
  section:  ViewStyle;
}

// ── Combined Tokens ───────────────────────────────────────────────────────────

export interface ThemeTokens {
  card:      CardTokens;
  button:    ButtonTokens;
  input:     InputTokens;
  badge:     BadgeTokens;
  animation: AnimationTokens;
  divider:   DividerToken;
}

// ── Factory ───────────────────────────────────────────────────────────────────

export function buildTokens(
  colors: ThemeColors,
  mode: 'light' | 'dark',
  shadows: Record<ShadowKey, ShadowToken>,
): ThemeTokens {

  // ── Cards ─────────────────────────────────────────────────────────────────

  const darkBorder: ViewStyle = mode === 'dark'
    ? { borderWidth: borderWidths.thin, borderColor: colors.border }
    : {};

  const card: CardTokens = {
    base: {
      backgroundColor: colors.card,
      borderRadius:    radii.xl,
      padding:         spacing.md,
      ...darkBorder,
    },
    elevated: {
      backgroundColor: colors.cardElevated,
      borderRadius:    radii.xl,
      padding:         spacing.md,
      ...darkBorder,
      ...shadows.md,
    },
    outlined: {
      backgroundColor: colors.card,
      borderRadius:    radii.xl,
      borderWidth:     borderWidths.thin,
      borderColor:     colors.border,
      padding:         spacing.md,
    },
    tinted: {
      backgroundColor: colors.primarySoft,
      borderRadius:    radii.xl,
      borderWidth:     mode === 'dark' ? borderWidths.thin : 0,
      borderColor:     mode === 'dark' ? colors.primary : 'transparent',
      padding:         spacing.md,
    },
  };

  // ── Buttons ───────────────────────────────────────────────────────────────

  const button: ButtonTokens = {
    primary: {
      container: {
        backgroundColor: colors.primary,
        borderRadius:    radii.lg,
      },
      containerPressed: {
        backgroundColor: colors.primaryPressed,
        borderRadius:    radii.lg,
      },
      containerDisabled: {
        backgroundColor: colors.disabled,
        borderRadius:    radii.lg,
      },
      labelColor:         colors.textOnPrimary,
      labelColorDisabled: colors.disabledText,
    },

    secondary: {
      container: {
        backgroundColor: mode === 'light' ? colors.primarySoft : 'transparent',
        borderRadius:    radii.lg,
        borderWidth:     mode === 'dark' ? borderWidths.thin : 0,
        borderColor:     colors.primary,
      },
      containerPressed: {
        backgroundColor: colors.primarySoft,
        borderRadius:    radii.lg,
        borderWidth:     mode === 'dark' ? borderWidths.thin : 0,
        borderColor:     colors.primary,
      },
      containerDisabled: {
        backgroundColor: colors.disabled,
        borderRadius:    radii.lg,
      },
      labelColor:         colors.primary,
      labelColorDisabled: colors.disabledText,
    },

    ghost: {
      container: {
        backgroundColor: 'transparent',
        borderRadius:    radii.lg,
      },
      containerPressed: {
        backgroundColor: colors.overlay,
        borderRadius:    radii.lg,
      },
      containerDisabled: {
        backgroundColor: 'transparent',
        borderRadius:    radii.lg,
      },
      labelColor:         colors.primary,
      labelColorDisabled: colors.disabledText,
    },

    danger: {
      container: {
        backgroundColor: colors.danger,
        borderRadius:    radii.lg,
      },
      containerPressed: {
        backgroundColor: colors.danger,
        borderRadius:    radii.lg,
        opacity:         0.84,
      },
      containerDisabled: {
        backgroundColor: colors.disabled,
        borderRadius:    radii.lg,
      },
      labelColor:         colors.textOnPrimary,
      labelColorDisabled: colors.disabledText,
    },

    outline: {
      container: {
        backgroundColor: 'transparent',
        borderRadius:    radii.lg,
        borderWidth:     borderWidths.medium,
        borderColor:     colors.borderStrong,
      },
      containerPressed: {
        backgroundColor: colors.overlay,
        borderRadius:    radii.lg,
        borderWidth:     borderWidths.medium,
        borderColor:     colors.borderStrong,
      },
      containerDisabled: {
        backgroundColor: 'transparent',
        borderRadius:    radii.lg,
        borderWidth:     borderWidths.thin,
        borderColor:     colors.disabled,
      },
      labelColor:         colors.textPrimary,
      labelColorDisabled: colors.disabledText,
    },
  };

  // ── Inputs ────────────────────────────────────────────────────────────────

  const input: InputTokens = {
    container: {
      backgroundColor: colors.inputBackground,
      borderRadius:    radii.lg,
      borderWidth:     borderWidths.thin,
      borderColor:     colors.inputBorder,
    },
    containerFocused: {
      backgroundColor: colors.inputBackground,
      borderRadius:    radii.lg,
      borderWidth:     borderWidths.medium,
      borderColor:     colors.inputBorderFocus,
    },
    containerError: {
      backgroundColor: colors.inputBackground,
      borderRadius:    radii.lg,
      borderWidth:     borderWidths.medium,
      borderColor:     colors.inputBorderError,
    },
    containerDisabled: {
      backgroundColor: colors.disabled,
      borderRadius:    radii.lg,
      borderWidth:     borderWidths.thin,
      borderColor:     colors.border,
      opacity:         0.6,
    },
  };

  // ── Badges ────────────────────────────────────────────────────────────────

  const badge: BadgeTokens = {
    primary:   { bg: colors.primarySoft,   fg: colors.primary      },
    secondary: { bg: colors.secondarySoft, fg: colors.secondary    },
    accent:    { bg: colors.accentSoft,    fg: colors.accent       },
    success:   { bg: colors.successSoft,   fg: colors.success      },
    warning:   { bg: colors.warningSoft,   fg: colors.warning      },
    danger:    { bg: colors.dangerSoft,    fg: colors.danger       },
    neutral:   { bg: colors.surface,       fg: colors.textSecondary},
    overdue:   { bg: colors.dangerSoft,    fg: colors.danger       },
    upcoming:  { bg: colors.warningSoft,   fg: colors.warning      },
    active:    { bg: colors.successSoft,   fg: colors.success      },
  };

  // ── Animations ────────────────────────────────────────────────────────────

  const animation: AnimationTokens = {
    spring: {
      damping:   20,
      stiffness: 200,
      mass:      0.8,
    },
    snappySpring: {
      damping:   24,
      stiffness: 320,
      mass:      0.5,
    },
    smoothSpring: {
      damping:   30,
      stiffness: 120,
      mass:      1,
    },
    timing: {
      fast:   { duration: 150 },
      normal: { duration: 260 },
      slow:   { duration: 420 },
    },
  };

  // ── Dividers ──────────────────────────────────────────────────────────────

  const divider: DividerToken = {
    hairline: {
      height:          borderWidths.hairline,
      backgroundColor: colors.divider,
    },
    section: {
      height:          8,
      backgroundColor: colors.surface,
    },
  };

  return { card, button, input, badge, animation, divider };
}
