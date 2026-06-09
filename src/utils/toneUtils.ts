import { AppTheme } from '@/theme';

/**
 * Tone options for QuickActionCard tiles and related UI elements.
 * Defined here (not in QuickActionCard) to break the circular dependency
 * that would result from toneUtils ← QuickActionCard ← toneUtils.
 */
export type QuickActionTone = 'primary' | 'secondary' | 'accent';

/**
 * Returns `{ bg, fg }` semantic colors for a given QuickActionTone.
 * Used by QuickActionCard (for the icon background) and callers (for the
 * icon foreground color), so the tone→color derivation lives in one place.
 */
export function resolveToneColors(
  tone: QuickActionTone,
  theme: AppTheme,
): { bg: string; fg: string } {
  switch (tone) {
    case 'secondary':
      return { bg: theme.colors.secondarySoft, fg: theme.colors.secondary };
    case 'accent':
      return { bg: theme.colors.accentSoft, fg: theme.colors.accent };
    case 'primary':
    default:
      return { bg: theme.colors.primarySoft, fg: theme.colors.primary };
  }
}
