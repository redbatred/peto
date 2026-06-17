import React from 'react';
import { Pressable, StyleSheet, TextInput, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface AnimatedSearchBarProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  style?: ViewStyle;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmitEditing?: () => void;
}

/**
 * Cute, reusable search bar: springs in on mount, the icon pops and the border
 * glows on focus, and a clear button fades in once you type. Pure presentation.
 */
export const AnimatedSearchBar: React.FC<AnimatedSearchBarProps> = ({
  value,
  onChangeText,
  placeholder,
  autoFocus,
  style,
  onFocus,
  onBlur,
  onSubmitEditing,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const focus = useSharedValue(0);

  const barStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.value, [0, 1], [theme.colors.border, theme.colors.primary]),
    transform: [{ scale: 1 + focus.value * 0.015 }],
    shadowOpacity: 0.04 + focus.value * 0.12,
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + focus.value * 0.15 }],
  }));

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(16)}
      style={[styles.bar, { backgroundColor: theme.colors.surface, shadowColor: '#000' }, barStyle, style]}
    >
      <Animated.View style={iconStyle}>
        <Feather name="search" size={18} color={theme.colors.primary} />
      </Animated.View>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder ?? t('misc.searchPlaceholder')}
        placeholderTextColor={theme.colors.textTertiary}
        autoFocus={autoFocus}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={() => { focus.value = withTiming(1, { duration: 180 }); onFocus?.(); }}
        onBlur={() => { focus.value = withTiming(0, { duration: 180 }); onBlur?.(); }}
        onSubmitEditing={onSubmitEditing}
        style={[styles.input, { color: theme.colors.textPrimary }]}
      />

      {value.length > 0 ? (
        <AnimatedPressable
          entering={FadeIn.duration(140)}
          exiting={FadeOut.duration(120)}
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('misc.clearSearch')}
          style={styles.clear}
        >
          <Feather name="x" size={16} color={theme.colors.textSecondary} />
        </AnimatedPressable>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    gap: 10,
    // soft shadow (animated opacity above); subtle on Android via elevation
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 2,
  },
  input: { flex: 1, fontSize: 15.5, paddingVertical: 0 },
  clear: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
});
