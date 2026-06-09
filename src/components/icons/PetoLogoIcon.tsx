import React from 'react';
import Svg, { Path, Circle, Ellipse, Line } from 'react-native-svg';
import { ICON_DEFAULTS, type PetoIconProps } from './types';

/**
 * Peto brand logo mark (48 × 48).
 *
 * Composition:
 *  • Teal protective arc wrapping around from bottom-left to top-right
 *  • Dog face (head, floppy ears, eyes, nose) centered in the lower area
 *  • Small cat silhouette (head + pointed ears) peeking top-left
 *  • Coral medical plus badge top-right
 *
 * Designed to work at sizes from 32 px to 96 px.
 */
export const PetoLogoIcon: React.FC<PetoIconProps> = ({
  size = 48,
  color,
  accentColor = ICON_DEFAULTS.teal,
  alertColor  = ICON_DEFAULTS.coral,
  strokeWidth = 1.8,
  variant = 'light',
}) => {
  const c  = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  const sw = strokeWidth;
  const S  = { strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const };

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* ── Teal protective arc ─────────────────────────────────── */}
      <Path
        d="M9 42C6 36 4 29 5 22C7 11 14 4 24 4C34 4 43 12 43 23C43 32 38 40 30 45"
        stroke={accentColor}
        strokeWidth={3}
        {...S}
      />

      {/* ── Cat silhouette (top-left, smaller) ──────────────────── */}
      {/* Cat head */}
      <Circle cx="12" cy="24" r="5" stroke={c} strokeWidth={sw} fill="none" />
      {/* Cat left ear */}
      <Path d="M8 21L7 16L12 20" stroke={c} strokeWidth={sw} {...S} />
      {/* Cat right ear */}
      <Path d="M16 21L17 16L12 20" stroke={c} strokeWidth={sw} {...S} />
      {/* Cat eyes */}
      <Circle cx="10.5" cy="23" r="0.8" fill={c} />
      <Circle cx="13.5" cy="23" r="0.8" fill={c} />

      {/* ── Dog face (main, centered lower) ─────────────────────── */}
      {/* Dog head */}
      <Path
        d="M15 34C15 28.5 18.7 24 24 24C29.3 24 33 28.5 33 34V37C33 41 29 44 24 44C19 44 15 41 15 37V34Z"
        stroke={c}
        strokeWidth={sw}
        {...S}
      />
      {/* Left floppy ear */}
      <Path d="M15 33C13 29 14 25 17 24" stroke={c} strokeWidth={sw} {...S} />
      {/* Right floppy ear */}
      <Path d="M33 33C35 29 34 25 31 24" stroke={c} strokeWidth={sw} {...S} />
      {/* Dog eyes */}
      <Circle cx="20.5" cy="32" r="1.2" fill={c} />
      <Circle cx="27.5" cy="32" r="1.2" fill={c} />
      {/* Dog nose */}
      <Ellipse cx="24" cy="37" rx="2.5" ry="1.8" fill={c} />
      {/* Dog mouth */}
      <Path d="M21.5 39.5Q24 41 26.5 39.5" stroke={c} strokeWidth={sw} {...S} />

      {/* ── Coral medical plus (top-right) ──────────────────────── */}
      <Line x1="38" y1="8"  x2="38" y2="15" stroke={alertColor} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1="34.5" y1="11.5" x2="41.5" y2="11.5" stroke={alertColor} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
};

// Re-export default constants so consumers can reference them
export { ICON_DEFAULTS };
