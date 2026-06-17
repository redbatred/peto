/**
 * Payment provider seam for commission collection (Albania).
 *
 * Chosen plan (see the payments research): Phase 1 bills the BUSINESS its
 * commission via a local bank Virtual POS (BKT / Raiffeisen, single-merchant,
 * lowest fees, no Bank-of-Albania license needed); Phase 2 adds Mangopay for
 * in-app collect-and-split. Both are NATIVE to the chosen merchant account and
 * cannot be implemented/tested without the account + API keys + the bank's
 * integration manual, so this file is a clean interface with a no-op default.
 *
 * To activate: set PAYMENT_PROVIDER + the provider keys, then fill the adapter.
 */
import { env } from '@/config/env';

export interface CommissionCharge {
  businessId: string;
  /** Commission amount in minor units (qindarka / cents). */
  amountMinor: number;
  currency: 'ALL' | 'EUR';
  /** Idempotency / reconciliation reference (e.g. an invoice or appointment id). */
  reference: string;
}

export interface ChargeResult {
  ok: boolean;
  providerRef?: string;
  error?: string;
}

export interface PaymentProvider {
  readonly name: string;
  /** Charge a business its accrued commission (e.g. via its saved card). */
  chargeCommission(charge: CommissionCharge): Promise<ChargeResult>;
}

/** Default: nothing is wired yet, so charges are reported as not configured. */
const noneProvider: PaymentProvider = {
  name: 'none',
  async chargeCommission() {
    return { ok: false, error: 'payment_provider_not_configured' };
  },
};

/*
 * Phase 1 adapter (fill when the BKT/Raiffeisen account + manual are available):
 *   - Tokenize the business card via the bank's hosted fields (PCI stays with
 *     the bank), store the token on the business.
 *   - chargeCommission(): POST the bank's CNP/MOTO charge API with the token,
 *     amount, currency, 3D Secure where required; return { ok, providerRef }.
 *
 * Phase 2 adapter (Mangopay):
 *   - Create a wallet per provider + KYC; at booking time create a PayIn from
 *     the consumer, then a Transfer splitting commission -> Peto wallet and the
 *     remainder -> provider wallet; PayOut on schedule. Webhooks reconcile state.
 */

let cached: PaymentProvider | null = null;

/** The active provider, selected by env.PAYMENT_PROVIDER (defaults to none). */
export function getPaymentProvider(): PaymentProvider {
  if (cached) return cached;
  switch (env.PAYMENT_PROVIDER) {
    case 'bank_vpos':
    case 'mangopay':
      // Adapter not implemented yet; fail closed (never silently "succeed").
      cached = {
        name: env.PAYMENT_PROVIDER,
        async chargeCommission() {
          return { ok: false, error: `${env.PAYMENT_PROVIDER}_adapter_not_implemented` };
        },
      };
      break;
    default:
      cached = noneProvider;
  }
  return cached;
}
