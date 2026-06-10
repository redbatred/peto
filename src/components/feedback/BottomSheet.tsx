import React, { useRef } from 'react';
import { LayoutChangeEvent, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';

const FALLBACK_H = 600;
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 800;
const OPEN = { duration: 240, easing: Easing.out(Easing.cubic) };
const CLOSE = { duration: 190, easing: Easing.in(Easing.cubic) };

interface BottomSheetProps {
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable bottom sheet with a subtle native feel: it slides up exactly its own
 * height (no long, fast travel) with an ease-out, the dim backdrop appears right
 * away, and you can drag it down to dismiss (snaps back if you don't go far).
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({ onClose, children }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const ty = useSharedValue(FALLBACK_H);
  const sheetH = useSharedValue(FALLBACK_H);
  const backdrop = useSharedValue(0);
  const opened = useRef(false);

  // Slide up exactly the measured height the first time we know it.
  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h <= 0) return;
    sheetH.value = h;
    if (!opened.current) {
      opened.current = true;
      ty.value = h;
      ty.value = withTiming(0, OPEN);
      backdrop.value = withTiming(1, { duration: 140 }); // appears promptly, not tied to the slide
    }
  };

  const close = () => {
    backdrop.value = withTiming(0, CLOSE);
    ty.value = withTiming(sheetH.value, CLOSE, (finished) => {
      if (finished) runOnJS(onClose)();
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetY([12, 9999]) // only a downward drag dismisses; taps hit the buttons
    .onUpdate((e) => {
      ty.value = Math.max(0, e.translationY);
      backdrop.value = 1 - Math.min(ty.value / sheetH.value, 1);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        backdrop.value = withTiming(0, CLOSE);
        ty.value = withTiming(sheetH.value, CLOSE, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        ty.value = withTiming(0, OPEN);
        backdrop.value = withTiming(1, { duration: 140 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ty.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={close}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.overlay }]}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        </Animated.View>

        <GestureDetector gesture={pan}>
          <Animated.View
            onLayout={onLayout}
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.card,
                borderTopLeftRadius: theme.radii.xxl,
                borderTopRightRadius: theme.radii.xxl,
                paddingBottom: Math.max(insets.bottom, 12),
              },
              sheetStyle,
            ]}
          >
            <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
            {children}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 14,
  },
});
