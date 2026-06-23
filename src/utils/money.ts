/** A money amount in minor units (cents/qindarka), tagged with its currency. */
export interface MoneyByCurrency {
  currency: string;
  cents: number;
}

const PREFIX: Record<string, string> = { EUR: '€', USD: '$', GBP: '£' };
const SUFFIX: Record<string, string> = { ALL: 'L' };

/**
 * Format a minor-unit amount for display. Matches the app convention of dividing
 * by 100; Lek (ALL) shows no decimals, EUR/USD show two. e.g. (2000, 'ALL') ->
 * "20 L", (1499, 'EUR') -> "€14.99".
 */
export function formatMoney(cents: number, currency: string): string {
  const decimals = currency === 'ALL' ? 0 : 2;
  const n = (cents / 100).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (PREFIX[currency]) return `${PREFIX[currency]}${n}`;
  return `${n} ${SUFFIX[currency] ?? currency}`;
}

/**
 * Format a multi-currency total (a clinic can take ALL and EUR bookings). Joins
 * each currency with a separator; an empty list reads as zero in `zeroCurrency`.
 */
export function formatMoneyList(items: MoneyByCurrency[] | undefined, zeroCurrency = 'ALL'): string {
  if (!items || items.length === 0) return formatMoney(0, zeroCurrency);
  return items.map((m) => formatMoney(m.cents, m.currency)).join('  +  ');
}
