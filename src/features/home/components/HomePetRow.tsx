import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { Pet } from '@/types';
import { FadeInOnMount } from '@/components/layout/FadeInOnMount';
import { PetCard } from '@/components/cards/PetCard';
import { AppText } from '@/components/typography/AppText';
import { AddPetIcon } from '@/components/icons';

const CARD_W = 148; // must match PetCard compact width

interface HomePetRowProps {
  pets: Pet[];
  /** Set of pet IDs that have an issued passport - shows a small badge. */
  passportPetIds: Set<string>;
  onPetPress?: (pet: Pet) => void;
  onAddPress?: () => void;
}

export const HomePetRow: React.FC<HomePetRowProps> = ({
  pets,
  passportPetIds,
  onPetPress,
  onAddPress,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  if (pets.length === 0) {
    return (
      <Pressable
        onPress={onAddPress}
        style={({ pressed }) => [
          styles.emptyCard,
          {
            backgroundColor: theme.colors.primarySoft,
            borderRadius: theme.radii.xl,
            borderColor: theme.colors.primary + '50',
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <AddPetIcon size={28} variant={theme.mode} />
        <AppText variant="label" color="brand" style={styles.emptyLabel}>
          {t('misc.addFirstPet')}
        </AppText>
        <AppText variant="caption" color="secondary" align="center">
          {t('misc.tapToCreatePetProfile')}
        </AppText>
      </Pressable>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      style={styles.scrollView}
    >
      {pets.map((pet, i) => (
        <FadeInOnMount
          key={pet.id}
          delay={i * 60}
          duration={320}
          offsetX={24}
          offsetY={0}
          style={styles.petWrap}
        >
          <PetCard
            pet={pet}
            compact
            hasPassport={passportPetIds.has(pet.id)}
            onPress={() => onPetPress?.(pet)}
          />
        </FadeInOnMount>
      ))}

      {/* Add-pet card */}
      <FadeInOnMount
        delay={pets.length * 60}
        duration={320}
        offsetX={24}
        offsetY={0}
        style={styles.addWrap}
      >
        <Pressable
          onPress={onAddPress}
          style={({ pressed }) => [
            styles.addCard,
            {
              backgroundColor: theme.colors.card,
              borderRadius: theme.radii.xl,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AddPetIcon size={24} accentColor={theme.colors.primary} variant={theme.mode} />
          <AppText variant="bodySm" color="secondary" style={styles.addLabel}>
            {t('misc.addPet')}
          </AppText>
        </Pressable>
      </FadeInOnMount>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    gap: 12,
    paddingRight: 4,
    alignItems: 'stretch',
  },
  scrollView: {
    overflow: 'visible',
  },
  petWrap: {
    position: 'relative',
  },
  addWrap: {
    width: CARD_W,
  },
  addCard: {
    flex: 1,
    width: CARD_W,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    // @ts-ignore - dashed is valid on RN iOS
    borderStyle: 'dashed',
  },
  addLabel: {
    marginTop: 6,
  },
  emptyCard: {
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    // @ts-ignore
    borderStyle: 'dashed',
  },
  emptyLabel: {
    marginTop: 10,
    marginBottom: 4,
  },
});
