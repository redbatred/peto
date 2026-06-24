import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

interface Option<T extends string> {
  value: T;
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
}

/** A cute segmented control with a spring-animated highlight that slides between options. */
export function SegmentedSelector<T extends string>({ options, value, onChange }: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const segW = width > 0 ? width / options.length : 0;
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);

  useEffect(() => {
    x.value = withSpring(idx * segW, { damping: 18, stiffness: 200, mass: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, segW]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value + 4 }], width: Math.max(0, segW - 8) }));

  return (
    <View
      style={[styles.track, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 ? <Animated.View style={[styles.pill, { backgroundColor: theme.colors.primary }, pill]} /> : null}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} style={styles.seg} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: active }}>
            <Feather name={o.icon} size={16} color={active ? theme.colors.textOnPrimary : theme.colors.textSecondary} />
            <AppText variant="bodySm" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '700' }} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 50, borderRadius: 15, borderWidth: 1, position: 'relative' },
  pill: { position: 'absolute', top: 4, bottom: 4, borderRadius: 11 },
  seg: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
