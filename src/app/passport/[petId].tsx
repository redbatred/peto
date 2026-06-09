import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PassportScreen } from '@/features/passport/PassportScreen';

export default function PassportRoute() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return <PassportScreen petId={petId ?? ''} />;
}
