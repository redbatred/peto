import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { PawPrintIcon, CaretRightIcon } from 'phosphor-react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import type { Pet, PetPassport } from '@/types';
import { AppText } from '../typography/AppText';

// ── Helpers ───────────────────────────────────────────────────────────────────

function speciesIconName(species: Pet['species']) {
  switch (species) {
    case 'cat':    return 'cat';
    case 'bird':   return 'dove';
    case 'rabbit': return 'paw';
    default:       return 'dog';
  }
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── Props ─────────────────────────────────────────────────────────────────────

export interface PassportCardProps {
  passport: PetPassport;
  pet: Pet;
  onPress?: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const PassportCard: React.FC<PassportCardProps> = ({ passport, pet, onPress }) => {
  const theme = useTheme();

  const speciesLine = [capitalize(pet.species), pet.breed]
    .filter(Boolean)
    .join(' / ');

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ opacity: onPress && pressed ? 0.85 : 1 }]}
    >
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.primary,
          borderRadius: theme.radii.xl,
        },
      ]}
    >
      {/* ── Main row ── */}
      <View style={styles.mainRow}>
      {/* ── Left text column ── */}
      <View style={styles.leftCol}>
        <AppText style={styles.labelText}>PET PASSPORT</AppText>
        <AppText style={styles.idText}>ID: {passport.passportNumber}</AppText>

        <View style={styles.divider} />

        <AppText style={styles.petNameText} numberOfLines={1}>
          {pet.name}
        </AppText>
        <AppText style={styles.speciesText} numberOfLines={1}>
          {speciesLine}
        </AppText>
      </View>

      {/* ── Right avatar + paw watermark ── */}
      <View style={styles.rightCol}>
        {/* Semi-transparent paw watermark behind the avatar */}
        <View style={styles.watermark} pointerEvents="none">
          <PawPrintIcon size={130} color="#ffffff" weight="fill" />
        </View>

        {/* Avatar ring */}
        <View style={styles.avatarRing}>
          {pet.photoUrl ? (
            <Image source={{ uri: pet.photoUrl }} style={styles.avatarImg} />
          ) : (
            <View
              style={[
                styles.avatarFallback,
                { backgroundColor: pet.colorHex ?? 'rgba(255,255,255,0.25)' },
              ]}
            >
              <FontAwesome5
                name={speciesIconName(pet.species)}
                size={30}
                color="#ffffff"
              />
            </View>
          )}
        </View>
      </View>
      </View>

      {/* ── Tap-to-view footer (only when tappable) ── */}
      {onPress && (
        <View style={styles.footer}>
          <AppText style={styles.footerText}>View full passport</AppText>
          <CaretRightIcon size={13} color="rgba(255,255,255,0.7)" weight="bold" />
        </View>
      )}
    </View>
    </Pressable>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const AVATAR = 80;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: 160,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
  // Left
  leftCol: {
    flex: 1,
    paddingRight: 12,
  },
  labelText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  idText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    fontFamily: 'monospace',
    marginBottom: 14,
  },
  divider: {
    width: 36,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginBottom: 14,
  },
  petNameText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  speciesText: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    fontWeight: '500',
  },
  // Right
  rightCol: {
    width: AVATAR + 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watermark: {
    position: 'absolute',
    right: -22,
    top: -22,
    opacity: 0.12,
  },
  avatarRing: {
    width: AVATAR + 8,
    height: AVATAR + 8,
    borderRadius: (AVATAR + 8) / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
  },
  avatarFallback: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  footerText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
