/** 4-point base spacing scale */
export const spacing = {
  xxs:   4,
  xs:    8,
  sm:    12,
  md:    16,
  lg:    20,
  xl:    24,
  xxl:   32,
  xxxl:  48,
  xxxxl: 64,
} as const;

/** Border radius tokens */
export const radii = {
  none:  0,
  xs:    4,
  sm:    8,
  md:    12,
  lg:    16,
  xl:    20,
  xxl:   24,
  card:  20,
  xxxl:  32,
  pill:  999,
} as const;

/** Border width tokens */
export const borderWidths = {
  hairline: 0.5,
  thin:     1,
  medium:   1.5,
  thick:    2,
} as const;

/** Standard icon size tokens */
export const iconSizes = {
  xs:  14,
  sm:  18,
  md:  22,
  lg:  28,
  xl:  36,
} as const;

/** Union of spacing key names - e.g. 'sm' | 'md' | 'lg' */
export type SpacingKey = keyof typeof spacing;
/** Union of radius key names */
export type RadiusKey = keyof typeof radii;

// Backward-compatible aliases
export type Spacing = keyof typeof spacing;
export type Radius  = keyof typeof radii;
