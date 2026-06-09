import React from 'react';
import { usePets as usePetsQuery } from '@/features/pets/hooks/usePets';
import type { Pet } from '@/types';

// Backwards-compat type alias - screens that import NewPetData still compile
export type NewPetData = Omit<Pet, 'id' | 'ownerId'>;

// Provider is a passthrough - QueryClientProvider is already in _layout.tsx
export const PetsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

// Hook delegates to React Query
export const usePets = usePetsQuery;

