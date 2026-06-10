import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { VaccinesIcon, VaccineStatusIcon } from '@/components/icons';
import { format, isPast } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import { Vaccine } from '@/types';
import { AppText } from '../typography/AppText';
import { Card } from './Card';
import { CardIconBox, CardIconTone } from './CardIconBox';
import { Badge, BadgeTone } from '../feedback/Badge';
import { IconButton } from '../buttons/IconButton';

interface VaccineCardProps {
  vaccine: Vaccine;
  onPress?: () => void;
  /** Render as a compact list row (no Card wrapper) for use inside a grouped Card */
  listItem?: boolean;
  /** When listItem=true, omit the bottom separator on the last row */
  last?: boolean;
  /** Called when the user taps the checkmark to mark this vaccine as administered */
  onAdministeredPress?: () => void;
}

export const VaccineCard: React.FC<VaccineCardProps> = ({
  vaccine,
  onPress,
  listItem = false,
  last = false,
  onAdministeredPress,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const due = vaccine.dueAt ? new Date(vaccine.dueAt) : undefined;
  const given = vaccine.administeredAt
    ? new Date(vaccine.administeredAt)
    : undefined;

  const isOverdue =
    vaccine.status === 'overdue' ||
    (vaccine.status === 'upcoming' && due != null && isPast(due));

  const badgeTone: BadgeTone =
    vaccine.status === 'completed' ? 'success' : isOverdue ? 'accent' : 'primary';

  const iconTone: CardIconTone = isOverdue ? 'accent' : 'primary';
  const iconColor = isOverdue ? theme.colors.accent : theme.colors.primary;

  const badgeLabel =
    vaccine.status === 'completed' ? 'Completed' : isOverdue ? 'Overdue' : 'Upcoming';

  const dateLabel = given
    ? `Given ${format(given, 'MMM d, yyyy')}`
    : due
      ? `Due ${format(due, 'MMM d, yyyy')}`
      : '-';

  const icon =
    vaccine.status === 'completed' ? (
      <VaccineStatusIcon size={listItem ? 16 : 20} color={iconColor} variant={theme.mode} />
    ) : (
      <VaccinesIcon size={listItem ? 16 : 20} color={iconColor} variant={theme.mode} />
    );

  if (listItem) {
    return (
      <View
        style={
          !last
            ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.divider }
            : undefined
        }
      >
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={onPress ? 0.65 : 1}
          accessibilityRole="button"
          style={styles.listRow}
        >
          <CardIconBox
            tone={iconTone}
            icon={icon}
            style={styles.listIcon}
          />
          <View style={styles.body}>
            <AppText variant="body" numberOfLines={1}>{vaccine.name}</AppText>
            <AppText variant="caption" color="secondary">{dateLabel}</AppText>
          </View>
          <Badge label={badgeLabel} tone={badgeTone} />
          {onAdministeredPress && vaccine.status !== 'completed' && (
            <IconButton
              icon={<Feather name="check-circle" size={18} color={theme.colors.primary} />}
              variant="ghost"
              size="sm"
              tone="primary"
              accessibilityLabel={t('misc.markVaccineAdministered')}
              onPress={onAdministeredPress}
            />
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <CardIconBox tone={iconTone} icon={icon} />
        <View style={styles.body}>
          <AppText variant="h3" numberOfLines={1}>
            {vaccine.name}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.subtitle}>
            {dateLabel}
          </AppText>
        </View>
        <Badge label={badgeLabel} tone={badgeTone} />
        {onAdministeredPress && vaccine.status !== 'completed' && (
          <IconButton
            icon={<Feather name="check-circle" size={18} color={theme.colors.primary} />}
            variant="ghost"
            size="sm"
            tone="primary"
            accessibilityLabel={t('misc.markVaccineAdministered')}
            onPress={onAdministeredPress}
          />
        )}
      </View>
    </Card>
  );
};

const ICON_SM = 34;

const styles = StyleSheet.create({
  // Standalone card
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  body: {
    flex: 1,
  },
  subtitle: {
    marginTop: 2,
  },
  // List-item (grouped)
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  listIcon: {
    width: ICON_SM,
    height: ICON_SM,
    borderRadius: ICON_SM / 2,
  },
});
