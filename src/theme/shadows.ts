import { ViewStyle } from 'react-native';

/**
 * Shadow tokens. Properties are a subset of ViewStyle that carry shadow info.
 * Both iOS shadow props and Android `elevation` are set so each platform
 * reads what it needs and ignores the rest.
 */
export type ShadowToken = Pick<
  ViewStyle,
  | 'shadowColor'
  | 'shadowOpacity'
  | 'shadowRadius'
  | 'shadowOffset'
  | 'elevation'
>;

export type ShadowKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

function shadow(
  color: string,
  opacity: number,
  radius: number,
  y: number,
  elevation: number,
): ShadowToken {
  return {
    shadowColor:   color,
    shadowOpacity: opacity,
    shadowRadius:  radius,
    shadowOffset:  { width: 0, height: y },
    elevation,
  };
}

const NONE: ShadowToken = {};

/**
 * Build a complete shadow scale for the given mode.
 * Dark mode uses near-invisible shadows - depth is achieved through
 * layered surface colors, not elevation.
 */
export function buildShadows(
  mode: 'light' | 'dark',
  shadowColor: string,
): Record<ShadowKey, ShadowToken> {
  if (mode === 'dark') {
    return {
      xs: NONE,
      sm: NONE,
      md: shadow('rgba(0,0,0,0.55)', 1, 12, 4, 3),
      lg: shadow('rgba(0,0,0,0.65)', 1, 20, 8, 6),
      xl: shadow('rgba(0,0,0,0.75)', 1, 32, 14, 12),
    };
  }
  return {
    xs: shadow(shadowColor, 1,  3,  1,  1),
    sm: shadow(shadowColor, 1,  8,  3,  2),
    md: shadow(shadowColor, 1, 16,  6,  4),
    lg: shadow(shadowColor, 1, 28, 10,  8),
    xl: shadow(shadowColor, 1, 44, 18, 16),
  };
}
