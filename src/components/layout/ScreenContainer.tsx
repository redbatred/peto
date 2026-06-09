import React from 'react';
import { View, ViewStyle } from 'react-native';
import { SafeAreaView, Edge, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/theme';
import { KeyboardAvoider } from './KeyboardAvoider';

interface ScreenContainerProps {
  children: React.ReactNode;
  /**
   * When true the container adds horizontal padding using theme.spacing.lg.
   * Set to false on screens that own their own horizontal layout (e.g. screens
   * with edge-to-edge headers before a padded body).
   */
  padded?: boolean;
  style?: ViewStyle;
  /** Safe-area edges to inset via padding. Top/sides by default. */
  edges?: Edge[];
  /**
   * Reserve space for the system bottom bar (Android nav buttons / iOS home
   * indicator) so content and buttons never sit under it. On by default.
   * Inside a tab navigator the bottom inset is 0 (the tab bar already consumes
   * it), so this is a no-op there and only applies on standalone screens.
   */
  bottomSafe?: boolean;
  /**
   * Wrap the body in the reusable KeyboardAvoider so focused inputs are pushed
   * above the keyboard. Enable on any screen that contains text inputs.
   */
  keyboardAvoiding?: boolean;
  /** Extra offset above the keyboard (e.g. a fixed header height). */
  keyboardOffset?: number;
}

/**
 * App-wide screen wrapper. The single place that handles safe areas, background
 * color, and status-bar tint, so every screen stays clear of the notch, status
 * bar, and the bottom system bar. Scrolling is owned by the screen (do NOT add a
 * ScrollView here).
 */
export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  padded = true,
  style,
  edges = ['top', 'left', 'right'],
  bottomSafe = true,
  keyboardAvoiding = false,
  keyboardOffset = 0,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: theme.colors.background,
  };

  const innerStyle: ViewStyle = {
    flex: 1,
    paddingHorizontal: padded ? theme.spacing.lg : 0,
    // Keep content (lists, footers, buttons) above the system bottom bar.
    paddingBottom: bottomSafe ? insets.bottom : 0,
  };

  const body = <View style={[innerStyle, style]}>{children}</View>;

  return (
    <SafeAreaView style={containerStyle} edges={edges}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      {keyboardAvoiding ? (
        <KeyboardAvoider offset={keyboardOffset}>{body}</KeyboardAvoider>
      ) : (
        body
      )}
    </SafeAreaView>
  );
};
