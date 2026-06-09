import React from 'react';
import { View } from 'react-native';
import { BellSimpleIcon } from 'phosphor-react-native';
import { ICON_DEFAULTS, PetoIconProps } from './types';

export const RemindersIcon: React.FC<PetoIconProps> = ({
  size = 24, color, accentColor = ICON_DEFAULTS.teal, alertColor, variant = 'light',
}) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  const showDot = alertColor !== 'transparent';
  return (
    <View style={{ width: size, height: size }}>
      <BellSimpleIcon size={size} color={c} weight="duotone" duotoneColor={accentColor} duotoneOpacity={0.3} />
      {showDot && (
        <View
          style={{
            position: 'absolute',
            top: size * 0.04,
            right: size * 0.04,
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: size * 0.14,
            backgroundColor: alertColor ?? ICON_DEFAULTS.coral,
            borderWidth: 1.5,
            borderColor: ICON_DEFAULTS.white,
          }}
        />
      )}
    </View>
  );
};
