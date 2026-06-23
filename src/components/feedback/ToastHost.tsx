/**
 * Renders the in-app toast queue as cute, animated cards that drop in from the
 * top, auto-dismiss, can be swiped up, and route on tap. Mounted once at the
 * app root, above the router. Fed by `useToastStore` / `showToast`.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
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

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.durationMs ?? 4200);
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

  const aStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const accent = accentColor(theme, toast.accent);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        entering={FadeInUp.springify().damping(16).mass(0.6)}
        exiting={FadeOutUp.duration(200)}
        layout={LinearTransition.springify().damping(18)}
        style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }, aStyle]}
      >
        <View style={[styles.accentBar, { backgroundColor: accent }]} />
        <Pressable
          style={styles.row}
          onPress={() => {
            toast.onPress?.();
            onDismiss(toast.id);
          }}
        >
          <Feather name={(toast.icon ?? 'bell') as keyof typeof Feather.glyphMap} size={22} color={accent} />
          <View style={styles.texts}>
            <AppText variant="bodySm" numberOfLines={1} style={styles.title}>
              {toast.title}
            </AppText>
            {toast.message ? (
              <AppText variant="caption" color="secondary" numberOfLines={2} style={{ marginTop: 1 }}>
                {toast.message}
              </AppText>
            ) : null}
          </View>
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
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 8 }]}>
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
    gap: 8,
    zIndex: 9999,
    elevation: 24,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    // Soft float
    shadowColor: '#0D1B2A',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  accentBar: { width: 4 },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  texts: { flex: 1 },
  title: { fontWeight: '700' },
});
