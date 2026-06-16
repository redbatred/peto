import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { FontAwesome5 } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import { Pet } from '@/types';
import { AppText } from '../typography/AppText';
import { Card } from './Card';
import { HealthRecordsIcon } from '../icons';

interface PetCardProps {
  pet: Pet;
  onPress?: () => void;
  /** Compact horizontal-scroll variant used on the Home screen */
  compact?: boolean;
  /** Show a small passport badge on the avatar */
  hasPassport?: boolean;
}

function ageInYears(birthDate?: string): string | undefined {
  if (!birthDate) return undefined;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return undefined;
  const diffMs = Date.now() - birth.getTime();
  const years = diffMs / (1000 * 60 * 60 * 24 * 365.25);
  if (years >= 1) {
    const rounded = Math.floor(years);
    return `${rounded} yr${rounded === 1 ? '' : 's'}`;
  }
  const months = Math.max(1, Math.floor(years * 12));
  return `${months} mo`;
}

function speciesIcon(species: Pet['species']) {
  switch (species) {
    case 'cat':
      return 'cat';
    case 'bird':
      return 'dove';
    case 'rabbit':
      return 'paw';
    default:
      return 'dog';
  }
}

export const PetCard: React.FC<PetCardProps> = ({
  pet,
  onPress,
  compact = false,
  hasPassport = false,
}) => {
  const theme = useTheme();
  const age = ageInYears(pet.birthDate);
  const subtitleParts = [pet.breed, age].filter(Boolean).join(' • ');

  const avatarBg = pet.colorHex ?? theme.colors.primary;

  if (compact) {
    return (
      <Card onPress={onPress} padded={false} style={styles.compactCard}>
        {/* Circular avatar with optional passport badge */}
        <View style={styles.avatarWrap}>
          {pet.photoUrl ? (
            <Image
              source={{ uri: pet.photoUrl }}
              style={[
                styles.compactAvatar,
                { backgroundColor: avatarBg },
              ]}
              contentFit="cover"
              transition={150}
              cachePolicy="memory-disk"
              accessible
              accessibilityRole="image"
              accessibilityLabel={pet.name}
            />
          ) : (
            <View
              style={[
                styles.compactAvatar,
                { backgroundColor: avatarBg },
              ]}
            >
              <FontAwesome5
                name={speciesIcon(pet.species)}
                size={28}
                color="#ffffff"
              />
            </View>
          )}
          {hasPassport && (
            <View
              style={[
                styles.passportBadge,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.primarySoft,
                },
              ]}
            >
              <HealthRecordsIcon
                size={10}
                variant={theme.mode}
                accentColor={theme.colors.primary}
              />
            </View>
          )}
        </View>

        {/* Name + breed underneath, left-aligned */}
        <AppText variant="h3" numberOfLines={1} style={styles.compactName}>
          {pet.name}
        </AppText>
        {subtitleParts ? (
          <AppText
            variant="caption"
            color="secondary"
            numberOfLines={1}
            style={styles.compactSubtitle}
          >
            {subtitleParts}
          </AppText>
        ) : null}
      </Card>
    );
  }

  return (
    <Card onPress={onPress} style={styles.rowCard}>
      <View style={styles.row}>
        {/* Avatar - photo if available, else coloured species icon */}
        {pet.photoUrl ? (
          <Image
            source={{ uri: pet.photoUrl }}
            style={[styles.rowAvatar, { borderRadius: theme.radii.lg }]}
            contentFit="cover"
            transition={150}
            cachePolicy="memory-disk"
            accessible
            accessibilityRole="image"
            accessibilityLabel={pet.name}
          />
        ) : (
          <View
            style={[
              styles.rowAvatar,
              { backgroundColor: avatarBg, borderRadius: theme.radii.lg },
            ]}
          >
            <FontAwesome5
              name={speciesIcon(pet.species)}
              size={24}
              color={theme.colors.textInverse}
            />
          </View>
        )}

        {/* Name + subtitle */}
        <View style={styles.rowText}>
          <AppText variant="h3" numberOfLines={1}>
            {pet.name}
          </AppText>
          {subtitleParts ? (
            <AppText
              variant="bodySm"
              color="secondary"
              numberOfLines={1}
              style={{ marginTop: 2 }}
            >
              {subtitleParts}
            </AppText>
          ) : null}
        </View>

        {/* Passport indicator */}
        {hasPassport && (
          <View
            style={[
              styles.passportChip,
              {
                backgroundColor: theme.colors.primarySoft,
                borderRadius: theme.radii.pill,
              },
            ]}
          >
            <HealthRecordsIcon
              size={14}
              variant={theme.mode}
              accentColor={theme.colors.primary}
            />
          </View>
        )}
      </View>
    </Card>
  );
};

const COMPACT_WIDTH = 148;
const AVATAR_SIZE  = 64;

const styles = StyleSheet.create({
  compactCard: {
    width: COMPACT_WIDTH,
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 14,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  compactAvatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  passportBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactName: {
    marginBottom: 2,
  },
  compactSubtitle: {},
  rowCard: {},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowAvatar: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  passportChip: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
