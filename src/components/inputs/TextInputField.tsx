import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

interface TextInputFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ComponentProps<typeof Feather>['name'];
  rightIcon?: React.ComponentProps<typeof Feather>['name'];
  onRightIconPress?: () => void;
  style?: ViewStyle;
}

export const TextInputField: React.FC<TextInputFieldProps> = ({
  label,
  hint,
  error,
  leftIcon,
  rightIcon,
  onRightIconPress,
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

      <View style={[styles.inputRow, containerStyle]}>
        {leftIcon ? (
          <Feather
            name={leftIcon}
            size={theme.iconSizes.sm}
            color={theme.colors.textSecondary}
            style={styles.leftIcon}
          />
        ) : null}

        <TextInput
          style={[styles.input, { color: theme.colors.textPrimary }]}
          placeholderTextColor={theme.colors.textTertiary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...inputProps}
        />

        {rightIcon ? (
          <Pressable
            onPress={onRightIconPress}
            accessibilityRole="button"
            style={styles.rightIcon}
          >
            <Feather name={rightIcon} size={theme.iconSizes.sm} color={theme.colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    paddingVertical: 0,
  },
  leftIcon: {
    marginRight: 10,
  },
  rightIcon: {
    marginLeft: 10,
    padding: 2,
  },
});
