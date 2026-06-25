import React from 'react';
import {
  ReceiptIcon,
  SealCheckIcon,
  PackageIcon,
  ShoppingBagOpenIcon,
  MopedIcon,
  ConfettiIcon,
  BellRingingIcon,
  type IconProps,
} from 'phosphor-react-native';

import { ICON_DEFAULTS } from './types';
import type { OrderStatus } from '@/types';

/** A cute, on-brand duotone icon per order stage (matches the Peto icon set). */
const STAGE_ICON: Record<OrderStatus, React.FC<IconProps>> = {
  pending:          ReceiptIcon,          // order placed, awaiting confirmation
  confirmed:        SealCheckIcon,        // accepted
  preparing:        PackageIcon,          // being packed
  ready:            ShoppingBagOpenIcon,  // ready for pickup
  out_for_delivery: MopedIcon,            // on the way
  fulfilled:        ConfettiIcon,         // delivered / picked up
  canceled:         ReceiptIcon,
};

export const OrderStageIcon: React.FC<{
  status: OrderStatus;
  size?: number;
  /** Outline color. Defaults by `variant` (navy in light, white in dark). */
  color?: string;
  /** Duotone fill accent. Defaults to teal. */
  accentColor?: string;
  /** Force the attention "new order" bell (for the merchant). */
  newOrder?: boolean;
  variant?: 'light' | 'dark';
}> = ({ status, size = 26, color, accentColor = ICON_DEFAULTS.teal, newOrder, variant = 'light' }) => {
  const c = color ?? (variant === 'dark' ? ICON_DEFAULTS.white : ICON_DEFAULTS.navy);
  const Icon = newOrder ? BellRingingIcon : STAGE_ICON[status];
  return <Icon size={size} color={c} weight="duotone" duotoneColor={accentColor} duotoneOpacity={0.35} />;
};
