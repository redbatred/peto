import { useQuery } from '@tanstack/react-query';
import { fetchPaymentsConfig } from '@/lib/payments';

/** Global in-app-payment availability + the currencies Mangopay can settle. */
export function usePaymentsConfig() {
  const q = useQuery({
    queryKey: ['payments-config'],
    queryFn: fetchPaymentsConfig,
    staleTime: 5 * 60_000,
  });
  return {
    enabled: q.data?.enabled ?? false,
    currencies: q.data?.currencies ?? [],
  };
}
