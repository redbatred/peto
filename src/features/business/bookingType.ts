import type { AppointmentType, ClinicKind, Service } from '@/types';

// Substring hints for grooming work, used only when the clinic does BOTH vet and
// grooming (or its discipline is unknown) so we can't tell from the kind alone.
// Service categories are free-form, so we sniff the
// category AND the service name rather than matching a fixed enum.
const GROOMING_KEYWORDS = [
  'groom', 'bath', 'nail', 'wash', 'fur', 'coat', 'trim', 'haircut', 'shampoo', 'spa', 'style',
];

type ServiceLike = Pick<Service, 'category' | 'name'> | null | undefined;

/**
 * Best-effort booking type for a clinic-created booking. A single-discipline
 * clinic (vet-only or grooming-only) settles it outright; a "both" clinic falls
 * back to keyword sniffing on the (free-form) service category + name, defaulting
 * to 'vet'. Pure + framework-free so it's unit-testable.
 */
export function inferAppointmentType(
  clinicKind: ClinicKind | undefined,
  service?: ServiceLike,
): AppointmentType {
  if (clinicKind === 'grooming') return 'grooming';
  if (clinicKind === 'vet') return 'vet';

  const haystack = `${service?.category ?? ''} ${service?.name ?? ''}`.toLowerCase();
  return GROOMING_KEYWORDS.some((k) => haystack.includes(k)) ? 'grooming' : 'vet';
}
