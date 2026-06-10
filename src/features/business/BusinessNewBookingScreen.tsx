import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { SelectField } from '@/components/inputs/SelectField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { AppointmentType, ServiceCategory } from '@/types';

import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { useBusinessServices } from './hooks/useBusinessServices';
import { useCreateBusinessBooking } from './hooks/useCreateBusinessBooking';
import { AddCustomerModal } from './components/AddCustomerModal';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useClinicAvailability } from '@/features/bookAppointment/hooks/useClinicAvailability';
import { slotStatus, isClinicClosedOn } from '@/features/bookAppointment/availability';

const GROOMING_CATEGORIES: ServiceCategory[] = ['grooming-full', 'grooming-bath', 'nail-trim'];

function buildTimeSlots(): string[] {
  const slots: string[] = [];
  for (let h = 8; h <= 18; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
    if (h !== 18) slots.push(`${String(h).padStart(2, '0')}:30`);
  }
  return slots;
}
const TIME_SLOTS = buildTimeSlots();

function formatPrice(cents: number, currency: string) {
  return `${currency} ${(cents / 100).toFixed(0)}`;
}

export const BusinessNewBookingScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();

  const { customers, isLoading: loadingCustomers } = useBusinessCustomers();
  const { services } = useBusinessServices();
  const { createBooking, isPending, error: serverError } = useCreateBusinessBooking();

  const [customerId, setCustomerId] = useState<string>();
  const [petId, setPetId] = useState<string>();
  const [addCustomerVisible, setAddCustomerVisible] = useState(false);
  const [serviceId, setServiceId] = useState<string>();
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState<string>();
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const customerOptions = useMemo(
    () => customers.map((c) => ({ label: c.fullName, value: c.id })),
    [customers],
  );
  const petOptions = useMemo(
    () => (selectedCustomer?.pets ?? []).map((p) => ({ label: `${p.name} · ${p.species}`, value: p.id })),
    [selectedCustomer],
  );
  const serviceOptions = useMemo(
    () => services.map((s) => ({
      label: `${s.name} · ${s.durationMin}m · ${formatPrice(s.priceCents, s.currency)}`,
      value: s.id,
    })),
    [services],
  );
  // ── Availability (disable booked / closed / past slots) ─────────────────────
  const clinic = useBusinessAuthStore((s) => s.clinic);
  const { busy } = useClinicAvailability(clinic?.id, date);
  const slotDurationMin = services.find((s) => s.id === serviceId)?.durationMin ?? 30;

  const timeOptions = useMemo(
    () =>
      TIME_SLOTS.map((t) => ({
        label: t,
        value: t,
        disabled:
          !!date &&
          slotStatus({
            slot: t,
            date,
            durationMin: slotDurationMin,
            openingHours: clinic?.openingHours,
            busy,
          }).disabled,
      })),
    [date, slotDurationMin, clinic?.openingHours, busy],
  );

  // Clear a chosen time once it becomes unavailable (date/service change, new booking).
  React.useEffect(() => {
    if (time && timeOptions.find((o) => o.value === time)?.disabled) {
      setTime(undefined);
    }
  }, [time, timeOptions]);

  const handleCustomerChange = (id: string) => {
    setCustomerId(id);
    setPetId(undefined); // reset pet when customer changes
  };

  const handleCreate = () => {
    setError(null);
    if (!petId || !serviceId || !date || !time) {
      setError('Please complete every field.');
      return;
    }
    const service = services.find((s) => s.id === serviceId);
    const type: AppointmentType =
      service && GROOMING_CATEGORIES.includes(service.category) ? 'grooming' : 'vet';

    const [h, m] = time.split(':').map(Number);
    const startsAt = new Date(date);
    startsAt.setHours(h, m, 0, 0);

    createBooking(
      { petId, serviceId, type, startsAt: startsAt.toISOString(), notes: notes.trim() || undefined },
      { onSuccess: () => goBack(router) },
    );
  };

  const noCustomers = !loadingCustomers && customers.length === 0;
  const noServices = services.length === 0;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
          <Pressable onPress={() => goBack(router)} accessibilityRole="button" style={[styles.closeBtn, { borderColor: theme.colors.border }]}>
            <XIcon size={18} color={theme.colors.textSecondary} />
          </Pressable>
          <AppText variant="h3">New Booking</AppText>
          <View style={{ width: 36 }} />
        </View>

        {noCustomers ? (
          <View style={styles.center}>
            <EmptyState
              title="No customers yet"
              description="Add a customer first, then you can book an appointment for them."
              actionLabel="Add a customer"
              onActionPress={() => setAddCustomerVisible(true)}
            />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.fieldLabelRow}>
              <AppText variant="label">Customer</AppText>
              <Pressable
                onPress={() => setAddCustomerVisible(true)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Add new customer"
                style={styles.newCustomerBtn}
              >
                <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600' }}>
                  + New customer
                </AppText>
              </Pressable>
            </View>
            <SelectField
              placeholder="Select a customer"
              options={customerOptions}
              value={customerId}
              onChange={handleCustomerChange}
              style={styles.field}
            />
            <SelectField
              label="Pet"
              placeholder={selectedCustomer ? (petOptions.length ? 'Select a pet' : 'This customer has no pets') : 'Choose a customer first'}
              options={petOptions}
              value={petId}
              onChange={setPetId}
              style={styles.field}
            />
            <SelectField
              label="Service"
              placeholder={noServices ? 'No services, add one first' : 'Select a service'}
              options={serviceOptions}
              value={serviceId}
              onChange={setServiceId}
              style={styles.field}
            />
            <DatePickerField
              label="Date"
              value={date}
              onChange={setDate}
              minimumDate={new Date()}
              isDateDisabled={(d) => isClinicClosedOn(clinic?.openingHours, d)}
              placeholder="Select date"
              style={styles.field}
            />
            <SelectField
              label="Time"
              placeholder="Select a time"
              options={timeOptions}
              value={time}
              onChange={setTime}
              style={styles.field}
            />
            <TextAreaField
              label="Notes (optional)"
              placeholder="Anything the clinic should know…"
              value={notes}
              onChangeText={setNotes}
            />

            {(error || serverError) ? (
              <AppText variant="bodySm" style={{ color: theme.colors.danger, textAlign: 'center', marginTop: 12 }}>
                {error ?? serverError}
              </AppText>
            ) : null}

            <PrimaryButton
              label="Create Booking"
              fullWidth
              loading={isPending}
              onPress={handleCreate}
              style={{ marginTop: 20 }}
            />
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      <AddCustomerModal
        visible={addCustomerVisible}
        onClose={() => setAddCustomerVisible(false)}
        onCreated={(customer) => {
          setCustomerId(customer.id);
          setPetId(undefined);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  newCustomerBtn: { paddingVertical: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  scroll: { padding: 20, paddingBottom: 48, gap: 16 },
  field: {},
});
