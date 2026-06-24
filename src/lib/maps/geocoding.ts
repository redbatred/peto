/**
 * Free, key-less geocoding via Photon (https://photon.komoot.io), an
 * OpenStreetMap-based search with autocomplete. Used to let a clinic search for
 * an address and to reverse-geocode a dropped pin back into a street + city.
 */

export interface GeoPlace {
  /** One-line human label for the search result row. */
  label: string;
  /** The place/POI name when this is a named place (shop, park, landmark…). */
  name: string;
  /** Street + number, suitable for `addressLine`. */
  addressLine: string;
  city: string;
  latitude: number;
  longitude: number;
}

interface PhotonProps {
  name?: string;
  street?: string;
  housenumber?: string;
  city?: string;
  town?: string;
  village?: string;
  district?: string;
  state?: string;
  country?: string;
  postcode?: string;
}
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: PhotonProps;
}

const BASE = 'https://photon.komoot.io';

function cityOf(p: PhotonProps): string {
  return p.city || p.town || p.village || p.district || p.state || '';
}

function streetOf(p: PhotonProps): string {
  if (p.street) return [p.street, p.housenumber].filter(Boolean).join(' ');
  return p.name ?? '';
}

function toPlace(f: PhotonFeature): GeoPlace {
  const p = f.properties;
  const [longitude, latitude] = f.geometry.coordinates;
  const street = streetOf(p);
  const city = cityOf(p);
  const name = p.name && p.name !== street ? p.name : '';
  const label = [name || null, street, city]
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i)
    .join(', ') || [city, p.country].filter(Boolean).join(', ');
  return { label: label || 'Unnamed place', name, addressLine: street || city, city, latitude, longitude };
}

/** Autocomplete search. `signal` lets callers cancel in-flight requests. */
export async function searchPlaces(
  query: string,
  opts: { lang?: string; signal?: AbortSignal; near?: { latitude: number; longitude: number } } = {},
): Promise<GeoPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  // No osm_tag filter -> Photon returns everything: POIs (shops, parks,
  // landmarks), streets and cities, ranked by importance + proximity.
  const params = new URLSearchParams({ q, limit: '10', lang: opts.lang ?? 'en' });
  if (opts.near) {
    params.set('lat', String(opts.near.latitude));
    params.set('lon', String(opts.near.longitude));
  }
  const res = await fetch(`${BASE}/api/?${params}`, { signal: opts.signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  return (data.features ?? []).map(toPlace);
}

/** Resolve a coordinate back into the nearest street + city. */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  opts: { lang?: string; signal?: AbortSignal } = {},
): Promise<GeoPlace | null> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    lang: opts.lang ?? 'en',
  });
  const res = await fetch(`${BASE}/reverse?${params}`, { signal: opts.signal });
  if (!res.ok) throw new Error(`Reverse geocode failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const first = data.features?.[0];
  if (!first) return null;
  // Keep the exact tapped coordinate; only borrow the address text.
  return { ...toPlace(first), latitude, longitude };
}
