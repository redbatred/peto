import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ClinicProfileScreen } from '@/features/clinics/ClinicProfileScreen';

export default function ClinicProfilePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ClinicProfileScreen clinicId={id} />;
}
