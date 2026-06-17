import type { Coords } from './useCurrentLocation';

/** Geographic bounding box of the visible map (GeoJSON order). */
export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** The map's visible region after a pan/zoom settles. */
export interface MapRegion {
  center: Coords;
  bounds: MapBounds;
}
