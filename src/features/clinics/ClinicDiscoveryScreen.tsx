import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { ClinicCard } from '@/components/cards/ClinicCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, type ClinicSort } from './clinicFilter';
import { ClinicFilterBar } from './components/ClinicFilterBar';

/**
 * Standalone "Find clinics" discovery list: browse every clinic, search by name
 * or city, and sort. Taps open the clinic profile. Reuses the same filter util
 * and components as the booking flow.
 */
export const ClinicDiscoveryScreen: React.FC = () => {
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
      <Header title="Find Clinics" onBack={() => goBack(router)} style={styles.header} />

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(c) => c.id}
          ListHeaderComponent={
            <ClinicFilterBar
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.cardWrap}>
              <ClinicCard clinic={item} onPress={() => openClinic(item.id)} onViewProfile={() => openClinic(item.id)} />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Feather name="search" size={28} color={theme.colors.primary} />}
              title={clinics.length === 0 ? 'No clinics yet' : 'No clinics match your search'}
              description={clinics.length === 0 ? 'Check back soon.' : 'Try a different name or city.'}
            />
          }
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20 },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  cardWrap: { marginTop: 12 },
});
