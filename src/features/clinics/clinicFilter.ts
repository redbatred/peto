import type { Clinic, ClinicKind } from '@/types';

/** How the clinic results are ordered. */
export type ClinicSort = 'rating' | 'name' | 'reviews' | 'distance';

export interface ClinicFilterOptions {
  /** Free-text match against name, city and address. */
  query?: string;
  /** Restrict to a care kind; 'both' clinics always match a specific kind. */
  kind?: ClinicKind | 'all';
  sort?: ClinicSort;
  /** Drop clinics with no known distance, so "Near me" never lists clinics that
   *  haven't shared a location. */
  requireDistance?: boolean;
}

export const CLINIC_SORTS: { value: ClinicSort; label: string }[] = [
  { value: 'rating',  label: 'Top rated' },
  { value: 'reviews', label: 'Most reviewed' },
  { value: 'name',    label: 'A to Z' },
];

/** Store-type filter chips for the Vets screen. */
export const CLINIC_KIND_FILTERS: { value: ClinicKind | 'all'; labelKey: string }[] = [
  { value: 'all',      labelKey: 'clinics.filterAll' },
  { value: 'vet',      labelKey: 'clinics.filterVets' },
  { value: 'grooming', labelKey: 'clinics.filterGroomers' },
  { value: 'petshop',  labelKey: 'clinics.filterPetShops' },
  { value: 'walker',   labelKey: 'clinics.filterWalkers' },
];

const matchesKind = (clinic: Clinic, kind: ClinicKind | 'all'): boolean => {
  if (kind === 'all' || clinic.kind === kind) return true;
  // A "both" business covers vet + grooming, so it matches either of those
  // filters - but NOT pet shops / walkers, which are distinct business types.
  return clinic.kind === 'both' && (kind === 'vet' || kind === 'grooming');
};

const matchesQuery = (clinic: Clinic, q: string): boolean =>
  !q ||
  clinic.name.toLowerCase().includes(q) ||
  clinic.city.toLowerCase().includes(q) ||
  clinic.addressLine.toLowerCase().includes(q);

/**
 * Pure filter + sort over a clinic list. Kept transport-agnostic so it works on
 * the cached list today and could move server-side unchanged if the dataset grows.
 */
export function filterAndSortClinics(clinics: Clinic[], opts: ClinicFilterOptions = {}): Clinic[] {
  const q = opts.query?.trim().toLowerCase() ?? '';
  const kind = opts.kind ?? 'all';
  const sort = opts.sort ?? 'rating';

  const filtered = clinics.filter(
    (c) =>
      matchesKind(c, kind) &&
      matchesQuery(c, q) &&
      (!opts.requireDistance || c.distanceKm != null),
  );

  return [...filtered].sort((a, b) => {
    if (sort === 'distance') {
      // Nearest first; clinics without a known distance sink to the bottom.
      return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || b.rating - a.rating;
    }
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'reviews') return b.reviewCount - a.reviewCount || b.rating - a.rating;
    // 'rating' (default): best rating first, ties broken by review count.
    return b.rating - a.rating || b.reviewCount - a.reviewCount;
  });
}
