import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTheme } from '@/theme';
import { FLAG_SVGS } from './flagAssets';

interface FlagProps {
  /** Language code (en, es, fr, ...). Falls back to English if unknown. */
  code: string;
  /** Flag width in px. Height is derived from the 4:3 ratio. */
  size?: number;
  /** Rounded corners + hairline border for a polished, framed look. */
  rounded?: boolean;
  style?: ViewStyle;
}

/**
 * Crisp vector country flag rendered from a bundled SVG. Replaces emoji flags,
 * which render inconsistently (often as bare country codes on Android). The
 * hairline border keeps light-edged flags (e.g. Poland) legible on any surface.
 */
const FlagComponent: React.FC<FlagProps> = ({ code, size = 28, rounded = true, style }) => {
  const theme = useTheme();
  const xml = FLAG_SVGS[code] ?? FLAG_SVGS.en;
  const width = size;
  const height = Math.round((size * 3) / 4);

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: rounded ? 5 : 0,
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.18)' : 'rgba(13,27,42,0.14)',
          backgroundColor: theme.colors.surface,
        },
        style,
      ]}
    >
      <SvgXml xml={xml} width={width} height={height} />
    </View>
  );
};

export const Flag = React.memo(FlagComponent);
Flag.displayName = 'Flag';
