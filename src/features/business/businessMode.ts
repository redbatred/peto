import type { Clinic } from '@/types';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useEntitlements } from '@/features/billing/useEntitlements';

export type BusinessFocus = 'services' | 'store' | 'both';

type ModeClinic = Pick<Clinic, 'takesBookings' | 'sellsProducts'> | null | undefined;

/** Derive the focus a business chose at sign-up (defaults to a service business). */
export function businessFocus(clinic: ModeClinic): BusinessFocus {
  const books = clinic?.takesBookings ?? true;
  const sells = clinic?.sellsProducts ?? false;
  if (sells && !books) return 'store';
  if (sells && books) return 'both';
  return 'services';
}

/** A store-only business: sells products, takes no bookings → Orders, not Bookings. */
export const isStoreOnly = (clinic: ModeClinic): boolean => businessFocus(clinic) === 'store';

/**
 * Whether the business can use the Shop, and whether it's locked behind Pro.
 * Stores always sell. For a service business adding a shop the rule is "needs
 * Peto Pro" — but while in-app purchases aren't live yet (free mode) it stays
 * open, so it only starts enforcing once a Pro-capable build ships.
 */
export function useShopAccess(): { canUseShop: boolean; lockedBehindPro: boolean; focus: BusinessFocus } {
  const clinic = useBusinessAuthStore((s) => s.clinic) as Clinic | null;
  const { entitlements, available } = useEntitlements();
  const focus = businessFocus(clinic);

  // A booking-capable business (services / both) needs Peto Pro to run a shop.
  // While purchases aren't live yet (available === false), nothing is enforced.
  const requiresPro = focus !== 'store';
  const lockedBehindPro = requiresPro && available && !entitlements.pro;

  return { canUseShop: !lockedBehindPro, lockedBehindPro, focus };
}
