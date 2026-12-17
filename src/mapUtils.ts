import type { ViewState } from '@maplibre/maplibre-react-native';

export const OPEN_MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

/**
 * Coerce a coordinate to a finite number. The API serialises decimal columns
 * (latitude/longitude) as strings, and a string reaching the native camera
 * crashes with "String cannot be cast to Double".
 */
export const toCoordinate = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const mapViewStateToRegion = (viewState: ViewState): MapRegion => {
  const [west, south, east, north] = viewState.bounds;

  return {
    latitude: toCoordinate(viewState.center[1]),
    longitude: toCoordinate(viewState.center[0]),
    latitudeDelta: Math.max(Math.abs(toCoordinate(north) - toCoordinate(south)), 0.001),
    longitudeDelta: Math.max(Math.abs(toCoordinate(east) - toCoordinate(west)), 0.001),
  };
};

export const mapRegionToZoom = (region: MapRegion) => {
  const span = Math.max(
    toCoordinate(region.latitudeDelta, 0.001),
    toCoordinate(region.longitudeDelta, 0.001),
    0.001,
  );
  return Math.log2(360 / span);
};
