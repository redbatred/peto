/**
 * MapLibre style for the in-app map, served by OpenFreeMap (free, no API key,
 * no usage limits, CC-licensed OpenStreetMap data).
 *
 * We use OpenFreeMap's complete, professionally designed styles rather than a
 * hand-rolled one: they include street names, neighbourhood + POI labels, place
 * icons (sprites) and glyphs, so the map is actually readable and informative.
 * `positron` (light) and `dark` are a matched pair, clean and modern, that sit
 * well behind the app's UI in either theme.
 *
 * Docs: https://openfreemap.org
 */

const STYLE_URL: Record<'light' | 'dark', string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

/** The MapLibre style URL for the given theme mode. */
export function mapStyle(mode: 'light' | 'dark'): string {
  return STYLE_URL[mode];
}

export type PetoMapStyle = string;
