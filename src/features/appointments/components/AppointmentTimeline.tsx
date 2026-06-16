import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { Card } from '@/components/cards/Card';
import { AppText } from '@/components/typography/AppText';
import type { AppointmentEvent, AppointmentEventType } from '@/types';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const EVENT_META: Record<AppointmentEventType, { icon: FeatherName; labelKey: string }> = {
  created:     { icon: 'calendar',     labelKey: 'business.eventCreated'     },
  confirmed:   { icon: 'check',        labelKey: 'business.eventConfirmed'   },
  rescheduled: { icon: 'clock',        labelKey: 'business.eventRescheduled' },
  completed:   { icon: 'check-circle', labelKey: 'business.eventCompleted'   },
  no_show:     { icon: 'user-x',       labelKey: 'business.eventNoShow'      },
  canceled:    { icon: 'x-circle',     labelKey: 'business.eventCanceled'    },
  expired:     { icon: 'slash',        labelKey: 'business.eventExpired'     },
};

/** Status-history timeline for an appointment (shared by consumer + business). */
export const AppointmentTimeline: React.FC<{ events: AppointmentEvent[] }> = ({ events }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  if (events.length === 0) return null;

  return (
    <Card style={{ marginBottom: 16 }}>
      <AppText variant="caption" color="secondary" style={{ marginBottom: 12 }}>
        {t('business.bookingDetailTimeline')}
      </AppText>
      {events.map((ev, idx) => {
        const meta = EVENT_META[ev.type] ?? { icon: 'circle' as FeatherName, labelKey: '' };
        const last = idx === events.length - 1;
        return (
          <View key={ev.id} style={styles.eventRow}>
            <View style={styles.eventRail}>
              <View style={[styles.eventDot, { backgroundColor: theme.colors.primary }]}>
                <Feather name={meta.icon} size={11} color="white" />
              </View>
              {!last && <View style={[styles.eventLine, { backgroundColor: theme.colors.border }]} />}
            </View>
            <View style={styles.eventBody}>
              <AppText variant="bodySm" style={{ fontWeight: '600' }}>
                {meta.labelKey ? t(meta.labelKey) : ev.type}
              </AppText>
              <AppText variant="caption" color="secondary">
                {format(new Date(ev.createdAt), 'd MMM yyyy, HH:mm')}
              </AppText>
            </View>
          </View>
        );
      })}
    </Card>
  );
};

const styles = StyleSheet.create({
  eventRow:  { flexDirection: 'row', gap: 12 },
  eventRail: { alignItems: 'center', width: 22 },
  eventDot:  { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  eventLine: { width: 2, flex: 1, marginVertical: 2, minHeight: 14 },
  eventBody: { flex: 1, paddingBottom: 14 },
});
