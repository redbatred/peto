import React from 'react';
import { Platform, View, ViewStyle } from 'react-native';
import { SafeAreaView, Edge, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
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
   * Inside a tab navigator this is skipped automatically (the tab bar already
   * consumes the bottom inset), so it only applies on standalone screens.
   */
  bottomSafe?: boolean;
  /**
   * Wrap the body in the reusable KeyboardAvoider so focused inputs are pushed
   * above the keyboard. ON by default: iOS has no automatic resize like Android,
   * so without it the keyboard covers inputs. Harmless on input-less screens
   * (no keyboard -> no effect). Pass false to opt out (e.g. chat, which owns its
   * own KeyboardAvoidingView).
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
  // iOS only by default: iOS has no automatic keyboard resize, so without this
  // the keyboard covers inputs. Android already adjusts the window (adding an
  // avoider on top would double-shift), so it stays opt-in there.
  keyboardAvoiding = Platform.OS === 'ios',
  keyboardOffset = 0,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Non-null only when rendered inside a bottom-tab navigator, in which case the
  // tab bar already reserves the bottom inset - so we must NOT add it again here
  // (doing so left content floating with a gap above the tab bar on iOS).
  const tabBarHeight = React.useContext(BottomTabBarHeightContext);
  const inTabs = tabBarHeight != null;

  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: theme.colors.background,
  };

  const innerStyle: ViewStyle = {
    flex: 1,
    paddingHorizontal: padded ? theme.spacing.lg : 0,
    // Keep content above the home indicator on standalone screens; inside tabs
    // the tab bar handles it, so don't double-pad.
    paddingBottom: bottomSafe && !inTabs ? insets.bottom : 0,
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
