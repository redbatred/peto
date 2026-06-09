import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';

import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import type { MedicalRecord, MedicalRecordKind } from '@/types';
import { AppText } from '../typography/AppText';
import { Card } from './Card';
import { CardIconBox, CardIconTone } from './CardIconBox';
import { Badge, BadgeTone } from '../feedback/Badge';

// ── Kind maps ─────────────────────────────────────────────────────────────────

type FeatherIcon = React.ComponentProps<typeof Feather>['name'];

const KIND_ICON: Record<MedicalRecordKind, FeatherIcon> = {
  checkup:     'activity',
  vaccination: 'shield',
  surgery:     'tool',
  dental:      'smile',
  deworming:   'refresh-cw',
  allergy:     'alert-circle',
  medication:  'plus-circle',
  other:       'file-text',
};

const KIND_LABEL: Record<MedicalRecordKind, string> = {
  checkup:     'Checkup',
  vaccination: 'Vaccination',
  surgery:     'Surgery',
  dental:      'Dental',
  deworming:   'Deworming',
  allergy:     'Allergy',
  medication:  'Medication',
  other:       'Other',
};

const KIND_BADGE_TONE: Record<MedicalRecordKind, BadgeTone> = {
  checkup:     'primary',
  vaccination: 'success',
  surgery:     'accent',
  dental:      'primary',
  deworming:   'secondary',
  allergy:     'accent',
  medication:  'secondary',
  other:       'neutral',
};

const KIND_ICON_TONE: Record<MedicalRecordKind, CardIconTone> = {
  checkup:     'primary',
  vaccination: 'success',
  surgery:     'accent',
  dental:      'primary',
  deworming:   'secondary',
  allergy:     'accent',
  medication:  'secondary',
  other:       'primary',
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface MedicalRecordCardProps {
  record: MedicalRecord;
  onPress?: () => void;
  /** Render as a compact list row for use inside a grouped Card */
  listItem?: boolean;
  /** When listItem=true, omit the bottom separator on the last row */
  last?: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const MedicalRecordCard: React.FC<MedicalRecordCardProps> = ({
  record,
  onPress,
  listItem = false,
  last = false,
}) => {
  const theme = useTheme();

  const dateLabel = format(new Date(record.date), 'dd MMM yyyy');
  const subtitle = record.vetName ? `${dateLabel} · ${record.vetName}` : dateLabel;

  const iconName = KIND_ICON[record.kind];
  const iconTone = KIND_ICON_TONE[record.kind];
  const iconColor =
    iconTone === 'accent'   ? theme.colors.accent   :
    iconTone === 'success'  ? theme.colors.success  :
    iconTone === 'secondary'? theme.colors.secondary:
    theme.colors.primary;

  const badgeTone = KIND_BADGE_TONE[record.kind];
  const badgeLabel = KIND_LABEL[record.kind];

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
            icon={<Feather name={iconName} size={16} color={iconColor} />}
            style={styles.listIcon}
          />
          <View style={styles.body}>
            <AppText variant="body" numberOfLines={1}>{record.title}</AppText>
            <AppText variant="caption" color="secondary">{subtitle}</AppText>
          </View>
          <Badge label={badgeLabel} tone={badgeTone} />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <CardIconBox
          tone={iconTone}
          icon={<Feather name={iconName} size={20} color={iconColor} />}
        />
        <View style={styles.body}>
          <AppText variant="h3" numberOfLines={1}>{record.title}</AppText>
          <AppText variant="bodySm" color="secondary" style={styles.subtitle}>
            {subtitle}
          </AppText>
        </View>
        <Badge label={badgeLabel} tone={badgeTone} />
      </View>
    </Card>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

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
  // List-item
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  listIcon: {
    width: ICON_SM,
    height: ICON_SM,
    borderRadius: ICON_SM / 2,
  },
});
