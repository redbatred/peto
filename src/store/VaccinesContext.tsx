import React from 'react';
import { useVaccines as useVaccinesQuery } from '@/features/vaccines/hooks/useVaccines';
import type { Vaccine } from '@/types';

export type NewVaccineData = Omit<Vaccine, 'id'>;

// Provider is a passthrough - QueryClientProvider is in _layout.tsx
export const VaccinesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

// Hook delegates to React Query. Accepts optional petId to scope results.
export const useVaccines = useVaccinesQuery;
