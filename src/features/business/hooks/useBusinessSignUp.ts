import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { BusinessAuthResponse } from '@/types';

export function useBusinessSignUp() {
  const { setAuth } = useBusinessAuthStore();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (input: {
      clinicName: string;
      kind: 'vet' | 'grooming' | 'both' | 'petshop' | 'walker';
      takesBookings?: boolean;
      sellsProducts?: boolean;
      productTypes?: Array<'food' | 'item' | 'pet'>;
      addressLine: string;
      city: string;
      phone?: string;
      fullName: string;
      email: string;
      password: string;
    }) => api.post<BusinessAuthResponse>('/business/auth/signup', input),
    onSuccess: (data) => setAuth(data),
  });
  return {
    signUp: mutate,
    isPending,
    error: error ? (error as Error).message : null,
  };
}
