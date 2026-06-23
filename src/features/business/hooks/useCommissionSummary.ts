import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { MoneyByCurrency } from '@/utils/money';

export interface CommissionStatement {
  id: string;
  currency: string;
  totalCents: number;
  status: 'issued' | 'paid' | 'void';
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  paidAt: string | null;
  paidNote: string | null;
}

export interface CommissionEntryDTO {
  id: string;
  amountCents: number;
  basisCents: number;
  pct: number;
  currency: string;
  status: 'pending' | 'billed' | 'settled_in_app' | 'void';
  createdAt: string;
  serviceName: string | null;
  petName: string | null;
  startsAt: string | null;
}

export interface CommissionSummary {
  commissionPct: number;
  freeMode: boolean;
  outstanding: MoneyByCurrency[];
  pendingThisMonth: MoneyByCurrency[];
  lifetimePaid: MoneyByCurrency[];
  statements: CommissionStatement[];
  recentEntries: CommissionEntryDTO[];
}

/** The signed-in clinic's commission summary (what's owed, statements, history). */
export function useCommissionSummary() {
  const query = useQuery<CommissionSummary>({
    queryKey: ['business-commissions'],
    queryFn: () => bizApi.get<CommissionSummary>('/business/commissions/summary'),
    staleTime: 30_000,
  });
  return {
    summary: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
