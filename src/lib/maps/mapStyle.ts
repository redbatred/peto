/**
 * A compact, on-brand MapLibre style built on OpenFreeMap's free vector tiles
 * (no API key, no usage limits). We hand-pick a minimal set of OpenMapTiles
 * layers and recolor them to match the Peto light / dark themes, so the map
 * feels like part of the app rather than a generic Google/Apple map.
 *
 * Tiles + glyphs: https://openfreemap.org  (public, free, CC-licensed data)
 */

const TILES = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

interface Palette {
  background: string;
  water: string;
  green: string;
  road: string;
  roadCasing: string;
  building: string;
  label: string;
  labelHalo: string;
}

const LIGHT: Palette = {
  background: '#EEF3F7',
  water: '#BFE3DF',
  green: '#D8EFDD',
  road: '#FFFFFF',
  roadCasing: '#E1E8EF',
  building: '#E4EBF1',
  label: '#5A6B82',
  labelHalo: '#FFFFFF',
};

const DARK: Palette = {
  background: '#0A1626',
  water: '#0E2336',
  green: '#112A2A',
  road: '#1B2D45',
  roadCasing: '#0E1B2C',
  building: '#122339',
  label: '#9FB1CC',
  labelHalo: '#06111F',
};

/** Build the full MapLibre style object for a theme mode. */
export function mapStyle(mode: 'light' | 'dark') {
  const c = mode === 'dark' ? DARK : LIGHT;
  return {
    version: 8 as const,
    glyphs: GLYPHS,
    sources: {
      openmaptiles: { type: 'vector' as const, url: TILES },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': c.background } },
      {
        id: 'green',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['in', 'class', 'wood', 'grass', 'park'],
        paint: { 'fill-color': c.green, 'fill-opacity': 0.7 },
      },
      {
        id: 'park',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: { 'fill-color': c.green, 'fill-opacity': 0.55 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: { 'fill-color': c.water },
      },
      {
        id: 'building',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-color': c.building,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 15, 0.85],
        },
      },
      {
        id: 'road-casing',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': c.roadCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 16, 9],
        },
      },
      {
        id: 'road',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': c.road,
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 16, 6],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 12, 1],
        },
      },
      {
        id: 'place-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        filter: ['in', 'class', 'city', 'town', 'village', 'suburb'],
        layout: {
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 12, 15],
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.label,
          'text-halo-color': c.labelHalo,
          'text-halo-width': 1.4,
        },
      },
    ],
  };
}

export type PetoMapStyle = ReturnType<typeof mapStyle>;
