import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  type PetoIconComponent,
  VaccinesIcon,
  VetCareIcon,
  GroomingIcon,
  AppointmentsIcon,
  RemindersIcon,
} from '@/components/icons';
import { format, isPast } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import { Reminder } from '@/types';
import { AppText } from '../typography/AppText';
import { Card } from './Card';
import { CardIconBox, CardIconTone } from './CardIconBox';
import { Badge } from '../feedback/Badge';
import { IconButton } from '@/components/buttons/IconButton';

interface ReminderCardProps {
  reminder: Reminder;
  onPress?: () => void;
  /** Render as a compact list row (no Card wrapper) for use inside a grouped Card */
  listItem?: boolean;
  /** When listItem=true, omit the bottom separator on the last row */
  last?: boolean;
  /** When provided, renders a "Delete reminder" link below the row */
  onDeletePress?: () => void;
  /** When provided, renders a checkmark button to mark the reminder as done */
  onDonePress?: () => void;
}

const KIND_ICON: Record<Reminder['kind'], PetoIconComponent> = {
  vaccine:     VaccinesIcon,
  medication:  VetCareIcon,
  grooming:    GroomingIcon,
  appointment: AppointmentsIcon,
  custom:      RemindersIcon,
};

export const ReminderCard: React.FC<ReminderCardProps> = ({
  reminder,
  onPress,
  listItem = false,
  last = false,
  onDeletePress,
  onDonePress,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const due = new Date(reminder.dueAt);
  const isDone = reminder.status === 'done';
  const overdue =
    reminder.status === 'overdue' ||
    (!isDone && isPast(due));

  const tone: CardIconTone = isDone ? 'secondary' : overdue ? 'accent' : 'primary';
  const iconColor = isDone
    ? theme.colors.textSecondary
    : overdue
    ? theme.colors.accent
    : theme.colors.primary;
  const KindIcon = KIND_ICON[reminder.kind];

  const badgeLabel = isDone ? 'Done' : overdue ? 'Overdue' : 'Upcoming';
  const badgeTone  = isDone ? 'secondary' : overdue ? 'accent' : 'primary';

  if (listItem) {
    return (
      <View
        style={
          !last
            ? {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: theme.colors.divider,
              }
            : undefined
        }
      >
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          style={styles.listRow}
        >
          <CardIconBox
            tone={tone}
            icon={<KindIcon size={16} color={iconColor} variant={theme.mode} />}
            style={styles.listIcon}
          />
          <View style={styles.body}>
            <AppText variant="body" numberOfLines={1}>{reminder.title}</AppText>
            <AppText variant="caption" color="secondary">
              Due {format(due, 'MMM d, yyyy')}
            </AppText>
          </View>
          <Badge label={badgeLabel} tone={badgeTone} />
          {onDonePress && !isDone && (
            <IconButton
              icon={<Feather name="check-circle" size={18} color={theme.colors.primary} />}
              variant="ghost"
              size="sm"
              tone="primary"
              accessibilityLabel={t('misc.markReminderDone')}
              onPress={onDonePress}
            />
          )}
        </Pressable>
        {onDeletePress ? (
          <Pressable
            onPress={onDeletePress}
            accessibilityRole="button"
            accessibilityLabel={t('misc.deleteReminder')}
            style={[styles.deleteBtn, { borderTopColor: theme.colors.divider }]}
          >
            <AppText variant="bodySm" style={styles.deleteText}>
              {t('misc.deleteReminder')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <CardIconBox
          tone={tone}
          icon={<KindIcon size={20} color={iconColor} variant={theme.mode} />}
        />
        <View style={styles.body}>
          <AppText variant="h3" numberOfLines={1}>
            {reminder.title}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.subtitle}>
            Due on {format(due, 'MMM d, yyyy')}
          </AppText>
        </View>
        <Badge label={badgeLabel} tone={badgeTone} />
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
  deleteBtn: {
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  deleteText: {
    color: '#E53935',
  },
});
