import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  addDays,
  addMonths,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

interface DatePickerFieldProps {
  label?: string;
  value?: Date;
  onChange: (date: Date) => void;
  placeholder?: string;
  error?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  /** Disable specific calendar days (e.g. clinic closed days). */
  isDateDisabled?: (date: Date) => boolean;
  style?: ViewStyle;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * Self-contained calendar date picker.
 *
 * Built from plain React Native primitives (no `@react-native-community/
 * datetimepicker`) so it opens and behaves identically on web, iOS, and Android
 * - the native module has no web build and renders unreliably in Expo Go.
 */
export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  error,
  minimumDate,
  maximumDate,
  isDateDisabled,
  style,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder ?? t('booking.selectDate');
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(value ?? new Date()));

  const min = minimumDate ? startOfDay(minimumDate) : undefined;
  const max = maximumDate ? startOfDay(maximumDate) : undefined;

  // 6-week grid covering the visible month.
  const days = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 0 });
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [viewMonth]);

  const isDisabled = (d: Date) => {
    const day = startOfDay(d);
    if (min && day < min) return true;
    if (max && day > max) return true;
    if (isDateDisabled?.(day)) return true;
    return false;
  };

  const openPicker = () => {
    setViewMonth(startOfMonth(value ?? new Date()));
    setOpen(true);
  };

  const selectDay = (d: Date) => {
    if (isDisabled(d)) return;
    onChange(startOfDay(d));
    setOpen(false);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? (
        <AppText variant="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ?? t('booking.selectDate')}
        onPress={openPicker}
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
        <Feather name="calendar" size={18} color={theme.colors.textSecondary} style={styles.icon} />
        <AppText variant="body" style={styles.valueText} color={value ? 'primary' : 'secondary'}>
          {value ? format(value, 'MMM d, yyyy') : resolvedPlaceholder}
        </AppText>
        <Feather name="chevron-down" size={16} color={theme.colors.textSecondary} />
      </Pressable>

      {error ? (
        <AppText variant="caption" style={{ color: theme.colors.danger, marginTop: 4 }}>
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[styles.overlay, { backgroundColor: theme.colors.overlay }]} onPress={() => setOpen(false)}>
          <Pressable style={[styles.card, { backgroundColor: theme.colors.card, ...theme.shadows.lg }]}>
            {/* Month header */}
            <View style={styles.header}>
              <Pressable
                onPress={() => setViewMonth((m) => subMonths(m, 1))}
                hitSlop={10}
                style={[styles.navBtn, { backgroundColor: theme.colors.surface }]}
                accessibilityRole="button"
                accessibilityLabel={t('misc.previousMonth')}
              >
                <Feather name="chevron-left" size={20} color={theme.colors.textPrimary} />
              </Pressable>
              <AppText variant="h4">{format(viewMonth, 'MMMM yyyy')}</AppText>
              <Pressable
                onPress={() => setViewMonth((m) => addMonths(m, 1))}
                hitSlop={10}
                style={[styles.navBtn, { backgroundColor: theme.colors.surface }]}
                accessibilityRole="button"
                accessibilityLabel={t('misc.nextMonth')}
              >
                <Feather name="chevron-right" size={20} color={theme.colors.textPrimary} />
              </Pressable>
            </View>

            {/* Weekday labels */}
            <View style={styles.weekRow}>
              {WEEKDAYS.map((w, i) => (
                <View key={i} style={styles.cell}>
                  <AppText variant="caption" color="tertiary">{w}</AppText>
                </View>
              ))}
            </View>

            {/* Day grid */}
            <View style={styles.grid}>
              {days.map((d) => {
                const inMonth = isSameMonth(d, viewMonth);
                const selected = value ? isSameDay(d, value) : false;
                const today = isSameDay(d, new Date());
                const disabled = isDisabled(d);
                return (
                  <Pressable
                    key={d.toISOString()}
                    onPress={() => selectDay(d)}
                    disabled={disabled}
                    style={styles.cell}
                    accessibilityRole="button"
                    accessibilityLabel={format(d, 'MMMM d, yyyy')}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        selected && { backgroundColor: theme.colors.primary },
                        !selected && today && { borderWidth: 1, borderColor: theme.colors.primary },
                      ]}
                    >
                      <AppText
                        variant="bodySm"
                        style={{
                          color: selected
                            ? theme.colors.textOnPrimary
                            : disabled
                              ? theme.colors.disabledText
                              : inMonth
                                ? theme.colors.textPrimary
                                : theme.colors.textTertiary,
                          fontWeight: selected || today ? '700' : '400',
                        }}
                      >
                        {format(d, 'd')}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Footer */}
            <View style={[styles.footer, { borderTopColor: theme.colors.divider }]}>
              <Pressable onPress={() => setOpen(false)} hitSlop={8} accessibilityRole="button">
                <AppText variant="body" color="secondary">{t('common.cancel')}</AppText>
              </Pressable>
              <Pressable
                onPress={() => selectDay(startOfDay(new Date()))}
                disabled={isDisabled(new Date())}
                hitSlop={8}
                accessibilityRole="button"
              >
                <AppText variant="body" style={{ color: isDisabled(new Date()) ? theme.colors.disabledText : theme.colors.primary, fontWeight: '600' }}>
                  {t('common.today')}
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { marginBottom: 2 },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 14,
  },
  icon: { marginRight: 10 },
  valueText: { flex: 1 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
