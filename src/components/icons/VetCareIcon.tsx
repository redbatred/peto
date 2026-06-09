import React from 'react';
import { StethoscopeIcon } from 'phosphor-react-native';
import { ICON_DEFAULTS, PetoIconProps } from './types';

export const VetCareIcon: React.FC<PetoIconProps> = ({
  size = 24, color, accentColor = ICON_DEFAULTS.teal, variant = 'light',
}) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  return <StethoscopeIcon size={size} color={c} weight="duotone" duotoneColor={accentColor} duotoneOpacity={0.3} />;
};
