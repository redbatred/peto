import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppointmentsIcon, GroomingIcon } from '@/components/icons';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import { Appointment, AppointmentType, Clinic, Pet } from '@/types';
import { AppText } from '../typography/AppText';
import { Card } from './Card';
import { CardIconBox } from './CardIconBox';
import { Badge } from '../feedback/Badge';
import { STATUS_META } from '@/features/appointments/status';

interface AppointmentCardProps {
  appointment: Appointment;
  clinic?: Clinic;
  pet?: Pet;
  onPress?: () => void;
  onCancelPress?: () => void;
}

const TYPE_LABEL: Record<AppointmentType, string> = {
  vet: 'Vet Appointment',
  grooming: 'Grooming Appointment',
};

const TYPE_ICON: Record<AppointmentType, (theme: ReturnType<typeof import('@/theme').useTheme>) => React.ReactNode> = {
  vet:      (t) => <AppointmentsIcon size={20} color={t.colors.primary} variant={t.mode} />,
  grooming: (t) => <GroomingIcon     size={20} color={t.colors.accent}  variant={t.mode} />,
};

export const AppointmentCard: React.FC<AppointmentCardProps> = ({
  appointment,
  clinic,
  pet,
  onPress,
  onCancelPress,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const start = new Date(appointment.startsAt);
  const dateLabel = format(start, 'MMM d, yyyy • h:mm a');

  const statusMeta = STATUS_META[appointment.status];

  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <CardIconBox
          tone="primary"
          icon={TYPE_ICON[appointment.type](theme)}
        />
        <View style={styles.body}>
          <AppText variant="bodySm" color="secondary">
            {dateLabel}
          </AppText>
          <AppText variant="h3" numberOfLines={1} style={styles.title}>
            {TYPE_LABEL[appointment.type]}
          </AppText>
          {clinic ? (
            <AppText
              variant="bodySm"
              color="secondary"
              numberOfLines={1}
              style={styles.subtitle}
            >
              {clinic.name}
            </AppText>
          ) : null}
          {pet ? (
            <AppText variant="bodySm" color="secondary" numberOfLines={1} style={styles.subtitle}>
              {pet.name}
            </AppText>
          ) : null}
          <View style={styles.badge}>
            <Badge
              label={statusMeta ? t(statusMeta.consumerKey) : appointment.status}
              tone={statusMeta?.tone ?? 'primary'}
            />
          </View>
        </View>
      </View>
      {onCancelPress ? (
        <Pressable
          onPress={onCancelPress}
          style={styles.cancelBtn}
          accessibilityRole="button"
          accessibilityLabel={t('misc.cancelAppointment')}
        >
          <AppText variant="bodySm" style={styles.cancelText}>
            {t('misc.cancelAppointment')}
          </AppText>
        </Pressable>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  body: {
    flex: 1,
  },
  title: {
    marginTop: 2,
  },
  subtitle: {
    marginTop: 2,
  },
  badge: {
    marginTop: spacing.xs,
  },
  cancelBtn: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.08)',
    alignItems: 'center',
  },
  cancelText: {
    color: '#E53935',
  },
});
