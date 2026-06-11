export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(iso);
}

export const fmtMoney = (cents: number, currency: string) =>
  `${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;

/** Compact money for stat cards: 12.4k, 3.1M. Keeps the currency suffix. */
export const fmtMoneyShort = (cents: number, currency: string) => {
  const v = cents / 100;
  const abs = Math.abs(v);
  const compact =
    abs >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M`
    : abs >= 1_000 ? `${(v / 1_000).toFixed(1)}k`
    : v.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return `${compact} ${currency}`;
};

export const fmtNum = (n: number) => n.toLocaleString();

export const initials = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
