import React from 'react';
import { useMedicalRecords as useMedicalRecordsQuery } from '@/features/medicalRecords/hooks/useMedicalRecords';

export const MedicalRecordsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

export const useMedicalRecords = useMedicalRecordsQuery;
