/** Order lifecycle, shared by the consumer + business order routes. */
export const ORDER_STATUSES = [
  'pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'fulfilled', 'canceled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses where the order is still in flight (cancelable, advanceable). */
export const OPEN_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'];

/** The status the store advances to next, given the current status + fulfilment. */
export function nextStatus(status: string, fulfillment: string): OrderStatus | null {
  switch (status) {
    case 'pending':          return 'confirmed';
    case 'confirmed':        return 'preparing';
    case 'preparing':        return fulfillment === 'delivery' ? 'out_for_delivery' : 'ready';
    case 'ready':            return 'fulfilled';
    case 'out_for_delivery': return 'fulfilled';
    default:                 return null;
  }
}
