import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { SearchInput } from '@/components/inputs/SearchInput';
import { CLINIC_SORTS, type ClinicSort } from '../clinicFilter';

const SORT_LABEL_KEYS: Record<ClinicSort, string> = {
  rating: 'clinics.sortRating',
  reviews: 'clinics.sortReviews',
  name: 'clinics.sortName',
  distance: 'clinics.sortDistance',
};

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
  placeholder,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.wrap}>
      <SearchInput
        value={query}
        onChangeText={onQueryChange}
        placeholder={placeholder ?? t('clinics.searchPlaceholder')}
      />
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
                {t(SORT_LABEL_KEYS[opt.value])}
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
