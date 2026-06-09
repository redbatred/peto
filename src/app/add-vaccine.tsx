import { useLocalSearchParams } from 'expo-router';
import { AddVaccineScreen } from '@/features/vaccines/AddVaccineScreen';

export default function AddVaccineRoute() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return <AddVaccineScreen petId={petId ?? ''} />;
}
