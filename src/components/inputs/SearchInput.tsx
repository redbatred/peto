import React from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';

interface SearchInputProps extends Omit<TextInputProps, 'style'> {
  style?: ViewStyle;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  style,
  ...inputProps
}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.pill,
          borderColor: theme.colors.border,
        },
        style,
      ]}
    >
      <Feather
        name="search"
        size={18}
        color={theme.colors.textSecondary}
        style={styles.icon}
      />
      <TextInput
        style={[styles.input, { color: theme.colors.textPrimary }]}
        placeholderTextColor={theme.colors.textSecondary}
        returnKeyType="search"
        clearButtonMode="while-editing"
        {...inputProps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    paddingVertical: 0,
  },
});
