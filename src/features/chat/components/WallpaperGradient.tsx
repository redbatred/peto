import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

interface WallpaperGradientProps {
  width: number;
  height: number;
  colors: [string, string];
  /** Unique id so multiple gradients (e.g. swatches) don't collide. */
  gradId: string;
}

/** A full-area diagonal two-stop gradient via react-native-svg (no native dep). */
export const WallpaperGradient: React.FC<WallpaperGradientProps> = ({ width, height, colors, gradId }) => (
  <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
    <Defs>
      <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={colors[0]} />
        <Stop offset="1" stopColor={colors[1]} />
      </LinearGradient>
    </Defs>
    <Rect x="0" y="0" width={width} height={height} fill={`url(#${gradId})`} />
  </Svg>
);
