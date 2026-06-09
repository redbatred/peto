import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { PawPrintIcon } from 'phosphor-react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PetChatBubbleProps {
  onPress: () => void;
  unreadCount?: number;
  /** Distance from the bottom of the content area (sits above the tab bar). */
  bottom?: number;
}

/**
 * A cute, pet-themed floating chat bubble. It gently bobs, wiggles its little
 * paw now and then, and pulses a friendly ring when there are unread messages.
 */
export const PetChatBubble: React.FC<PetChatBubbleProps> = ({
  onPress,
  unreadCount = 0,
  bottom = 20,
}) => {
  const theme = useTheme();
  const bob = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const pulse = useSharedValue(0);
  const press = useSharedValue(1);

  // Idle personality: a slow bob + an occasional happy wiggle.
  useEffect(() => {
    bob.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    wiggle.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 2200 }),
        withTiming(1, { duration: 110 }),
        withTiming(-1, { duration: 110 }),
        withTiming(1, { duration: 110 }),
        withTiming(0, { duration: 110 }),
      ),
      -1,
      false,
    );
  }, [bob, wiggle]);

  // Pulse ring only when there is something to read.
  useEffect(() => {
    if (unreadCount > 0) {
      pulse.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.out(Easing.ease) }),
        -1,
        false,
      );
    } else {
      pulse.value = withTiming(0, { duration: 200 });
    }
  }, [unreadCount, pulse]);

  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -bob.value * 5 },
      { rotate: `${wiggle.value * 9}deg` },
      { scale: press.value },
    ],
  }));
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.7 }],
    opacity: (1 - pulse.value) * 0.4,
  }));

  return (
    <AnimatedPressable
      entering={ZoomIn.springify().damping(11).delay(500)}
      onPress={onPress}
      onPressIn={() => {
        press.value = withSpring(0.86, { damping: 12 });
      }}
      onPressOut={() => {
        press.value = withSpring(1, { damping: 9 });
      }}
      style={[styles.wrap, { bottom }]}
      accessibilityRole="button"
      accessibilityLabel={unreadCount > 0 ? `Messages, ${unreadCount} unread` : 'Messages'}
    >
      <Animated.View
        style={[styles.pulse, { backgroundColor: theme.colors.primary }, pulseStyle]}
        pointerEvents="none"
      />

      <Animated.View
        style={[
          styles.bubble,
          { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
          bubbleStyle,
        ]}
      >
        <PawPrintIcon size={27} color={theme.colors.textOnPrimary} weight="fill" />
        {/* speech-bubble tail */}
        <View style={[styles.tail, { backgroundColor: theme.colors.primary }]} />
      </Animated.View>

      {unreadCount > 0 ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.accent, borderColor: theme.colors.background },
          ]}
        >
          <AppText style={[styles.badgeText, { color: theme.colors.textOnPrimary }]}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </AppText>
        </View>
      ) : null}
    </AnimatedPressable>
  );
};

const SIZE = 60;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 18,
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
  bubble: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 7,
  },
  tail: {
    position: 'absolute',
    bottom: -2,
    left: 12,
    width: 15,
    height: 15,
    borderRadius: 4,
    transform: [{ rotate: '45deg' }],
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
  },
});
