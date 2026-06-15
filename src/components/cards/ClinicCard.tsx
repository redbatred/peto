import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { Clinic } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { useToggleFavorite } from '@/features/clinics/hooks/useFavorites';
import { AppText } from '../typography/AppText';
import { Badge } from '../feedback/Badge';
import { Card } from './Card';

interface ClinicCardProps {
  clinic: Clinic;
  onPress?: () => void;
  /** When provided, shows a "View profile" link inside the card footer. */
  onViewProfile?: () => void;
}

function StarRating({ rating }: { rating: number }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Feather name="star" size={12} color={theme.colors.warning} />
      <AppText variant="bodySm" style={{ color: theme.colors.warning }}>
        {rating.toFixed(1)}
      </AppText>
    </View>
  );
}

const KIND_LABEL: Record<Clinic['kind'], string> = {
  vet: 'Veterinary',
  grooming: 'Grooming',
  both: 'Vet & Grooming',
  petshop: 'Pet Shop',
  walker: 'Pet Walker',
};

const KIND_ICON: Record<Clinic['kind'], React.ComponentProps<typeof Feather>['name']> = {
  vet: 'activity',
  grooming: 'scissors',
  both: 'activity',
  petshop: 'shopping-bag',
  walker: 'user',
};

export const ClinicCard: React.FC<ClinicCardProps> = ({ clinic, onPress, onViewProfile }) => {
  const theme = useTheme();
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  const toggleFavorite = useToggleFavorite();

  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <View
          style={[
            styles.iconWrap,
            {
              borderRadius: theme.radii.md,
            },
          ]}
        >
          <Feather
            name={KIND_ICON[clinic.kind] ?? 'activity'}
            size={22}
            color={theme.colors.primary}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <AppText variant="h3" numberOfLines={1} style={styles.name}>
              {clinic.name}
            </AppText>
            {clinic.isOpenNow !== undefined ? (
              <Badge
                label={clinic.isOpenNow ? 'Open' : 'Closed'}
                tone={clinic.isOpenNow ? 'success' : 'neutral'}
              />
            ) : null}
            {isAuthed ? (
              <Pressable
                onPress={() => toggleFavorite(clinic.id, !clinic.isFavorite)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={clinic.isFavorite ? `Remove ${clinic.name} from saved` : `Save ${clinic.name}`}
              >
                <Ionicons
                  name={clinic.isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color={clinic.isFavorite ? theme.colors.danger : theme.colors.textTertiary}
                />
              </Pressable>
            ) : null}
          </View>

          <AppText variant="bodySm" color="secondary">
            {KIND_LABEL[clinic.kind]}
          </AppText>

          <View style={styles.meta}>
            <StarRating rating={clinic.rating} />
            <AppText variant="bodySm" color="secondary">
              ({clinic.reviewCount})
            </AppText>
            {clinic.distanceKm !== undefined ? (
              <>
                <View
                  style={[styles.dot, { backgroundColor: theme.colors.divider }]}
                />
                <Feather
                  name="map-pin"
                  size={12}
                  color={theme.colors.textSecondary}
                />
                <AppText variant="bodySm" color="secondary">
                  {clinic.distanceKm < 1
                    ? `${Math.round(clinic.distanceKm * 1000)} m`
                    : `${clinic.distanceKm.toFixed(1)} km`}
                </AppText>
              </>
            ) : null}
          </View>
        </View>

        {onViewProfile ? (
          <Pressable
            onPress={onViewProfile}
            accessibilityRole="button"
            accessibilityLabel={`View ${clinic.name} profile`}
            hitSlop={8}
            style={styles.viewProfile}
          >
            <AppText
              variant="caption"
              numberOfLines={1}
              style={{ color: theme.colors.primary, fontWeight: '600' }}
            >
              View profile
            </AppText>
            <Feather name="chevron-right" size={14} color={theme.colors.primary} />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  name: {
    flex: 1,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 999,
  },
  viewProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
});
