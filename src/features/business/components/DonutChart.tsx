import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, ViewStyle } from 'react-native';
import Svg, { G, Circle } from 'react-native-svg';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  totalLabel: string; // e.g. "$42,680"
  style?: ViewStyle;
}

const SIZE = 110;
const STROKE = 18;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;
// Usable width of the hole in the middle of the ring; the center label is
// clamped to this so it can never paint on top of the donut.
const INNER = SIZE - STROKE * 2 - 4;

export const DonutChart: React.FC<DonutChartProps> = ({ slices, totalLabel, style }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const total = slices.reduce((s, c) => s + c.value, 0) || 1;

  let offset = 0;
  const segments = slices.map((slice) => {
    const pct = slice.value / total;
    const dash = pct * CIRCUMFERENCE;
    const gap  = CIRCUMFERENCE - dash;
    const seg  = { ...slice, dash, gap, offset };
    // SVG strokes start at 3 o'clock; rotate -90deg so top = start
    offset += pct * CIRCUMFERENCE;
    return seg;
  });

  const GAP_DEG = 2; // small gap between segments
  const GAP_LEN = (GAP_DEG / 360) * CIRCUMFERENCE;

  return (
    <View style={[{ alignItems: 'center' }, style]}>
      <View style={{ width: SIZE, height: SIZE }}>
        <Svg width={SIZE} height={SIZE}>
          {/* Track (background ring) */}
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke={theme.colors.border}
            strokeWidth={STROKE}
          />
          <G transform={`rotate(-90, ${CENTER}, ${CENTER})`}>
            {segments.map((seg, i) => {
              const effectiveDash = Math.max(seg.dash - GAP_LEN, 0);
              return (
                <Circle
                  key={i}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${effectiveDash} ${CIRCUMFERENCE - effectiveDash}`}
                  strokeDashoffset={-seg.offset}
                  strokeLinecap="butt"
                />
              );
            })}
          </G>
        </Svg>

        {/* Center label. Clamped to the inner hole and auto-scaled so long
            localized text never spills onto the ring. */}
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 4,
          }}
        >
          <AppText
            variant="label"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontSize: 11, textAlign: 'center', maxWidth: INNER }}
          >
            {totalLabel}
          </AppText>
          <AppText
            variant="caption"
            color="secondary"
            numberOfLines={2}
            adjustsFontSizeToFit
            style={{ textAlign: 'center', fontSize: 9, maxWidth: INNER }}
          >
            {t('business.totalRevenue')}
          </AppText>
        </View>
      </View>
    </View>
  );
};
