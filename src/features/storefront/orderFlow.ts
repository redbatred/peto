import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';
import type { OrderStatus, OrderFulfillment } from '@/types';

type FeatherName = ComponentProps<typeof Feather>['name'];

export const STATUS_ICON: Record<OrderStatus, FeatherName> = {
  pending:          'shopping-bag',
  confirmed:        'check',
  preparing:        'package',
  ready:            'shopping-bag',
  out_for_delivery: 'truck',
  fulfilled:        'check-circle',
  canceled:         'x-circle',
};

const PICKUP_STAGES: OrderStatus[]   = ['pending', 'confirmed', 'preparing', 'ready', 'fulfilled'];
const DELIVERY_STAGES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'fulfilled'];

/** The ordered tracking stages for an order's fulfilment type. */
export const stagesFor = (fulfillment: OrderFulfillment): OrderStatus[] =>
  fulfillment === 'delivery' ? DELIVERY_STAGES : PICKUP_STAGES;

/** Next status the store advances to (mirrors the server). */
export function nextStatus(status: OrderStatus, fulfillment: OrderFulfillment): OrderStatus | null {
  switch (status) {
    case 'pending':          return 'confirmed';
    case 'confirmed':        return 'preparing';
    case 'preparing':        return fulfillment === 'delivery' ? 'out_for_delivery' : 'ready';
    case 'ready':            return 'fulfilled';
    case 'out_for_delivery': return 'fulfilled';
    default:                 return null;
  }
}

/** i18n key for a status label (the final step reads differently per fulfilment). */
export function statusLabelKey(status: OrderStatus, fulfillment: OrderFulfillment): string {
  if (status === 'fulfilled') return fulfillment === 'delivery' ? 'tracking.delivered' : 'tracking.pickedUp';
  return {
    pending: 'tracking.placed',
    confirmed: 'tracking.confirmed',
    preparing: 'tracking.preparing',
    ready: 'tracking.ready',
    out_for_delivery: 'tracking.outForDelivery',
    canceled: 'tracking.canceled',
    fulfilled: 'tracking.pickedUp',
  }[status];
}

/** i18n key for the store's "advance to next step" button. */
export function advanceLabelKey(status: OrderStatus, fulfillment: OrderFulfillment): string | null {
  switch (status) {
    case 'pending':          return 'tracking.actionConfirm';
    case 'confirmed':        return 'tracking.actionPrepare';
    case 'preparing':        return fulfillment === 'delivery' ? 'tracking.actionOutForDelivery' : 'tracking.actionReady';
    case 'ready':            return 'tracking.actionPickedUp';
    case 'out_for_delivery': return 'tracking.actionDelivered';
    default:                 return null;
  }
}
