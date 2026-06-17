/**
 * Peto monetization: single source of truth for plans + prices.
 *
 * Model (Albania, IAP-only via RevenueCat + Apple/Google Pay):
 *  - Peto Plus  = CONSUMER subscription, the primary revenue (large user base).
 *  - Peto Pro   = BUSINESS subscription, secondary (few clinics/stores).
 *  - No booking commission: Apple/Google forbid IAP for real-world services, and
 *    there is no local card rail yet, so appointments stay pay-at-clinic (0%).
 *
 * Display prices below are fallbacks for the UI; at runtime RevenueCat returns
 * the store-localized price for the user's currency (ALL/EUR/USD/...).
 */

export type BillingPeriod = 'monthly' | 'annual';
export type PlanAudience = 'consumer' | 'business';
export type EntitlementId = 'plus' | 'pro';

export interface PlanPrice {
  /** RevenueCat / App Store / Play product identifier. */
  productId: string;
  period: BillingPeriod;
  /** Fallback display prices when the store's localized price isn't loaded yet. */
  display: { eur: string; all: string; usd: string };
  /** Percent saved vs paying monthly for a year (annual only). */
  savePct?: number;
}

export interface Plan {
  id: EntitlementId;
  audience: PlanAudience;
  /** Canonical name (kept verbatim across locales). */
  name: string;
  /** i18n key for the one-line value pitch. */
  taglineKey: string;
  /** i18n keys for the benefit bullets. */
  benefitKeys: string[];
  prices: PlanPrice[];
}

export const PETO_PLUS: Plan = {
  id: 'plus',
  audience: 'consumer',
  name: 'Peto Plus',
  taglineKey: 'billing.plusTagline',
  benefitKeys: [
    'billing.benefitUnlimitedPets',
    'billing.benefitHealthRecords',
    'billing.benefitReminders',
    'billing.benefitPriorityBooking',
    'billing.benefitNoAds',
    'billing.benefitFamilySharing',
  ],
  prices: [
    { productId: 'peto_plus_monthly', period: 'monthly', display: { eur: '€1.99', all: '199 L', usd: '$1.99' } },
    { productId: 'peto_plus_annual', period: 'annual', display: { eur: '€14.99', all: '1 499 L', usd: '$14.99' }, savePct: 37 },
  ],
};

export const PETO_PRO: Plan = {
  id: 'pro',
  audience: 'business',
  name: 'Peto Pro',
  taglineKey: 'billing.proTagline',
  benefitKeys: [
    'billing.benefitFeatured',
    'billing.benefitUnlimitedStaff',
    'billing.benefitAnalytics',
    'billing.benefitAutoReminders',
    'billing.benefitPrioritySupport',
  ],
  prices: [
    { productId: 'peto_pro_monthly', period: 'monthly', display: { eur: '€24.99', all: '2 499 L', usd: '$24.99' } },
    { productId: 'peto_pro_annual', period: 'annual', display: { eur: '€199.99', all: '19 999 L', usd: '$199.99' }, savePct: 33 },
  ],
};

export const PLANS: Record<EntitlementId, Plan> = { plus: PETO_PLUS, pro: PETO_PRO };

/**
 * RevenueCat config. Fill the public SDK keys after creating the RevenueCat
 * project; products/entitlements are created in App Store Connect + Play Console
 * and linked in RevenueCat (see the launch checklist).
 */
export const REVENUECAT = {
  iosApiKey: '', // appl_XXXXXXXX
  androidApiKey: '', // goog_XXXXXXXX
  offeringId: 'default',
  entitlements: { plus: 'plus', pro: 'pro' } as const,
};

/** Platform revenue share, for internal reference only (never shown to users). */
export const STORE_CUT = {
  standardPct: 30,
  /** Apple/Google reduced rate under ~$1M/yr; Peto qualifies. */
  smallBusinessPct: 15,
};
