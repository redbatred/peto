import React from 'react';
import { usePassports as usePassportsQuery } from '@/features/passport/hooks/usePassports';

export const PassportProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

export const usePassports = usePassportsQuery;
