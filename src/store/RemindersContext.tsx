import React from 'react';
import { useReminders as useRemindersQuery } from '@/features/reminders/hooks/useReminders';
import type { ISODateString, Reminder, ReminderKind } from '@/types';

export interface NewReminderData {
  petId: string;
  kind: ReminderKind;
  title: string;
  dueAt: ISODateString;
  notes?: string;
}

// Provider is a passthrough - QueryClientProvider is in _layout.tsx
export const RemindersProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

// Hook delegates to React Query. Accepts optional petId to scope results.
export const useReminders = useRemindersQuery;
