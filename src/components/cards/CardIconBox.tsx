import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export type CardIconTone = 'primary' | 'secondary' | 'accent' | 'success';

interface CardIconBoxProps {
  icon: React.ReactNode;
  tone?: CardIconTone;
  /** Override the background with an explicit color (e.g. from a pet's colorHex) */
  bg?: string;
  style?: ViewStyle;
}

const SIZE = 44;

/**
 * 44×44 icon container used by AppointmentCard, ReminderCard, VaccineCard.
 * Centralises the background-tint + border-radius pattern so it never
 * drifts between cards.
 */
export const CardIconBox: React.FC<CardIconBoxProps> = ({
  icon,
  tone = 'primary',
  bg,
  style,
}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        {
          width: SIZE,
          height: SIZE,
          borderRadius: theme.radii.md,
          backgroundColor: 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {icon}
    </View>
  );
};
