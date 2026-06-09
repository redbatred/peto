import React from 'react';
import { FolderOpenIcon } from 'phosphor-react-native';
import { ICON_DEFAULTS, PetoIconProps } from './types';

export const StoreRecordsIcon: React.FC<PetoIconProps> = ({
  size = 24, color, accentColor = ICON_DEFAULTS.teal, variant = 'light',
}) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  return <FolderOpenIcon size={size} color={c} weight="duotone" duotoneColor={accentColor} duotoneOpacity={0.3} />;
};
