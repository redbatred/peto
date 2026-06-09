import React from 'react';
import { CalendarCheckIcon } from 'phosphor-react-native';
import { ICON_DEFAULTS, PetoIconProps } from './types';

export const AppointmentsIcon: React.FC<PetoIconProps> = ({
  size = 24, color, accentColor = ICON_DEFAULTS.teal, variant = 'light',
}) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  return <CalendarCheckIcon size={size} color={c} weight="duotone" duotoneColor={accentColor} duotoneOpacity={0.3} />;
};
