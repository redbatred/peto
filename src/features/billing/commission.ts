import type { AppConfig } from './useAppConfig';

/**
 * Platform commission on a booking amount (in minor units, e.g. cents/qindarka).
 * Returns 0 while free mode is on. Provider-agnostic: whatever payment rail is
 * wired later charges this amount; the rate is admin-configurable.
 */
export function commissionFor(amountMinor: number, cfg: AppConfig): number {
  if (cfg.freeMode || cfg.commissionPct <= 0) return 0;
  return Math.round(amountMinor * (cfg.commissionPct / 100));
}
