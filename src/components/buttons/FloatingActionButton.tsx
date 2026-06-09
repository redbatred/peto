import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

interface FloatingActionButtonProps {
  icon: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  icon,
  onPress,
  style,
  accessibilityLabel = 'Add',
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        // Lift above the system bottom bar. Inside a tab navigator the inset is
        // 0 (tab bar handles it), so the FAB sits just above the tab bar.
        { bottom: 24 + insets.bottom },
        {
          backgroundColor: pressed
            ? theme.colors.primaryPressed
            : theme.colors.primary,
          borderRadius: theme.radii.pill,
          ...theme.shadows.lg,
        },
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    position:        'absolute',
    bottom:          24,
    right:           24,
    width:           56,
    height:          56,
    alignItems:      'center',
    justifyContent:  'center',
  },
});
