import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PetProfileScreen } from '@/features/pets/PetProfileScreen';

export default function PetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PetProfileScreen petId={id ?? ''} />;
}
