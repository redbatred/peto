import React from 'react';
import { WarningCircleIcon } from 'phosphor-react-native';
import { ICON_DEFAULTS, PetoIconProps } from './types';

export const OverdueAlertIcon: React.FC<PetoIconProps> = ({
  size = 24, color, alertColor = ICON_DEFAULTS.coral, variant = 'light',
}) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  return <WarningCircleIcon size={size} color={alertColor} weight="duotone" duotoneColor={c} duotoneOpacity={0.15} />;
};
