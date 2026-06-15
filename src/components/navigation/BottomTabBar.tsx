import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

export interface TabItem {
  key: string;
  label: string;
  /** Render the icon given the active color, icon size, theme variant, and active state. */
  renderIcon: (props: { color: string; size: number; variant: 'light' | 'dark'; active: boolean }) => React.ReactNode;
  /** Render this tab as a larger, raised center button (e.g. a primary action). */
  raised?: boolean;
}

interface BottomTabBarProps {
  tabs: TabItem[];
  activeKey: string;
  onTabPress: (key: string) => void;
  style?: ViewStyle;
}

const TIMING = { duration: 200 } as const;

/** Standard tab: animated active pill behind the icon + lift/scale. */
const RegularTab: React.FC<{ tab: TabItem; isActive: boolean; onPress: () => void }> = ({
  tab,
  isActive,
  onPress,
}) => {
  const theme = useTheme();
  const color = isActive ? theme.colors.primary : theme.colors.textSecondary;

  const pillStyle = useAnimatedStyle(() => ({
    opacity: withTiming(isActive ? 1 : 0, TIMING),
    transform: [{ scale: withTiming(isActive ? 1 : 0.7, TIMING) }],
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(isActive ? -2 : 0, TIMING) }],
  }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.iconWrap}>
        <Animated.View
          style={[styles.pill, { backgroundColor: theme.colors.primarySoft }, pillStyle]}
        />
        <Animated.View style={iconStyle}>
          {tab.renderIcon({ color, size: 24, variant: theme.mode, active: isActive })}
        </Animated.View>
      </View>
      <AppText
        variant="caption"
        style={{ color, marginTop: 4, fontWeight: isActive ? '700' : '400' }}
      >
        {tab.label}
      </AppText>
    </Pressable>
  );
};

/** Raised tab: a larger circular button lifted above the bar. */
const RaisedTab: React.FC<{ tab: TabItem; isActive: boolean; onPress: () => void }> = ({
  tab,
  isActive,
  onPress,
}) => {
  const theme = useTheme();

  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withTiming(isActive ? 1.08 : 1, TIMING) }],
  }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      style={({ pressed }) => [styles.raisedTab, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Animated.View
        style={[
          styles.raisedBubble,
          {
            backgroundColor: theme.colors.primary,
            borderColor: theme.colors.card,
            shadowColor: theme.colors.primary,
          },
          bubbleStyle,
        ]}
      >
        {tab.renderIcon({
          color: theme.colors.textOnPrimary,
          size: 26,
          variant: theme.mode,
          active: isActive,
        })}
      </Animated.View>
      <AppText
        variant="caption"
        style={{
          color: isActive ? theme.colors.primary : theme.colors.textSecondary,
          marginTop: 4,
          fontWeight: isActive ? '700' : '400',
        }}
      >
        {tab.label}
      </AppText>
    </Pressable>
  );
};

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  tabs,
  activeKey,
  onTabPress,
  style,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderTopColor: theme.colors.border,
          shadowColor: theme.colors.shadow,
          // Sit above the iOS home indicator / Android nav bar.
          paddingBottom: 8 + insets.bottom,
        },
        style,
      ]}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        const onPress = () => onTabPress(tab.key);
        return tab.raised ? (
          <RaisedTab key={tab.key} tab={tab} isActive={isActive} onPress={onPress} />
        ) : (
          <RegularTab key={tab.key} tab={tab} isActive={isActive} onPress={onPress} />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: 8,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrap: {
    width: 56,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    width: 56,
    height: 32,
    borderRadius: 16,
  },
  raisedTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  raisedBubble: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    borderWidth: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
});
