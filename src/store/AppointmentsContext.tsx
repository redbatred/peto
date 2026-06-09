import React from 'react';
import { useAppointments as useAppointmentsQuery } from '@/features/appointments/hooks/useAppointments';
import type { Appointment } from '@/types';

export type NewAppointmentData = Omit<Appointment, 'id' | 'endsAt'>;

// Provider is a passthrough - QueryClientProvider is in _layout.tsx
export const AppointmentsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

// Accepts optional petId to scope results.
export const useAppointments = useAppointmentsQuery;
