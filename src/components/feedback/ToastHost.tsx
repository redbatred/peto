/**
 * Renders the in-app toast queue as soft, friendly cards that spring in from the
 * top, auto-dismiss, can be swiped up, and route on tap. Mounted once at the app
 * root, above the router. Fed by `useToastStore` / `showToast`.
 *
 * Design: rounded, airy card; the accent icon springs in with a little bounce;
 * a whisper-faint paw watermark adds Peto charm. No colour on the left.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { PawPrintIcon } from 'phosphor-react-native';
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { useToastStore, type Toast, type ToastAccent } from './toastStore';

type Th = ReturnType<typeof useTheme>;
const accentColor = (theme: Th, accent: ToastAccent = 'primary'): string =>
  ({
    primary: theme.colors.primary,
    success: theme.colors.success,
    warning: theme.colors.warning,
    danger: theme.colors.danger,
  })[accent];

const ToastCard: React.FC<{ toast: Toast; onDismiss: (id: string) => void }> = ({ toast, onDismiss }) => {
  const theme = useTheme();
  const translateY = useSharedValue(0);
  const iconScale = useSharedValue(0);
  const duration = toast.durationMs ?? 4200;

  useEffect(() => {
    // The satisfying beat: the icon pops in a touch after the card lands.
    iconScale.value = withDelay(90, withSpring(1, { damping: 8, stiffness: 190, mass: 0.5 }));
    const timer = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  // Swipe up to dismiss; a small downward drag rubber-bands back.
  const pan = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .onUpdate((e) => {
      translateY.value = Math.min(e.translationY, 8);
    })
    .onEnd((e) => {
      if (e.translationY < -36) runOnJS(onDismiss)(toast.id);
      else translateY.value = withSpring(0, { damping: 18 });
    });

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));
  const accent = accentColor(theme, toast.accent);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        entering={FadeInUp.springify().damping(15).mass(0.7)}
        exiting={FadeOutUp.duration(220)}
        layout={LinearTransition.springify().damping(18)}
        style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }, cardStyle]}
      >
        {/* Whisper-faint Peto paw, tucked into the corner. */}
        <View style={styles.pawWrap} pointerEvents="none">
          <PawPrintIcon size={72} color={accent} weight="fill" />
        </View>

        <Pressable
          style={styles.row}
          onPress={() => {
            toast.onPress?.();
            onDismiss(toast.id);
          }}
        >
          <Animated.View style={iconStyle}>
            <Feather name={(toast.icon ?? 'bell') as keyof typeof Feather.glyphMap} size={23} color={accent} />
          </Animated.View>

          <View style={styles.texts}>
            <AppText variant="bodySm" numberOfLines={1} style={styles.title}>
              {toast.title}
            </AppText>
            {toast.message ? (
              <AppText variant="caption" color="secondary" numberOfLines={2} style={styles.message}>
                {toast.message}
              </AppText>
            ) : null}
          </View>

          {toast.onPress ? (
            <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
          ) : null}
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
};

export const ToastHost: React.FC = () => {
  const insets = useSafeAreaInsets();
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 10 }]}>
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={dismiss} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
    zIndex: 9999,
    elevation: 24,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    // Soft, friendly float
    shadowColor: '#0D1B2A',
    shadowOpacity: 0.13,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 9 },
  },
  pawWrap: {
    position: 'absolute',
    right: -8,
    bottom: -14,
    opacity: 0.07,
    transform: [{ rotate: '-14deg' }],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 17,
  },
  texts: { flex: 1 },
  title: { fontWeight: '700' },
  message: { marginTop: 2 },
});
