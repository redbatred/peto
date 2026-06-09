import React from 'react';
import { Modal, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DISMISS_DISTANCE = 130; // drag past this to dismiss
const DISMISS_VELOCITY = 1000; // or fling faster than this
const DRAG_RANGE = 260; // distance over which the backdrop fully fades

interface Props {
  onClose: () => void;
  /** Tap anywhere to close (use for photos; omit for video so taps hit the controls). */
  tapToClose?: boolean;
  children: React.ReactNode;
}

/**
 * Fullscreen media wrapper with the native iOS-style interactive dismiss: drag
 * the content and it follows your finger, scaling down while the black backdrop
 * fades with distance. Release past a threshold (or with a flick) to dismiss;
 * otherwise it springs back to center. Reusable for photos and videos.
 */
export const DismissibleFullscreen: React.FC<Props> = ({ onClose, tapToClose, children }) => {
  const insets = useSafeAreaInsets();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const pan = Gesture.Pan()
    .activeOffsetY([-14, 14]) // vertical drag dismisses; taps/horizontal pass through
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY;
    })
    .onEnd((e) => {
      const shouldDismiss =
        Math.abs(e.translationY) > DISMISS_DISTANCE || Math.abs(e.velocityY) > DISMISS_VELOCITY;
      if (shouldDismiss) {
        const dir = e.translationY >= 0 ? 1 : -1;
        ty.value = withTiming(dir * 1200, { duration: 220 }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        tx.value = withSpring(0, { damping: 22, stiffness: 240 });
        ty.value = withSpring(0, { damping: 22, stiffness: 240 });
      }
    });

  const tap = Gesture.Tap().maxDistance(12).onEnd(() => {
    runOnJS(onClose)();
  });
  const gesture = tapToClose ? Gesture.Exclusive(pan, tap) : pan;

  const backdropStyle = useAnimatedStyle(() => {
    const dist = Math.min(Math.sqrt(tx.value * tx.value + ty.value * ty.value), DRAG_RANGE);
    return { opacity: 1 - (dist / DRAG_RANGE) * 0.9 };
  });
  const contentStyle = useAnimatedStyle(() => {
    const dist = Math.min(Math.sqrt(tx.value * tx.value + ty.value * ty.value), DRAG_RANGE);
    return {
      transform: [
        { translateX: tx.value },
        { translateY: ty.value },
        { scale: 1 - (dist / DRAG_RANGE) * 0.18 },
      ],
    };
  });

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} pointerEvents="none" />
        <GestureDetector gesture={gesture}>
          <Animated.View style={styles.container}>
            <Animated.View style={[styles.content, contentStyle]}>{children}</Animated.View>
          </Animated.View>
        </GestureDetector>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[styles.close, { top: insets.top + 10 }]}
        >
          <Feather name="x" size={24} color="#fff" />
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { backgroundColor: '#000' },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
