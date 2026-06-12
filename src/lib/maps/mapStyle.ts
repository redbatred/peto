/**
 * MapLibre style for the in-app map, served by OpenFreeMap (free, no API key,
 * CC-licensed OpenStreetMap data).
 *
 * We start from OpenFreeMap's complete `positron` (light) / `dark` styles -
 * which already give street names, place labels, sprites and glyphs - then patch
 * them at runtime:
 *   1. add POI name labels (shops, cafes, clinics…) — the base styles don't draw
 *      the `poi` source-layer, so without this you only see streets, not places;
 *   2. lighten the very dark `dark` base so the night map isn't near-black.
 *
 * Docs: https://openfreemap.org
 */

const BASE_URL: Record<'light' | 'dark', string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

// Patched styles are cached so each map open after the first is instant.
const cache: Record<string, object | string> = {};

interface AnyStyle {
  sources?: Record<string, { type?: string }>;
  layers?: Array<Record<string, unknown>>;
}

/** The id of the style's vector source (e.g. "openmaptiles"). */
function vectorSourceId(style: AnyStyle): string | undefined {
  const sources = style.sources ?? {};
  return Object.keys(sources).find((k) => sources[k]?.type === 'vector');
}

/** A text-font the style's glyphs already serve, so labels render reliably. */
function styleFont(style: AnyStyle): string[] {
  const sym = (style.layers ?? []).find(
    (l) => l.type === 'symbol' && (l.layout as Record<string, unknown> | undefined)?.['text-font'],
  );
  const font = sym && (sym.layout as Record<string, unknown>)['text-font'];
  return Array.isArray(font) ? (font as string[]) : ['Noto Sans Regular'];
}

// Google-Maps-style icon picked from the POI's class (subclass for a couple of
// cases). The `ofm` sprite shipped by positron/dark provides these icons.
const POI_ICON = [
  'match',
  ['get', 'subclass'],
  ['florist', 'furniture'],
  ['get', 'subclass'],
  ['get', 'class'],
];

/**
 * Append rank-tiered POI label layers (name + icon) to the style. OpenMapTiles
 * ranks POIs by prominence (1 = most prominent); we reveal them in tiers as the
 * user zooms in, so only a few important places show when zoomed out and more
 * appear the closer you get. MapLibre's label collision then keeps it tidy.
 * Mirrors OpenFreeMap "liberty"'s POI tiering.
 */
function addPoiLabels(style: AnyStyle, mode: 'light' | 'dark') {
  const src = vectorSourceId(style);
  if (!src || !style.layers) return;
  const textColor = mode === 'dark' ? '#CFD8E8' : '#566377';
  const halo = mode === 'dark' ? '#10141C' : '#FFFFFF';
  const font = styleFont(style);

  const tier = (
    id: string,
    minzoom: number,
    rankMin: number,
    rankMax: number | null,
  ): Record<string, unknown> => {
    const rankFilter: unknown[] =
      rankMax == null
        ? ['>=', ['get', 'rank'], rankMin]
        : ['all', ['>=', ['get', 'rank'], rankMin], ['<', ['get', 'rank'], rankMax]];
    return {
      id,
      type: 'symbol',
      source: src,
      'source-layer': 'poi',
      minzoom,
      filter: ['all', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], rankFilter],
      layout: {
        'icon-image': POI_ICON,
        'icon-size': 0.9,
        'icon-optional': true,
        'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
        'text-font': font,
        'text-anchor': 'top',
        'text-offset': [0, 0.55],
        'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 18, 13],
        'text-max-width': 9,
        'text-optional': true,
      },
      paint: {
        'text-color': textColor,
        'text-halo-color': halo,
        'text-halo-width': 1.1,
        'text-halo-blur': 0.4,
      },
    };
  };

  // Most prominent first (low rank, lower zoom); fill in the rest as you zoom in.
  style.layers.push(tier('peto-poi-r1', 15, 1, 7));
  style.layers.push(tier('peto-poi-r7', 16, 7, 20));
  style.layers.push(tier('peto-poi-r20', 17, 20, null));
}

/** Lift the near-black `dark` base to a softer slate so it's not too dark. */
function lightenDark(style: AnyStyle) {
  const set = (id: string, key: string, color: string) => {
    const l = (style.layers ?? []).find((x) => x.id === id);
    if (l) {
      l.paint = { ...(l.paint as object), [key]: color };
    }
  };
  set('background', 'background-color', '#181C25');
  set('water', 'fill-color', '#28303C');
  set('building', 'fill-color', '#222A35');
  set('landuse_residential', 'fill-color', '#161A22');
  set('landcover_wood', 'fill-color', '#1D2620');
  set('landuse_park', 'fill-color', '#1D2620');
}

/**
 * Fetch the base OpenFreeMap style and apply our patches. Resolves to a full
 * style object. Falls back to the plain style URL (handled by the caller) if the
 * fetch fails, so the map still renders.
 */
export async function loadMapStyle(mode: 'light' | 'dark'): Promise<object | string> {
  if (cache[mode]) return cache[mode];
  const res = await fetch(BASE_URL[mode]);
  if (!res.ok) throw new Error(`map style ${res.status}`);
  const style = (await res.json()) as AnyStyle;
  if (mode === 'dark') lightenDark(style);
  addPoiLabels(style, mode);
  cache[mode] = style as object;
  return cache[mode];
}

/** The plain (unpatched) style URL, used as a fallback if the fetch fails. */
export function mapStyleUrl(mode: 'light' | 'dark'): string {
  return BASE_URL[mode];
}

export type PetoMapStyle = object | string;
