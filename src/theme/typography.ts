import { Platform, TextStyle } from 'react-native';

const headingFamily = Platform.select({
  ios:     'Poppins-SemiBold',
  android: 'Poppins-SemiBold',
  default: 'System',
});

const bodyFamily = Platform.select({
  ios:     'Inter-Regular',
  android: 'Inter-Regular',
  default: 'System',
});

const monoFamily = Platform.select({
  ios:     'Menlo',
  android: 'monospace',
  default: 'monospace',
});

type VariantStyle = Pick<
  TextStyle,
  'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing' | 'fontFamily'
>;

export const typography = {
  families: {
    heading: headingFamily,
    body:    bodyFamily,
    mono:    monoFamily,
  },
  variants: {
    /** 32px - hero screens, onboarding displays */
    displayLg: {
      fontFamily:    headingFamily,
      fontSize:      32,
      lineHeight:    40,
      fontWeight:    '700',
      letterSpacing: -0.5,
    },
    /** 26px - screen titles */
    h1: {
      fontFamily:    headingFamily,
      fontSize:      26,
      lineHeight:    34,
      fontWeight:    '700',
      letterSpacing: -0.3,
    },
    /** 22px - section headings */
    h2: {
      fontFamily: headingFamily,
      fontSize:   22,
      lineHeight: 28,
      fontWeight: '600',
    },
    /** 18px - card headings, sub-section titles */
    h3: {
      fontFamily: headingFamily,
      fontSize:   18,
      lineHeight: 24,
      fontWeight: '600',
    },
    /** 16px - list item titles, row labels */
    h4: {
      fontFamily:    headingFamily,
      fontSize:      16,
      lineHeight:    22,
      fontWeight:    '600',
      letterSpacing: -0.1,
    },
    /** 16px - descriptive body text */
    bodyLg: {
      fontFamily: bodyFamily,
      fontSize:   16,
      lineHeight: 24,
      fontWeight: '400',
    },
    /** 14px - standard body text */
    body: {
      fontFamily: bodyFamily,
      fontSize:   14,
      lineHeight: 20,
      fontWeight: '400',
    },
    /** 12px - secondary body text, metadata */
    bodySm: {
      fontFamily: bodyFamily,
      fontSize:   12,
      lineHeight: 16,
      fontWeight: '400',
    },
    /** 13px semibold - form labels, keys in key-value pairs */
    label: {
      fontFamily:    bodyFamily,
      fontSize:      13,
      lineHeight:    18,
      fontWeight:    '600',
      letterSpacing: 0.1,
    },
    /** 15px - button text */
    button: {
      fontFamily:    headingFamily,
      fontSize:      15,
      lineHeight:    20,
      fontWeight:    '600',
      letterSpacing: 0.2,
    },
    /** 11px - helper text, timestamps, error messages */
    caption: {
      fontFamily:    bodyFamily,
      fontSize:      11,
      lineHeight:    14,
      fontWeight:    '500',
      letterSpacing: 0.3,
    },
    /** 10px all-caps - section overlines, category labels */
    overline: {
      fontFamily:    bodyFamily,
      fontSize:      10,
      lineHeight:    14,
      fontWeight:    '700',
      letterSpacing: 1.5,
    },
    /** 10px - bottom tab bar labels */
    tabLabel: {
      fontFamily:    bodyFamily,
      fontSize:      10,
      lineHeight:    12,
      fontWeight:    '600',
      letterSpacing: 0.3,
    },
    /** 28px bold - stat displays, vaccination counts, days remaining */
    numericLg: {
      fontFamily:    headingFamily,
      fontSize:      28,
      lineHeight:    34,
      fontWeight:    '700',
      letterSpacing: -1,
    },
    /** 20px bold - mid-size stat figures */
    numericMd: {
      fontFamily:    headingFamily,
      fontSize:      20,
      lineHeight:    26,
      fontWeight:    '700',
      letterSpacing: -0.5,
    },
    /** 13px monospace - passport numbers, IDs, codes */
    mono: {
      fontFamily:    monoFamily,
      fontSize:      13,
      lineHeight:    18,
      fontWeight:    '500',
      letterSpacing: 0.5,
    },
  } satisfies Record<string, VariantStyle>,
} as const;

export type TextVariant = keyof typeof typography.variants;
