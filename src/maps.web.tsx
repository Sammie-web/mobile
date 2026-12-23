import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import type {
  CameraRef,
  ViewState,
  ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import type * as NativeMaps from '@maplibre/maplibre-react-native';

export type { CameraRef, ViewState, ViewStateChangeEvent };

const MapContext = createContext<maplibregl.Map | null>(null);
maplibregl.setWorkerUrl('/maplibre-worker.mjs');

type MapProps = {
  children?: ReactNode;
  mapStyle: string;
  style?: unknown;
  accessibilityLabel?: string;
  onRegionDidChange?: (event: { nativeEvent: ViewStateChangeEvent }) => void;
  onPress?: (event: { nativeEvent: { lngLat: [number, number] } }) => void;
};

const WebMap = ({ children, mapStyle, style, accessibilityLabel, onRegionDidChange, onPress }: MapProps) => {
  const container = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onRegionDidChange, onPress });
  useEffect(() => {
    callbacks.current = { onRegionDidChange, onPress };
  }, [onRegionDidChange, onPress]);
  const [map, setMap] = useState<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const instance = new maplibregl.Map({
      container: container.current,
      style: mapStyle,
      center: [5.6037, 6.335],
      zoom: 12,
      attributionControl: {},
    });
    let interaction = false;
    instance.on('movestart', (event) => {
      interaction = Boolean(event.originalEvent);
    });
    instance.on('moveend', () => {
      const center = instance.getCenter();
      const bounds = instance.getBounds();
      callbacks.current.onRegionDidChange?.({
        nativeEvent: {
          center: [center.lng, center.lat],
          bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
          zoom: instance.getZoom(),
          bearing: instance.getBearing(),
          pitch: instance.getPitch(),
          animated: false,
          userInteraction: interaction,
        },
      });
    });
    instance.on('click', (event) => {
      callbacks.current.onPress?.({ nativeEvent: { lngLat: [event.lngLat.lng, event.lngLat.lat] } });
    });
    setMap(instance);
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
    };
  }, [mapStyle]);

  return (
    <MapContext.Provider value={map}>
      <div
        ref={container}
        role="region"
        aria-label={accessibilityLabel}
        style={style as React.CSSProperties}
      />
      {map ? children : null}
    </MapContext.Provider>
  );
};

const WebCamera = forwardRef<CameraRef, { initialViewState?: { center?: [number, number]; zoom?: number } }>(
  ({ initialViewState }, ref) => {
    const map = useContext(MapContext);
    useEffect(() => {
      if (map && initialViewState?.center) {
        map.jumpTo({ center: initialViewState.center, zoom: initialViewState.zoom });
      }
      // The initial camera position is applied once per map.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map]);
    useImperativeHandle(ref, () => ({
      easeTo: (options) => {
        if (options.center) map?.easeTo({
          center: options.center as [number, number],
          zoom: options.zoom,
          duration: options.duration,
        });
      },
    }) as CameraRef, [map]);
    return null;
  },
);
WebCamera.displayName = 'WebCamera';

const WebMarker = ({ lngLat, children, onPress }: {
  lngLat: [number, number];
  children?: ReactNode;
  onPress?: () => void;
}) => {
  const map = useContext(MapContext);
  const [element] = useState(() => document.createElement('div'));
  useEffect(() => {
    if (!map) return;
    const marker = new maplibregl.Marker({ element }).setLngLat(lngLat).addTo(map);
    return () => { marker.remove(); };
  }, [map, element, lngLat[0], lngLat[1]]);
  return createPortal(<div onClick={(event) => { event.stopPropagation(); onPress?.(); }}>{children}</div>, element);
};

// Browser location is requested explicitly through the app's location controls.
const WebUserLocation = () => null;

export const Map = WebMap as unknown as typeof NativeMaps.Map;
export const Camera = WebCamera as unknown as typeof NativeMaps.Camera;
export const Marker = WebMarker as unknown as typeof NativeMaps.Marker;
export const UserLocation = WebUserLocation as unknown as typeof NativeMaps.UserLocation;
