import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { PlusIcon } from 'phosphor-react-native';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { PetCard } from '@/components/cards/PetCard';
import { FloatingActionButton } from '@/components/buttons/FloatingActionButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SearchInput } from '@/components/inputs/SearchInput';
import { AddPetIcon } from '@/components/icons';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useRequireAuth } from '@/lib/auth/AuthPromptProvider';
import { useAuthStore } from '@/store/authStore';
import { GuestGate } from '@/components/feedback/GuestGate';
import type { Href } from 'expo-router';

// ── Screen ────────────────────────────────────────────────────────────────────

export const PetsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const { pets, isLoading, isError, refetch } = usePets();

  const handleAddPet = () =>
    requireAuth(() => router.push('/add-pet' as unknown as Href), {
      title: 'Sign in to add a pet',
      message: 'Create a free account to add your pets and keep their records in one place.',
    });
  const [refreshing, setRefreshing] = React.useState(false);
  const [query, setQuery] = React.useState('');

  const passportPetIds = React.useMemo(() => new Set<string>(), []);
  const isGuest = useAuthStore((s) => s.isGuest);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const filteredPets = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pets;
    return pets.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.species.toLowerCase().includes(q) ||
        (p.breed ?? '').toLowerCase().includes(q),
    );
  }, [pets, query]);

  if (isGuest) {
    return (
      <GuestGate
        title="My Pets"
        icon="heart"
        headline="Keep your pets in one place"
        message="Sign in to add your pets and track their vaccines, records, and reminders."
      />
    );
  }

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <Header title="My Pets" style={{ paddingHorizontal: theme.spacing.lg }} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (isError) {
    return (
      <ScreenContainer padded={false}>
        <Header title="My Pets" style={{ paddingHorizontal: theme.spacing.lg }} />
        <ErrorState onRetry={refetch} />
      </ScreenContainer>
    );
  }

  const petCount = filteredPets.length;
  const hasQuery = query.trim().length > 0;

  return (
    <ScreenContainer padded={false}>
      <Animated.View entering={FadeInDown.delay(0).duration(450).springify()}>
        <Header
          title="My Pets"
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
      </Animated.View>

      {pets.length > 0 && (
        <View
          style={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: theme.spacing.sm,
          }}
        >
          <SearchInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search pets…"
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
      )}

      {petCount === 0 ? (
        <View style={styles.emptyWrap}>
          {hasQuery ? (
            <EmptyState
              icon={<AddPetIcon size={32} variant={theme.mode} />}
              title="No pets match your search"
              description={`No results for "${query.trim()}"`}
            />
          ) : (
            <EmptyState
              icon={<AddPetIcon size={32} variant={theme.mode} />}
              title="No pets yet"
              description="Add your first pet to get started."
              actionLabel="Add a pet"
              onActionPress={handleAddPet}
            />
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: theme.spacing.lg },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
        >
          <Animated.View entering={FadeInDown.delay(80).duration(450).springify()}>
            <SectionHeader
              title={
                hasQuery
                  ? `${petCount} result${petCount !== 1 ? 's' : ''}`
                  : `${petCount} pet${petCount !== 1 ? 's' : ''}`
              }
            />
          </Animated.View>

          {filteredPets.map((pet, i) => (
            <Animated.View
              key={pet.id}
              entering={FadeInDown.delay(120 + i * 60).duration(450).springify()}
              style={styles.cardWrap}
            >
              <PetCard
                pet={pet}
                hasPassport={passportPetIds.has(pet.id)}
                onPress={() =>
                  router.push({ pathname: '/pet/[id]', params: { id: pet.id } })
                }
              />
            </Animated.View>
          ))}
        </ScrollView>
      )}

      <FloatingActionButton
        accessibilityLabel="Add pet"
        icon={
          <PlusIcon size={26} color={theme.colors.textOnPrimary} weight="bold" />
        }
        onPress={handleAddPet}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: 8,
    paddingBottom: 120,
  },
  cardWrap: {
    marginBottom: 12,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
});
