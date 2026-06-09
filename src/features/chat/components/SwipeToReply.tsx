import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

const TRIGGER = 56; // px to drag before a reply fires
const MAX = 80;

interface SwipeToReplyProps {
  onReply: () => void;
  /** Align the bubble (and reply hint) to the sender's side. */
  mine: boolean;
  /** The chat list's native scroll gesture, so vertical scrolling still wins. */
  scrollGesture?: GestureType;
  children: React.ReactNode;
}

/**
 * WhatsApp-style swipe-to-reply: drag a message bubble to the right to quote it.
 * Uses a right-only pan that fails on vertical movement and explicitly defers to
 * the list's native scroll gesture (`blocksExternalGesture`), so the chat still
 * scrolls normally. Fires `onReply` once when the drag passes the threshold,
 * then springs the bubble back.
 */
export const SwipeToReply: React.FC<SwipeToReplyProps> = ({ onReply, mine, scrollGesture, children }) => {
  const theme = useTheme();
  const tx = useSharedValue(0);
  const fired = useSharedValue(false);

  // Only a clearly rightward drag translates the bubble; a mostly-vertical drag
  // fails the gesture (failOffsetY) so scrolling wins cleanly. We still run
  // *simultaneously* with the list's scroll gesture rather than blocking it, so
  // the list never has to wait for this pan to fail, no scroll deadzone.
  let pan = Gesture.Pan().activeOffsetX([18, 9999]).failOffsetY([-22, 22]);
  if (scrollGesture) pan = pan.simultaneousWithExternalGesture(scrollGesture);
  pan = pan
    .onChange((e) => {
      // Belt-and-suspenders: ignore any residual vertical-dominant movement.
      if (Math.abs(e.translationY) > Math.abs(e.translationX)) return;
      tx.value = Math.max(0, Math.min(e.translationX, MAX));
      if (tx.value >= TRIGGER && !fired.value) {
        fired.value = true;
        runOnJS(onReply)();
      }
    })
    .onEnd(() => {
      tx.value = withSpring(0, { damping: 18, stiffness: 220 });
      fired.value = false;
    });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));
  const hintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [0, TRIGGER], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(tx.value, [0, TRIGGER], [0.4, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={[styles.row, mine ? styles.mine : styles.theirs]}>
      <Animated.View style={[styles.hint, hintStyle]} pointerEvents="none">
        <View style={[styles.hintCircle, { backgroundColor: theme.colors.primary }]}>
          <Feather name="corner-up-left" size={16} color="#fff" />
        </View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.flex, rowStyle]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { width: '100%', justifyContent: 'center' },
  mine: {},
  theirs: {},
  flex: { width: '100%' },
  hint: {
    position: 'absolute',
    left: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
