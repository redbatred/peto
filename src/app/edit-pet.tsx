import { useLocalSearchParams } from 'expo-router';
import { EditPetScreen } from '@/features/pets/EditPetScreen';

export default function EditPetRoute() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return <EditPetScreen petId={petId ?? ''} />;
}
