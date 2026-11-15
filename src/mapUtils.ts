import type { ViewState } from '@maplibre/maplibre-react-native';

export const OPEN_MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

export const mapViewStateToRegion = (viewState: ViewState): MapRegion => {
  const [west, south, east, north] = viewState.bounds;

  return {
    latitude: viewState.center[1],
    longitude: viewState.center[0],
    latitudeDelta: Math.max(Math.abs(north - south), 0.001),
    longitudeDelta: Math.max(Math.abs(east - west), 0.001),
  };
};

export const mapRegionToZoom = (region: MapRegion) =>
  Math.log2(
    360 / Math.max(region.latitudeDelta, region.longitudeDelta, 0.001),
  );
