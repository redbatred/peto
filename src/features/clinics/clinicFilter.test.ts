import { describe, it, expect } from 'vitest';
import { filterAndSortClinics } from './clinicFilter';
import type { Clinic } from '@/types';

// Minimal clinic factory - only the fields the filter/sort actually read.
const clinic = (over: Partial<Clinic>): Clinic =>
  ({
    id: Math.random().toString(36).slice(2),
    name: 'Clinic',
    kind: 'vet',
    rating: 4,
    reviewCount: 10,
    addressLine: 'Rruga 1',
    city: 'Tirana',
    ...over,
  }) as Clinic;

describe('filterAndSortClinics - kind filter', () => {
  const vet = clinic({ kind: 'vet', name: 'Vet' });
  const groom = clinic({ kind: 'grooming', name: 'Groom' });
  const both = clinic({ kind: 'both', name: 'Both' });
  const shop = clinic({ kind: 'petshop', name: 'Shop' });
  const walker = clinic({ kind: 'walker', name: 'Walker' });
  const all = [vet, groom, both, shop, walker];

  it('returns everything for "all"', () => {
    expect(filterAndSortClinics(all, { kind: 'all' })).toHaveLength(5);
  });

  it('a "both" clinic matches vet and grooming, but not petshop/walker', () => {
    const vets = filterAndSortClinics(all, { kind: 'vet' }).map((c) => c.name);
    expect(vets).toContain('Vet');
    expect(vets).toContain('Both');
    expect(vets).not.toContain('Groom');

    const shops = filterAndSortClinics(all, { kind: 'petshop' }).map((c) => c.name);
    expect(shops).toEqual(['Shop']);
    expect(shops).not.toContain('Both');
  });
});

describe('filterAndSortClinics - query', () => {
  const list = [
    clinic({ name: 'Happy Paws', city: 'Tirana', addressLine: 'Bulevardi' }),
    clinic({ name: 'Cat Care', city: 'Durres', addressLine: 'Rruga e Plazhit' }),
  ];

  it('matches name, city or address, case-insensitively', () => {
    expect(filterAndSortClinics(list, { query: 'happy' })).toHaveLength(1);
    expect(filterAndSortClinics(list, { query: 'DURRES' })).toHaveLength(1);
    expect(filterAndSortClinics(list, { query: 'plazhit' })).toHaveLength(1);
    expect(filterAndSortClinics(list, { query: 'zzz' })).toHaveLength(0);
  });
});

describe('filterAndSortClinics - requireDistance', () => {
  it('drops clinics without a known distance for "Near me"', () => {
    const near = clinic({ name: 'Near', distanceKm: 1.2 });
    const noLoc = clinic({ name: 'NoLoc', distanceKm: undefined });
    const out = filterAndSortClinics([near, noLoc], { requireDistance: true });
    expect(out.map((c) => c.name)).toEqual(['Near']);
  });
});

describe('filterAndSortClinics - sorting', () => {
  it('sorts by rating (default), tie-broken by review count', () => {
    const a = clinic({ name: 'A', rating: 4.5, reviewCount: 5 });
    const b = clinic({ name: 'B', rating: 4.5, reviewCount: 50 });
    const c = clinic({ name: 'C', rating: 5 });
    const out = filterAndSortClinics([a, b, c]).map((x) => x.name);
    expect(out).toEqual(['C', 'B', 'A']);
  });

  it('sorts by distance with unknown distances last', () => {
    const near = clinic({ name: 'Near', distanceKm: 1 });
    const far = clinic({ name: 'Far', distanceKm: 9 });
    const unknown = clinic({ name: 'Unknown', distanceKm: undefined });
    const out = filterAndSortClinics([far, unknown, near], { sort: 'distance' }).map((c) => c.name);
    expect(out).toEqual(['Near', 'Far', 'Unknown']);
  });

  it('sorts by name A to Z', () => {
    const out = filterAndSortClinics(
      [clinic({ name: 'Zeta' }), clinic({ name: 'Alpha' })],
      { sort: 'name' },
    ).map((c) => c.name);
    expect(out).toEqual(['Alpha', 'Zeta']);
  });

  it('does not mutate the input array', () => {
    const input = [clinic({ name: 'A', rating: 1 }), clinic({ name: 'B', rating: 5 })];
    const snapshot = input.map((c) => c.name);
    filterAndSortClinics(input);
    expect(input.map((c) => c.name)).toEqual(snapshot);
  });
});
