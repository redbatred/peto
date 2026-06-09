import React from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';

interface CardProps extends Omit<PressableProps, 'style' | 'children'> {
  children: React.ReactNode;
  onPress?: () => void;
  padded?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Generic surface card. Used as the base for PetCard / AppointmentCard /
 * ReminderCard etc. so card chrome is defined exactly once.
 */
export const Card: React.FC<CardProps> = ({
  children,
  onPress,
  padded = true,
  elevated = false,
  style,
  ...rest
}) => {
  const theme = useTheme();

  // Light mode: always show a soft shadow so cards lift off the background.
  // Dark mode: only elevated cards get a shadow; others rely on surface colour layering.
  const lightCardShadow: ViewStyle = {
    shadowColor: 'rgba(13, 27, 42, 1)',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  };
  const lightElevatedShadow: ViewStyle = {
    shadowColor: 'rgba(13, 27, 42, 1)',
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  };

  const cardStyle: ViewStyle = {
    backgroundColor: elevated ? theme.colors.cardElevated : theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: theme.mode === 'dark' ? theme.borderWidths.thin : 0,
    borderColor: theme.colors.border,
    padding: padded ? theme.spacing.md : 0,
    ...(theme.mode === 'light'
      ? elevated ? lightElevatedShadow : lightCardShadow
      : elevated ? theme.shadows.md : null),
  };

  if (!onPress) {
    return <View style={[cardStyle, style]}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        cardStyle,
        pressed ? styles.pressed : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.995 }],
  },
});
