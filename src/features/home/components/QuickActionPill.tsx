import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { FadeInOnMount } from '@/components/layout/FadeInOnMount';
import { AppText } from '@/components/typography/AppText';
import { resolveToneColors, type QuickActionTone } from '@/utils/toneUtils';

interface QuickActionPillProps {
  label: string;
  /** Pre-rendered icon node - caller must set color = resolveToneColors(tone, theme).fg */
  icon: React.ReactNode;
  tone: QuickActionTone;
  /** Mount stagger index (0-based). Each card enters 70ms later than previous. */
  index?: number;
  onPress?: () => void;
}

export const QuickActionPill: React.FC<QuickActionPillProps> = ({
  label,
  icon,
  tone,
  index = 0,
  onPress,
}) => {
  const theme = useTheme();
  const { bg, fg } = resolveToneColors(tone, theme);

  // ── Press feedback: a subtle scale, nothing bouncy ────────────────────────
  const scale = useSharedValue(1);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    'worklet';
    scale.value = withTiming(0.97, { duration: 90 });
  };

  const handlePressOut = () => {
    'worklet';
    scale.value = withSpring(1, { damping: 18, stiffness: 220 });
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    // Outer shell: ONLY the entrance animation - no transform style here
    <FadeInOnMount delay={index * 50} duration={260}>
      {/* Inner shell: ONLY the press-scale transform */}
      <Animated.View style={[cardStyle, styles.wrapper]}>
        <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[
          styles.card,
          {
            backgroundColor: bg,
            borderRadius: theme.radii.xl,
            borderWidth: 1,
            borderColor: fg + '28',
          },
        ]}
      >
        {/* Decorative top-left blob */}
        <View
          style={[
            styles.blob,
            styles.blobTL,
            { backgroundColor: fg + '1A' },
          ]}
        />
        {/* Decorative bottom-right blob */}
        <View
          style={[
            styles.blob,
            styles.blobBR,
            { backgroundColor: fg + '12' },
          ]}
        />

        {/* Shine shimmer strip along the top */}
        <View style={styles.shine} />

        {/* Icon */}
        <View
          style={[
            styles.iconBubble,
            { backgroundColor: theme.colors.card, borderRadius: theme.radii.pill },
          ]}
        >
          {icon}
        </View>

        <AppText
          variant="label"
          align="center"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.label, { color: fg }]}
        >
          {label}
        </AppText>
      </Pressable>
      </Animated.View>
    </FadeInOnMount>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const CARD_W = 148;

const styles = StyleSheet.create({
  wrapper: {
    width: CARD_W,
  },
  card: {
    width: CARD_W,
    paddingTop: 20,
    paddingBottom: 18,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    overflow: 'hidden',
  },
  iconBubble: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  label: {
    lineHeight: 18,
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
  blobTL: {
    width: 56,
    height: 56,
    top: -20,
    left: -20,
  },
  blobBR: {
    width: 40,
    height: 40,
    bottom: -14,
    right: -14,
  },
  shine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 42,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
});
