import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const { requireAuth } = useRequireAuth();
  const { pets, isLoading, isError, refetch } = usePets();

  const handleAddPet = () =>
    requireAuth(() => router.push('/add-pet' as unknown as Href), {
      title: t('pets.signInToAddTitle'),
      message: t('pets.signInToAddMessage'),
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
        title={t('pets.myPets')}
        icon="heart"
        headline={t('pets.guestHeadline')}
        message={t('pets.guestMessage')}
      />
    );
  }

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('pets.myPets')} style={{ paddingHorizontal: theme.spacing.lg }} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (isError) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('pets.myPets')} style={{ paddingHorizontal: theme.spacing.lg }} />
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
          title={t('pets.myPets')}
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
            placeholder={t('pets.searchPlaceholder')}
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
              title={t('pets.noMatchTitle')}
              description={t('pets.noMatchDescription', { query: query.trim() })}
            />
          ) : (
            <EmptyState
              icon={<AddPetIcon size={32} variant={theme.mode} />}
              title={t('pets.emptyTitle')}
              description={t('pets.emptyDescription')}
              actionLabel={t('pets.addAPet')}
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
                  ? t('pets.resultCount', { count: petCount })
                  : t('pets.petCount', { count: petCount })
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
        accessibilityLabel={t('pets.addPet')}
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
