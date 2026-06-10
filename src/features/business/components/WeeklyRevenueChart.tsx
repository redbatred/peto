import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, LayoutChangeEvent } from 'react-native';
import Svg, { Path, Circle, Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';

const TEAL_ALPHA = 'rgba(22,179,166,0.13)';
const DAY_LABEL_KEYS = [
  'business.dayMon',
  'business.dayTue',
  'business.dayWed',
  'business.dayThu',
  'business.dayFri',
  'business.daySat',
  'business.daySun',
];
const CHART_HEIGHT = 90;
const AXIS_LABEL_HEIGHT = 18;
const Y_LABEL_WIDTH = 32;
const CHART_PADDING_TOP = 8;
const CHART_PADDING_BOTTOM = 4;

interface WeeklyRevenueChartProps {
  data: number[]; // length 7
}

export const WeeklyRevenueChart: React.FC<WeeklyRevenueChartProps> = ({ data }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const dayLabels = DAY_LABEL_KEYS.map((k) => t(k));
  const [width, setWidth] = React.useState(280);

  const onLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const plotWidth = width - Y_LABEL_WIDTH;
  const plotHeight = CHART_HEIGHT - CHART_PADDING_TOP - CHART_PADDING_BOTTOM;
  const maxVal = Math.max(...data, 1);
  const step = plotWidth / (data.length - 1);

  const toX = (i: number) => Y_LABEL_WIDTH + i * step;
  const toY = (v: number) =>
    CHART_PADDING_TOP + plotHeight - (v / maxVal) * plotHeight;

  // Build smooth-ish polyline points
  const points = data.map((v, i) => ({ x: toX(i), y: toY(v) }));

  // SVG path for line
  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  // SVG path for filled area
  const areaPath =
    linePath +
    ` L ${points[points.length - 1].x.toFixed(1)} ${(CHART_HEIGHT - AXIS_LABEL_HEIGHT).toFixed(1)}` +
    ` L ${points[0].x.toFixed(1)} ${(CHART_HEIGHT - AXIS_LABEL_HEIGHT).toFixed(1)} Z`;

  // Y axis labels: 0, mid, max
  const yLabels = [
    { value: maxVal,       y: CHART_PADDING_TOP },
    { value: maxVal / 2,   y: CHART_PADDING_TOP + plotHeight / 2 },
    { value: 0,            y: CHART_PADDING_TOP + plotHeight },
  ];

  const fmtK = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}K` : `$${v.toFixed(0)}`);

  return (
    <View onLayout={onLayout}>
      <Svg
        width={width}
        height={CHART_HEIGHT + AXIS_LABEL_HEIGHT}
      >
        {/* Y axis labels */}
        {yLabels.map((l, i) => (
          <SvgText
            key={i}
            x={0}
            y={l.y + 4}
            fontSize={9}
            fill={theme.colors.textTertiary}
            fontFamily="System"
          >
            {fmtK(l.value)}
          </SvgText>
        ))}

        {/* Horizontal grid lines */}
        {yLabels.map((l, i) => (
          <Line
            key={i}
            x1={Y_LABEL_WIDTH}
            y1={l.y}
            x2={width}
            y2={l.y}
            stroke={theme.colors.divider}
            strokeWidth={0.5}
            strokeDasharray="3 3"
          />
        ))}

        {/* Area fill */}
        <Path d={areaPath} fill={TEAL_ALPHA} />

        {/* Line */}
        <Path
          d={linePath}
          fill="none"
          stroke={theme.colors.primary}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Dots */}
        {points.map((p, i) => (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={4}
            fill={theme.colors.primary}
          />
        ))}

        {/* X axis labels */}
        {dayLabels.map((label, i) => (
          <SvgText
            key={i}
            x={toX(i)}
            y={CHART_HEIGHT + AXIS_LABEL_HEIGHT - 2}
            fontSize={9}
            fill={theme.colors.textTertiary}
            textAnchor="middle"
            fontFamily="System"
          >
            {label}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
};
