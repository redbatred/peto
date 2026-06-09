import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ChatTeardropDotsIcon, PawPrintIcon } from 'phosphor-react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

interface PetChatBubbleProps {
  onPress: () => void;
  unreadCount?: number;
  /** Resting distance from the bottom of the content area. */
  bottom?: number;
}

const SIZE = 60;
const MARGIN = 14;

/**
 * A cute, pet-themed floating chat bubble that you can DRAG anywhere. It bobs,
 * wiggles its paw, pulses on unread, and snaps to the nearest side edge when you
 * let go (Messenger "chat head" style). A tap (no drag) opens Messages.
 */
export const PetChatBubble: React.FC<PetChatBubbleProps> = ({
  onPress,
  unreadCount = 0,
  bottom = 26,
}) => {
  const theme = useTheme();

  // Drag position (top-left of the bubble within the overlay).
  const posX = useSharedValue(0);
  const posY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  // Overlay bounds, kept on the UI thread for clamping inside the gesture.
  const boundsW = useSharedValue(0);
  const boundsH = useSharedValue(0);

  // Personality + interaction.
  const bob = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const pulse = useSharedValue(0);
  const press = useSharedValue(1);
  const appear = useSharedValue(0);

  const [placed, setPlaced] = useState(false);
  const draggedRef = useRef(false);
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  const markDragged = () => {
    draggedRef.current = true;
  };

  useEffect(() => {
    // Gentle, controlled entrance (a soft pop, not a big bouncy jump).
    appear.value = withDelay(350, withTiming(1, { duration: 430, easing: Easing.out(Easing.back(1.15)) }));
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
  }, [appear, bob, wiggle]);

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

  const onLayout = (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    const { width, height } = e.nativeEvent.layout;
    boundsW.value = width;
    boundsH.value = height;
    // Rest at the bottom-right. Recompute on every layout until the user drags
    // it, so an early/stale measurement can't leave it stuck under the tab bar.
    if (!draggedRef.current) {
      posX.value = width - SIZE - MARGIN - 4;
      posY.value = height - SIZE - bottom;
    }
    if (!placed) setPlaced(true);
  };

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .onBegin(() => {
        press.value = withSpring(0.9, { damping: 12 });
      })
      .onStart(() => {
        runOnJS(markDragged)();
        startX.value = posX.value;
        startY.value = posY.value;
      })
      .onUpdate((e) => {
        const maxX = boundsW.value - SIZE - MARGIN;
        const maxY = boundsH.value - SIZE - MARGIN;
        posX.value = Math.min(Math.max(startX.value + e.translationX, MARGIN), maxX);
        posY.value = Math.min(Math.max(startY.value + e.translationY, MARGIN), maxY);
      })
      .onEnd(() => {
        // Snap to whichever side edge is closer.
        const center = posX.value + SIZE / 2;
        const toLeft = center < boundsW.value / 2;
        posX.value = withSpring(toLeft ? MARGIN : boundsW.value - SIZE - MARGIN, {
          damping: 16,
          stiffness: 160,
        });
      })
      .onFinalize(() => {
        press.value = withSpring(1, { damping: 9 });
      });

    const tap = Gesture.Tap()
      .maxDistance(12)
      .onBegin(() => {
        press.value = withSpring(0.86, { damping: 12 });
      })
      .onEnd((_e, success) => {
        if (success) runOnJS(pressRef.current)();
      })
      .onFinalize(() => {
        press.value = withSpring(1, { damping: 9 });
      });

    // Pan has priority; a pure tap (no movement) falls through to the tap.
    return Gesture.Exclusive(pan, tap);
  }, [boundsW, boundsH, posX, posY, startX, startY, press]);

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: posX.value },
      { translateY: posY.value - bob.value * 5 },
      { rotate: `${wiggle.value * 9}deg` },
      { scale: press.value * appear.value },
    ],
    opacity: appear.value,
  }));
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.7 }],
    opacity: (1 - pulse.value) * 0.4,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
      {placed ? (
        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.wrap, wrapStyle]}>
            <Animated.View
              style={[styles.pulse, { backgroundColor: theme.colors.primary }, pulseStyle]}
              pointerEvents="none"
            />
            {/* little ears peeking out from behind, so it reads as a cute creature */}
            <View style={[styles.ear, styles.earLeft, { backgroundColor: theme.colors.primary }]} />
            <View style={[styles.ear, styles.earRight, { backgroundColor: theme.colors.primary }]} />

            <View
              style={[
                styles.bubble,
                { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
              ]}
            >
              <ChatTeardropDotsIcon size={28} color={theme.colors.textOnPrimary} weight="fill" />
              {/* little paw accent so it reads as a PET chat */}
              <View style={[styles.pawAccent, { backgroundColor: theme.colors.background }]}>
                <PawPrintIcon size={12} color={theme.colors.primary} weight="fill" />
              </View>
            </View>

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
          </Animated.View>
        </GestureDetector>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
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
    // squishy "blob" rather than a plain circle (organic, cuter)
    borderTopLeftRadius: 26,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 7,
  },
  ear: {
    position: 'absolute',
    top: -6,
    width: 20,
    height: 20,
    borderRadius: 7,
    transform: [{ rotate: '45deg' }],
    elevation: 5,
  },
  earLeft: { left: 9 },
  earRight: { right: 9 },
  pawAccent: {
    position: 'absolute',
    bottom: -3,
    left: -3,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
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
