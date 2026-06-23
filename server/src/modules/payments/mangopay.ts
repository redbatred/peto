import { env } from '@/config/env';

/**
 * Minimal Mangopay REST client (no SDK dependency). Implements just what the
 * in-app booking payment needs: OAuth, a natural payer user, a hosted card
 * PayIn (the customer enters their card on Mangopay's page), and status reads.
 * Everything is gated by `mangopayConfigured()`; callers must check it first.
 */

/** Currencies Mangopay can settle. Albanian Lek (ALL) is NOT supported, so
 *  ALL-priced bookings can only be paid at the clinic. */
export const MANGOPAY_CURRENCIES = ['EUR', 'USD', 'GBP'] as const;
export type MangopayCurrency = (typeof MANGOPAY_CURRENCIES)[number];

export function mangopaySupportsCurrency(currency: string): currency is MangopayCurrency {
  return (MANGOPAY_CURRENCIES as readonly string[]).includes(currency);
}

/** True only when the provider is selected AND every required key is present. */
export function mangopayConfigured(): boolean {
  return (
    env.PAYMENT_PROVIDER === 'mangopay' &&
    !!env.MANGOPAY_CLIENT_ID &&
    !!env.MANGOPAY_API_KEY &&
    !!env.MANGOPAY_WALLET_ID
  );
}

const apiBase = () => `${env.MANGOPAY_BASE_URL}/v2.01/${env.MANGOPAY_CLIENT_ID}`;

let tokenCache: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 60_000) return tokenCache.value;
  const basic = Buffer.from(`${env.MANGOPAY_CLIENT_ID}:${env.MANGOPAY_API_KEY}`).toString('base64');
  const res = await fetch(`${env.MANGOPAY_BASE_URL}/v2.01/oauth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`mangopay_oauth_${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { value: data.access_token, expiresAt: now + data.expires_in * 1000 };
  return data.access_token;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const msg = (json && (json.Message || json.error)) || `mangopay_http_${res.status}`;
    throw new Error(String(msg));
  }
  return json as T;
}

export interface MangopayPayIn {
  Id: string;
  Status: 'CREATED' | 'SUCCEEDED' | 'FAILED';
  ResultCode?: string;
  ResultMessage?: string;
  RedirectURL?: string;
  ExecutionDetails?: { RedirectURL?: string };
}

export interface MangopayCardRegistration {
  Id: string;
  AccessKey: string;
  PreregistrationData: string;
  CardRegistrationURL: string;
  CardId?: string;
  Status: string;
  ResultCode?: string;
  ResultMessage?: string;
}

export interface MangopayPreauth {
  Id: string;
  Status: 'CREATED' | 'SUCCEEDED' | 'FAILED';
  PaymentStatus: 'WAITING' | 'CANCELED' | 'EXPIRED' | 'VALIDATED';
  SecureModeNeeded?: boolean;
  SecureModeRedirectURL?: string;
  ResultCode?: string;
  ResultMessage?: string;
}

// Mangopay-supported UI cultures; anything else falls back to EN.
const CULTURES = new Set(['EN', 'FR', 'DE', 'ES', 'IT', 'PL', 'NL', 'PT', 'CS', 'DA', 'FI', 'NO', 'SK', 'SV']);
function toCulture(locale?: string): string {
  const c = (locale ?? 'en').slice(0, 2).toUpperCase();
  return CULTURES.has(c) ? c : 'EN';
}

export const mangopay = {
  /** Create a light natural payer user (placeholder KYC; the card is entered on
   *  Mangopay's hosted page, this record just anchors the ledger). */
  async createNaturalUser(p: { firstName: string; lastName: string; email: string }): Promise<string> {
    const u = await call<{ Id: string }>('POST', '/users/natural', {
      FirstName: p.firstName || 'Peto',
      LastName: p.lastName || 'Customer',
      Email: p.email,
      Birthday: 631152000, // 1990-01-01, placeholder
      Nationality: 'AL',
      CountryOfResidence: 'AL',
    });
    return u.Id;
  },

  /** Create a wallet owned by `ownerId` (used for Peto's platform wallet). */
  async createWallet(p: { ownerId: string; currency: string; description?: string }): Promise<string> {
    const w = await call<{ Id: string }>('POST', '/wallets', {
      Owners: [p.ownerId],
      Description: p.description ?? 'Peto platform wallet',
      Currency: p.currency,
    });
    return w.Id;
  },

  async listHooks(): Promise<Array<{ Id: string; EventType: string; Url: string; Status: string }>> {
    return call('GET', '/hooks');
  },
  async createHook(p: { eventType: string; url: string }): Promise<{ Id: string }> {
    return call('POST', '/hooks', { EventType: p.eventType, Url: p.url });
  },
  async updateHook(id: string, p: { url?: string; status?: string }): Promise<unknown> {
    return call('PUT', `/hooks/${id}`, { Url: p.url, Status: p.status });
  },

  /** Hosted card PayIn: returns the URL the app opens for the customer to pay. */
  async createCardWebPayIn(p: {
    authorId: string;
    amountCents: number;
    currency: MangopayCurrency;
    returnUrl: string;
    locale?: string;
  }): Promise<{ id: string; redirectUrl: string; status: string }> {
    const payin = await call<MangopayPayIn>('POST', '/payins/card/web', {
      AuthorId: p.authorId,
      CreditedWalletId: env.MANGOPAY_WALLET_ID,
      DebitedFunds: { Currency: p.currency, Amount: p.amountCents },
      Fees: { Currency: p.currency, Amount: 0 },
      ReturnURL: p.returnUrl,
      CardType: 'CB_VISA_MASTERCARD',
      Culture: toCulture(p.locale),
      SecureMode: 'DEFAULT',
    });
    const redirectUrl = payin.RedirectURL || payin.ExecutionDetails?.RedirectURL || '';
    return { id: payin.Id, redirectUrl, status: payin.Status };
  },

  async getPayIn(id: string): Promise<MangopayPayIn> {
    return call<MangopayPayIn>('GET', `/payins/${id}`);
  },

  // ── Pre-authorization (Airbnb-style hold) ───────────────────────────────────

  /** Step 1: create a card registration so the app can tokenize the card. */
  async createCardRegistration(p: { userId: string; currency: string }): Promise<MangopayCardRegistration> {
    return call<MangopayCardRegistration>('POST', '/cardregistrations', {
      UserId: p.userId,
      Currency: p.currency,
      CardType: 'CB_VISA_MASTERCARD',
    });
  },

  /** Step 2: finalize the registration with the tokenized data -> a CardId. */
  async updateCardRegistration(id: string, registrationData: string): Promise<MangopayCardRegistration> {
    return call<MangopayCardRegistration>('PUT', `/cardregistrations/${id}`, { RegistrationData: registrationData });
  },

  /** Step 3: place the HOLD (authorise without charging). */
  async createPreAuthorization(p: {
    authorId: string; cardId: string; amountCents: number; currency: string; secureModeReturnUrl: string;
  }): Promise<MangopayPreauth> {
    return call<MangopayPreauth>('POST', '/preauthorizations/card/direct', {
      AuthorId: p.authorId,
      DebitedFunds: { Currency: p.currency, Amount: p.amountCents },
      SecureMode: 'DEFAULT',
      CardId: p.cardId,
      SecureModeReturnURL: p.secureModeReturnUrl,
    });
  },

  async getPreAuthorization(id: string): Promise<MangopayPreauth> {
    return call<MangopayPreauth>('GET', `/preauthorizations/${id}`);
  },

  /** Release the hold (clinic declined / expired) — never charges the customer. */
  async cancelPreAuthorization(id: string): Promise<MangopayPreauth> {
    return call<MangopayPreauth>('PUT', `/preauthorizations/${id}`, { PaymentStatus: 'CANCELED' });
  },

  /** Capture the held funds into Peto's wallet (clinic confirmed). */
  async capturePreauthorized(p: {
    authorId: string; preauthId: string; amountCents: number; currency: string;
  }): Promise<MangopayPayIn> {
    return call<MangopayPayIn>('POST', '/payins/preauthorized/direct', {
      AuthorId: p.authorId,
      DebitedFunds: { Currency: p.currency, Amount: p.amountCents },
      Fees: { Currency: p.currency, Amount: 0 },
      CreditedWalletId: env.MANGOPAY_WALLET_ID,
      PreauthorizationId: p.preauthId,
    });
  },

  /** Refund a captured PayIn (a paid booking was later cancelled). */
  async refundPayIn(p: { payInId: string; authorId: string }): Promise<{ Id: string; Status: string }> {
    return call('POST', `/payins/${p.payInId}/refunds`, { AuthorId: p.authorId });
  },
};
