import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

interface TextAreaFieldProps extends Omit<TextInputProps, 'style' | 'multiline'> {
  label?: string;
  error?: string;
  hint?: string;
  minHeight?: number;
  style?: ViewStyle;
}

export const TextAreaField: React.FC<TextAreaFieldProps> = ({
  label,
  error,
  hint,
  minHeight = 100,
  style,
  ...inputProps
}) => {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const containerStyle = error
    ? theme.tokens.input.containerError
    : focused
    ? theme.tokens.input.containerFocused
    : theme.tokens.input.container;

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <AppText variant="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <TextInput
        multiline
        textAlignVertical="top"
        style={[
          styles.input,
          containerStyle as any,
          {
            color: theme.colors.textPrimary,
            minHeight,
          },
        ]}
        placeholderTextColor={theme.colors.textTertiary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...inputProps}
      />

      {error ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginTop: 4 }}
        >
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="secondary" style={{ marginTop: 4 }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    marginBottom: 2,
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    lineHeight: 22,
  },
});
