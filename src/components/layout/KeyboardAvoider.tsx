import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

interface KeyboardAvoiderProps {
  children: React.ReactNode;
  /** Extra offset above the keyboard, e.g. for a fixed header. */
  offset?: number;
  style?: ViewStyle;
}

/**
 * One reusable keyboard-avoidance wrapper for the whole app. Put it around any
 * content that contains text inputs so the focused field is pushed above the
 * keyboard. Uses react-native-keyboard-controller's KeyboardAvoidingView, which
 * (unlike the React Native built-in) works reliably on Android edge-to-edge and
 * the new architecture.
 */
export const KeyboardAvoider: React.FC<KeyboardAvoiderProps> = ({
  children,
  offset = 0,
  style,
}) => (
  <KeyboardAvoidingView
    style={[styles.flex, style]}
    behavior="padding"
    keyboardVerticalOffset={offset}
  >
    {children}
  </KeyboardAvoidingView>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
