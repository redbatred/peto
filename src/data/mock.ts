import {
  Appointment,
  Clinic,
  MedicalRecord,
  Pet,
  PetPassport,
  Reminder,
  Service,
  User,
  Vaccine,
} from '@/types';

// A small helper: yyyy-mm-ddTHH:MM:00.000Z without pulling date-fns here.
const iso = (d: Date) => d.toISOString();
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(10, 30, 0, 0);
  return d;
};

export const mockUser: User = {
  id: 'usr_1',
  email: 'sarah@peto.app',
  fullName: 'Sarah Mitchell',
  phone: '+355 69 123 4567',
  locale: 'en',
  createdAt: iso(new Date('2025-01-15')),
  avatarUrl: undefined,
};

export const mockPets: Pet[] = [
  {
    id: 'pet_buddy',
    ownerId: mockUser.id,
    name: 'Buddy',
    species: 'dog',
    breed: 'Golden Retriever',
    gender: 'male',
    birthDate: '2022-04-10',
    weightKg: 28.5,
    colorHex: '#FFB37A',
    microchipId: '985 141 000 123 456',
    passportId: 'pp_buddy',
    photoUrl: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=400&h=400&fit=crop&q=80',
  },
  {
    id: 'pet_luna',
    ownerId: mockUser.id,
    name: 'Luna',
    species: 'cat',
    breed: 'Persian',
    gender: 'female',
    birthDate: '2023-08-22',
    weightKg: 4.1,
    colorHex: '#C9B7FF',
    photoUrl: 'https://images.unsplash.com/photo-1574144611937-0df059b5ef3e?w=400&h=400&fit=crop&q=80',
  },
  {
    id: 'pet_max',
    ownerId: mockUser.id,
    name: 'Max',
    species: 'dog',
    breed: 'French Bulldog',
    gender: 'male',
    birthDate: '2024-02-05',
    weightKg: 11.2,
    colorHex: '#7CD7CC',
    photoUrl: 'https://images.unsplash.com/photo-1561754050-9a1ee0470c73?w=400&h=400&fit=crop&q=80',
  },
];

export const mockPassports: PetPassport[] = [
  {
    id: 'pp_buddy',
    petId: 'pet_buddy',
    passportNumber: 'PT-2025-0001',
    issuedAt: '2025-03-12',
    issuedBy: 'Paws & Claws Veterinary Clinic',
    country: 'AL',
  },
];

export const mockClinics: Clinic[] = [
  {
    id: 'clinic_paws',
    name: 'Paws & Claws Veterinary Clinic',
    kind: 'both',
    rating: 4.8,
    reviewCount: 312,
    addressLine: 'Rruga e Kavajës 21',
    city: 'Tirana',
    phone: '+355 4 222 1234',
    distanceKm: 1.2,
    isOpenNow: true,
  },
  {
    id: 'clinic_fluffy',
    name: 'Fluffy Tails Grooming Studio',
    kind: 'grooming',
    rating: 4.7,
    reviewCount: 189,
    addressLine: 'Bulevardi Bajram Curri 5',
    city: 'Tirana',
    distanceKm: 2.4,
    isOpenNow: true,
  },
];

export const mockServices: Service[] = [
  {
    id: 'svc_consult',
    clinicId: 'clinic_paws',
    name: 'General Consultation',
    category: 'consultation',
    durationMin: 30,
    priceCents: 250000,
    currency: 'ALL',
  },
  {
    id: 'svc_full_groom',
    clinicId: 'clinic_fluffy',
    name: 'Full Grooming',
    category: 'grooming-full',
    durationMin: 90,
    priceCents: 350000,
    currency: 'ALL',
  },
  {
    id: 'svc_dental',
    clinicId: 'clinic_paws',
    name: 'Dental Check-up',
    category: 'dental',
    durationMin: 45,
    priceCents: 400000,
    currency: 'ALL',
  },
];

export const mockAppointments: Appointment[] = [
  {
    id: 'apt_1',
    petId: 'pet_buddy',
    clinicId: 'clinic_paws',
    serviceId: 'svc_consult',
    type: 'vet',
    status: 'upcoming',
    startsAt: iso(daysFromNow(2)),
    endsAt: iso(daysFromNow(2)),
    notes: 'Annual checkup',
  },
  {
    id: 'apt_2',
    petId: 'pet_luna',
    clinicId: 'clinic_fluffy',
    serviceId: 'svc_full_groom',
    type: 'grooming',
    status: 'upcoming',
    startsAt: iso(daysFromNow(6)),
    endsAt: iso(daysFromNow(6)),
  },
  {
    id: 'apt_3',
    petId: 'pet_buddy',
    clinicId: 'clinic_paws',
    serviceId: 'svc_dental',
    type: 'vet',
    status: 'upcoming',
    startsAt: iso(daysFromNow(14)),
    endsAt: iso(daysFromNow(14)),
  },
];

export const mockVaccines: Vaccine[] = [
  {
    id: 'vax_1',
    petId: 'pet_buddy',
    name: 'Rabies',
    status: 'upcoming',
    dueAt: iso(daysFromNow(23)),
    clinicId: 'clinic_paws',
  },
  {
    id: 'vax_2',
    petId: 'pet_buddy',
    name: 'Deworming',
    status: 'overdue',
    dueAt: iso(daysFromNow(-4)),
  },
  {
    id: 'vax_3',
    petId: 'pet_luna',
    name: 'FVRCP',
    status: 'completed',
    administeredAt: iso(daysFromNow(-30)),
    clinicId: 'clinic_paws',
  },
];

export const mockReminders: Reminder[] = [
  {
    id: 'rem_1',
    petId: 'pet_buddy',
    kind: 'vaccine',
    title: 'Rabies Vaccine',
    dueAt: iso(daysFromNow(23)),
    status: 'upcoming',
  },
  {
    id: 'rem_2',
    petId: 'pet_buddy',
    kind: 'medication',
    title: 'Deworming',
    dueAt: iso(daysFromNow(-4)),
    status: 'overdue',
  },
  {
    id: 'rem_3',
    petId: 'pet_max',
    kind: 'medication',
    title: 'Flea & Tick Treatment',
    dueAt: iso(daysFromNow(48)),
    status: 'upcoming',
  },
];

export const mockMedicalRecords: MedicalRecord[] = [
  {
    id: 'mr_1',
    petId: 'pet_buddy',
    kind: 'checkup',
    title: 'Annual Wellness Exam',
    date: iso(daysFromNow(-60)),
    clinicId: 'clinic_paws',
    vetName: 'Dr. Elira Hoxha',
    summary: 'All vitals normal. Recommended dental follow-up.',
  },
];
