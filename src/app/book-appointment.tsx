import { useLocalSearchParams } from 'expo-router';
import { BookAppointmentScreen } from '@/features/bookAppointment/BookAppointmentScreen';

type AppointmentTypeSelection = 'vet' | 'grooming';

const VALID_TYPES: AppointmentTypeSelection[] = ['vet', 'grooming'];

export default function BookAppointmentRoute() {
  const { type, petId, clinicId } = useLocalSearchParams<{ type?: string; petId?: string; clinicId?: string }>();
  const initialType: AppointmentTypeSelection | undefined =
    type && (VALID_TYPES as string[]).includes(type)
      ? (type as AppointmentTypeSelection)
      : undefined;

  return <BookAppointmentScreen initialType={initialType} initialPetId={petId} initialClinicId={clinicId} />;
}
