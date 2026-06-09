import { useLocalSearchParams } from 'expo-router';
import { AddMedicalRecordScreen } from '@/features/medicalRecords/AddMedicalRecordScreen';

export default function AddRecordRoute() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return <AddMedicalRecordScreen petId={petId ?? ''} />;
}
