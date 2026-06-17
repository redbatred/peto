import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { CLINIC_SORTS, type ClinicSort } from '../clinicFilter';

const SORT_LABEL_KEYS: Record<ClinicSort, string> = {
  rating: 'clinics.sortRating',
  reviews: 'clinics.sortReviews',
  name: 'clinics.sortName',
  distance: 'clinics.sortDistance',
};

interface ClinicFiltersSheetProps {
  sort: ClinicSort;
  nearMe: boolean;
  savedOnly: boolean;
  /** Pick a sort (this also turns "Near me" off, since that forces distance). */
  onSelectSort: (s: ClinicSort) => void;
  onToggleNearMe: () => void;
  onToggleSaved: () => void;
  onReset: () => void;
  onClose: () => void;
}

/** Secondary filters for the Vets screen (sort + near-me + saved), in a sheet. */
export const ClinicFiltersSheet: React.FC<ClinicFiltersSheetProps> = ({
  sort,
  nearMe,
  savedOnly,
  onSelectSort,
  onToggleNearMe,
  onToggleSaved,
  onReset,
  onClose,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const Chip: React.FC<{
    label: string;
    active: boolean;
    onPress: () => void;
    icon?: React.ComponentProps<typeof Feather>['name'];
  }> = ({ label, active, onPress, icon }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border },
      ]}
    >
      {icon ? (
        <Feather name={icon} size={13} color={active ? theme.colors.textOnPrimary : theme.colors.primary} />
      ) : null}
      <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.titleRow}>
        <AppText variant="h3">{t('clinics.filters')}</AppText>
        <Pressable onPress={onReset} hitSlop={8} accessibilityRole="button">
          <AppText variant="bodySm" color="brand" style={{ fontWeight: '700' }}>{t('common.reset')}</AppText>
        </Pressable>
      </View>

      <AppText variant="label" color="secondary" style={styles.sectionLabel}>{t('clinics.sortBy')}</AppText>
      <View style={styles.chipWrap}>
        {CLINIC_SORTS.map((o) => (
          <Chip
            key={o.value}
            label={t(SORT_LABEL_KEYS[o.value])}
            active={!nearMe && sort === o.value}
            onPress={() => onSelectSort(o.value)}
          />
        ))}
      </View>

      <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

      <View style={styles.chipWrap}>
        <Chip label={t('clinics.nearMe', 'Near me')} icon="navigation" active={nearMe} onPress={onToggleNearMe} />
        <Chip label={t('clinics.saved')} icon="heart" active={savedOnly} onPress={onToggleSaved} />
      </View>

      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        style={[styles.doneBtn, { backgroundColor: theme.colors.primary }]}
      >
        <AppText variant="body" style={{ color: theme.colors.textOnPrimary, fontWeight: '700' }}>{t('common.done')}</AppText>
      </Pressable>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  sectionLabel: { marginBottom: 8, paddingHorizontal: 4 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 16 },
  doneBtn: { height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
