import { useLocalSearchParams } from 'expo-router';
import { PaymentResultScreen } from '@/features/payments/PaymentResultScreen';

export default function PaymentResultRoute() {
  const { id, start } = useLocalSearchParams<{ id?: string; start?: string }>();
  const appointmentId = Array.isArray(id) ? id[0] : id;
  const autoStart = (Array.isArray(start) ? start[0] : start) === '1';
  return <PaymentResultScreen appointmentId={appointmentId ?? ''} autoStart={autoStart} />;
}
