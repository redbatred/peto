import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { AnimatedSearchBar } from '@/components/inputs/AnimatedSearchBar';
import { ClinicCard } from '@/components/cards/ClinicCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { useTheme } from '@/theme';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, CLINIC_SORTS, type ClinicSort } from './clinicFilter';

/**
 * "Vets" tab: browse every clinic / store, search with a cute animated bar, and
 * sort. Reuses the shared clinic filter util + ClinicCard so behaviour matches
 * the booking flow. Tapping a clinic opens its profile.
 */
export const VetsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { clinics, isLoading } = useClinics();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClinicSort>('rating');

  const results = useMemo(
    () => filterAndSortClinics(clinics, { query, sort }),
    [clinics, query, sort],
  );

  const openClinic = (id: string) =>
    router.push({ pathname: '/clinic/[id]', params: { id } } as unknown as Href);

  return (
    <ScreenContainer padded={false}>
      <View style={styles.header}>
        <AppText variant="h1">Vets &amp; Stores</AppText>
        <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
          Find a clinic, groomer or store near you.
        </AppText>
        <AnimatedSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name or city…"
          style={styles.search}
        />
        <View style={styles.chips}>
          {CLINIC_SORTS.map((opt) => {
            const active = opt.value === sort;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setSort(opt.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border },
                ]}
              >
                <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <View style={styles.cardWrap}>
              <ClinicCard clinic={item} onPress={() => openClinic(item.id)} onViewProfile={() => openClinic(item.id)} />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Feather name="search" size={28} color={theme.colors.primary} />}
              title={clinics.length === 0 ? 'No clinics yet' : 'No matches'}
              description={clinics.length === 0 ? 'Check back soon.' : 'Try a different name or city.'}
            />
          }
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  search: { marginTop: 6 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 12 },
  cardWrap: {},
});
