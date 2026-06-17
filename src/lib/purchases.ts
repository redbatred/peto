/**
 * RevenueCat (in-app subscriptions) access layer — OTA-safe.
 *
 * `react-native-purchases` is a NATIVE module: it only works in a fresh EAS
 * build that bundles it. Until then `isAvailable()` is false and every call is a
 * no-op, so this code is safe to ship over-the-air to existing 1.0.5 installs
 * (the paywall shows prices but the purchase CTA stays disabled).
 *
 * TO ACTIVATE (build step, see the launch checklist):
 *   1. `npm i react-native-purchases`
 *   2. put the RevenueCat public keys in plans.ts REVENUECAT
 *   3. uncomment the RC_IMPL block below + delete the stub bodies
 *   4. create the products in App Store Connect / Play Console, link them in
 *      RevenueCat under offering "default" with entitlements "plus"/"pro"
 *   5. `eas build` (new binary; do NOT rely on OTA for the native module)
 */
import { NativeModules, Platform } from 'react-native';
import { REVENUECAT, type EntitlementId } from '@/features/billing/plans';

export type Entitlements = Record<EntitlementId, boolean>;

const NONE: Entitlements = { plus: false, pro: false };

let cachedAvailable: boolean | null = null;

/** True only when the native RevenueCat module is present (a fresh build). */
export function purchasesAvailable(): boolean {
  if (cachedAvailable !== null) return cachedAvailable;
  try {
    cachedAvailable = !!NativeModules?.RNPurchases;
  } catch {
    cachedAvailable = false;
  }
  return cachedAvailable;
}

/* ── Stub bodies (current builds) ──────────────────────────────────────────── */

export async function configurePurchases(_appUserId?: string): Promise<void> {
  // No-op until the native module ships.
}

export async function getEntitlements(): Promise<Entitlements> {
  return NONE;
}

/** Returns the new entitlement state after a successful purchase. */
export async function purchaseProduct(_productId: string): Promise<Entitlements> {
  throw new Error('unavailable');
}

export async function restorePurchases(): Promise<Entitlements> {
  return NONE;
}

/* ── RC_IMPL: paste-in real implementation once react-native-purchases exists ──

import Purchases, { LOG_LEVEL } from 'react-native-purchases';

function readEntitlements(info: { entitlements: { active: Record<string, unknown> } }): Entitlements {
  const active = info.entitlements.active;
  return {
    plus: !!active[REVENUECAT.entitlements.plus],
    pro:  !!active[REVENUECAT.entitlements.pro],
  };
}

export async function configurePurchases(appUserId?: string): Promise<void> {
  if (!purchasesAvailable()) return;
  const apiKey = Platform.OS === 'ios' ? REVENUECAT.iosApiKey : REVENUECAT.androidApiKey;
  if (!apiKey) return;
  Purchases.setLogLevel(LOG_LEVEL.WARN);
  Purchases.configure({ apiKey, appUserID: appUserId });
}

export async function getEntitlements(): Promise<Entitlements> {
  if (!purchasesAvailable()) return NONE;
  try { return readEntitlements(await Purchases.getCustomerInfo()); } catch { return NONE; }
}

export async function purchaseProduct(productId: string): Promise<Entitlements> {
  const offerings = await Purchases.getOfferings();
  const pkgs = offerings.current?.availablePackages ?? [];
  const pkg = pkgs.find((p) => p.product.identifier === productId);
  if (!pkg) throw new Error('product_not_found');
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return readEntitlements(customerInfo);
}

export async function restorePurchases(): Promise<Entitlements> {
  if (!purchasesAvailable()) return NONE;
  return readEntitlements(await Purchases.restorePurchases());
}

──────────────────────────────────────────────────────────────────────────── */

// Referenced only by the RC_IMPL block above; keep them imported for the swap.
void Platform;
void REVENUECAT;
