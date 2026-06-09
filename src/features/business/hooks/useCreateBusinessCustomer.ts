import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessCustomer } from '@/types';

interface CreateCustomerInput {
  fullName: string;
  email: string;
  phone?: string;
}

export function useCreateBusinessCustomer() {
  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation<BusinessCustomer, Error, CreateCustomerInput>({
    mutationFn: (body) => bizApi.post<BusinessCustomer>('/business/customers', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-customers'] });
    },
  });

  return { createCustomer: mutate, isPending };
}
