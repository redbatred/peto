import { useCallback, useEffect, useState } from 'react';
import { getEntitlements, purchasesAvailable, type Entitlements } from '@/lib/purchases';

const NONE: Entitlements = { plus: false, pro: false };

/**
 * Current subscription entitlements (from RevenueCat once the native module
 * ships; all-false on current OTA builds). Use `entitlements.plus` / `.pro` to
 * gate premium features.
 */
export function useEntitlements() {
  const [entitlements, setEntitlements] = useState<Entitlements>(NONE);
  const [loading, setLoading] = useState(purchasesAvailable());

  const refresh = useCallback(async () => {
    if (!purchasesAvailable()) { setEntitlements(NONE); setLoading(false); return; }
    setLoading(true);
    try { setEntitlements(await getEntitlements()); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return { entitlements, loading, refresh, available: purchasesAvailable() };
}
