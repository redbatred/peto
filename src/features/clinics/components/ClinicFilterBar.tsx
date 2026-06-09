import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { SearchInput } from '@/components/inputs/SearchInput';
import { CLINIC_SORTS, type ClinicSort } from '../clinicFilter';

interface ClinicFilterBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  sort: ClinicSort;
  onSortChange: (s: ClinicSort) => void;
  placeholder?: string;
}

/** Reusable clinic search box + sort chips. Used in booking and any discovery list. */
export const ClinicFilterBar: React.FC<ClinicFilterBarProps> = ({
  query,
  onQueryChange,
  sort,
  onSortChange,
  placeholder = 'Search by name or city…',
}) => {
  const theme = useTheme();

  return (
    <View style={styles.wrap}>
      <SearchInput value={query} onChangeText={onQueryChange} placeholder={placeholder} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {CLINIC_SORTS.map((opt) => {
          const active = opt.value === sort;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onSortChange(opt.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <AppText
                variant="bodySm"
                style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}
              >
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
});
