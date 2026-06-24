import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { Card } from '@/components/cards/Card';

/** A shimmering placeholder row shown while the product feed loads. */
const SkeletonRow: React.FC = () => {
  const theme = useTheme();
  const pulse = useSharedValue(0.5);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
  }, [pulse]);
  const shimmer = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const block = { backgroundColor: theme.colors.surface } as const;

  return (
    <Card padded={false}>
      <Animated.View style={[styles.row, shimmer]}>
        <View style={[styles.thumb, block]} />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={[styles.line, block, { width: '70%' }]} />
          <View style={[styles.line, block, { width: '45%' }]} />
          <View style={[styles.line, block, { width: '30%' }]} />
        </View>
        <View style={[styles.addBtn, block]} />
      </Animated.View>
    </Card>
  );
};

export const MarketplaceFeedSkeleton: React.FC<{ count?: number }> = ({ count = 7 }) => (
  <View style={{ paddingTop: 8 }}>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
        <SkeletonRow />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 60, height: 60, borderRadius: 14 },
  line: { height: 11, borderRadius: 6 },
  addBtn: { width: 38, height: 38, borderRadius: 19 },
});
