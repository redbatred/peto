import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

export interface SelectOption<T extends string = string> {
  label: string;
  value: T;
  /** Render the option greyed-out and unselectable (e.g. a booked time slot). */
  disabled?: boolean;
}

interface SelectFieldProps<T extends string> {
  label?: string;
  placeholder?: string;
  options: SelectOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  error?: string;
  style?: ViewStyle;
}

export function SelectField<T extends string>({
  label,
  placeholder = 'Select…',
  options,
  value,
  onChange,
  error,
  style,
}: SelectFieldProps<T>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <AppText variant="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <Pressable
        accessibilityRole="combobox"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radii.lg,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            borderWidth: 1,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <AppText
          variant="body"
          style={styles.triggerText}
          color={selected ? 'primary' : 'secondary'}
        >
          {selected ? selected.label : placeholder}
        </AppText>
        <Feather name="chevron-down" size={18} color={theme.colors.textSecondary} />
      </Pressable>

      {error ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginTop: 4 }}
        >
          {error}
        </AppText>
      ) : null}

      <Modal
        visible={open}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="none"
        onRequestClose={() => setOpen(false)}
      >
        {/* Overlay shows instantly; only the sheet slides up from the bottom. */}
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Animated.View
            entering={SlideInDown.duration(240)}
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.card,
                borderTopLeftRadius: theme.radii.xxl,
                borderTopRightRadius: theme.radii.xxl,
                paddingBottom: insets.bottom + 16,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
            {label ? (
              <AppText variant="h3" style={styles.sheetTitle}>
                {label}
              </AppText>
            ) : null}
            <ScrollView bounces={false}>
              {options.map((option) => {
                const isSelected = option.value === value;
                const isDisabled = !!option.disabled;
                return (
                  <Pressable
                    key={option.value}
                    disabled={isDisabled}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.primarySoft
                          : pressed && !isDisabled
                          ? theme.colors.surface
                          : 'transparent',
                        borderRadius: theme.radii.md,
                        opacity: isDisabled ? 0.45 : 1,
                      },
                    ]}
                  >
                    <AppText
                      variant="body"
                      color={isSelected ? 'brand' : isDisabled ? 'tertiary' : 'primary'}
                      style={isDisabled ? { textDecorationLine: 'line-through' } : undefined}
                    >
                      {option.label}
                    </AppText>
                    {isSelected ? (
                      <Feather name="check" size={18} color={theme.colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    marginBottom: 2,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 14,
  },
  triggerText: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
    maxHeight: '70%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    marginBottom: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 2,
  },
});
