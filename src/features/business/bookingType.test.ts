import { describe, it, expect } from 'vitest';
import { inferAppointmentType } from './bookingType';
import type { Service } from '@/types';

const svc = (over: Partial<Service>): Service =>
  ({ id: '1', name: '', category: '', durationMin: 30, priceCents: 1000, currency: 'ALL', ...over }) as Service;

describe('inferAppointmentType', () => {
  it('uses the clinic discipline when it is single-purpose', () => {
    expect(inferAppointmentType('vet', svc({ category: 'grooming', name: 'Bath' }))).toBe('vet');
    expect(inferAppointmentType('grooming', svc({ category: 'surgery', name: 'Checkup' }))).toBe('grooming');
  });

  it('for a "both" clinic, sniffs grooming keywords in the free-form category', () => {
    expect(inferAppointmentType('both', svc({ category: 'Full Groom' }))).toBe('grooming');
    expect(inferAppointmentType('both', svc({ category: 'Nail trim' }))).toBe('grooming');
    expect(inferAppointmentType('both', svc({ category: 'Vaccination' }))).toBe('vet');
  });

  it('also sniffs the service name when the category gives nothing away', () => {
    expect(inferAppointmentType('both', svc({ category: 'Misc', name: 'Puppy bath & blow-dry' }))).toBe('grooming');
    expect(inferAppointmentType('both', svc({ category: '', name: 'Dental cleaning' }))).toBe('vet');
  });

  it('defaults to vet for "both"/unknown clinics with no grooming signal', () => {
    expect(inferAppointmentType('both', svc({ category: '', name: '' }))).toBe('vet');
    expect(inferAppointmentType(undefined, svc({ category: '', name: '' }))).toBe('vet');
    expect(inferAppointmentType(undefined, null)).toBe('vet');
  });
});
