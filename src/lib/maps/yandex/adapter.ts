import type { MapViewport, SearchCenter } from '@/api/search';
import { fromLngLat, toLngLat } from '../coordinates';
import { searchViewport } from '../viewport';
import { createMarkers } from './markers';

const defaultCenter = { lat: 59.9571, lon: 30.3083 };

export interface MapOptions {
  center?: SearchCenter;
  onClick?: (point: SearchCenter) => void;
  onViewport?: (bounds: MapViewport | null) => void;
  onOpen?: (event: MouseEvent, href: string) => void;
  onTileError: (error: boolean) => void;
}

export function createMap(sdk: typeof ymaps3, container: HTMLElement, options: MapOptions) {
  const center = options.center ?? defaultCenter;
  const map = new sdk.YMap(container, {
    location: { center: toLngLat(center), zoom: 13 },
    mode: 'auto',
    behaviors: ['drag', 'pinchZoom', 'scrollZoom', 'dblClick', 'oneFingerZoom'],
  });
  let viewportTimer: number | undefined;
  let tileTimer: number | undefined;
  let disposed = false;
  let previous: string | undefined;

  function publish() {
    if (disposed || !options.onViewport || !container.clientWidth || !container.clientHeight) return;
    const viewport = searchViewport(map.bounds, container.clientWidth);
    const key = JSON.stringify(viewport);
    if (key === previous) return;
    previous = key;
    const extra = Math.min(6, Math.max(0, (viewport?.zoom ?? 12) - 12));
    container.style.setProperty('--map-label-max-width', (180 + 24 * extra) + 'px');
    options.onViewport(viewport);
  }
  function schedule() {
    window.clearTimeout(viewportTimer);
    if (options.onViewport && !disposed) viewportTimer = window.setTimeout(publish, 250);
  }
  function destroy() {
    disposed = true;
    window.clearTimeout(viewportTimer);
    window.clearTimeout(tileTimer);
    map.destroy();
  }

  try {
    map.addChild(new sdk.YMapDefaultSchemeLayer({}));
    map.addChild(new sdk.YMapDefaultFeaturesLayer({}));
    const markers = createMarkers(sdk, map, (event, href) => options.onOpen?.(event, href));
    map.addChild(new sdk.YMapListener({
      onUpdate: ({ mapInAction }) => {
        if (mapInAction) window.clearTimeout(viewportTimer);
        else schedule();
      },
      onActionStart: () => window.clearTimeout(viewportTimer),
      onActionEnd: schedule,
      onResize: schedule,
      onClick: (_, event) => {
        const point = fromLngLat(event.coordinates);
        if (point) options.onClick?.(point);
      },
      onStateChanged: (state) => {
        if (disposed) return;
        const layer = state.getLayerState(sdk.YMapDefaultSchemeLayer.defaultProps.source + ':ground', 'tile');
        if (!layer || !layer.tilesTotal) return;
        if (layer.tilesReady >= layer.tilesTotal) {
          window.clearTimeout(tileTimer);
          tileTimer = undefined;
          options.onTileError(false);
        } else if (tileTimer === undefined) {
          tileTimer = window.setTimeout(() => options.onTileError(true), 10_000);
        }
      },
    }));
    publish();
    return {
      getCenter: () => fromLngLat(map.center),
      setMarkers: markers.update,
      setSelectedPoint: markers.select,
      zoomBy: (delta: number) => {
        const { min, max } = map.zoomRange;
        map.setLocation({ zoom: Math.min(max, Math.max(min, map.zoom + delta)), duration: 250 });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}

export type MapAdapter = ReturnType<typeof createMap>;
