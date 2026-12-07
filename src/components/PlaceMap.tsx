import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MapPinOff } from 'lucide-react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './PlaceMap.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useNavigate } from 'react-router-dom';
import { searchMapMarkers, type MapViewport, type SearchFilters } from '@/api/search';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { query, useRead } from '@/lib/requests';

setWorkerUrl(workerUrl);

const customUrl: string | undefined = import.meta.env.VITE_MAP_TILE_URL?.trim();
const customAttribution: string | undefined = import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim();
const customTiles = customUrl && customAttribution ? { url: customUrl, attribution: customAttribution } : null;
const tileUrl = customTiles?.url ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function readViewport(map: MapLibreMap): MapViewport | null {
  const bounds = map.getBounds();
  const west = Math.max(bounds.getWest(), -180);
  const east = Math.min(bounds.getEast(), 180);
  const south = Math.max(bounds.getSouth(), -90);
  const north = Math.min(bounds.getNorth(), 90);

  if (west >= east || south >= north || east - west > 60 || north - south > 30) return null;

  return { west, south, east, north, zoom: Math.floor(map.getZoom()) };
}

export default function PlaceMap({ filters, returnTo, revision }: { filters: SearchFilters; returnTo: string; revision: number }) {
  const navigate = useNavigate();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const placeMarkers = useRef(new Map<string, { marker: Marker; label: HTMLSpanElement }>());
  const clusterMarkers = useRef(new Map<string, Marker>());
  const [unavailable, setUnavailable] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>();
  const result = useRead(
    (signal) => viewport ? searchMapMarkers(filters, viewport, signal) : Promise.resolve(undefined),
    viewport ? `${query({ ...filters, ...viewport })}|${revision}` : '',
  );
  const markers = result.data;
  const openPlace = useEffectEvent((event: MouseEvent, href: string) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void navigate(href, { state: { returnTo } });
  });

  useEffect(() => {
    if (!container.current) return;
    let instance: MapLibreMap | undefined;
    const onError = () => setMapError(true);
    const updateViewport = () => {
      if (!instance) return;
      const labelWidth = 180 + Math.min(6, Math.max(0, instance.getZoom() - 12)) * 24;
      container.current?.style.setProperty('--map-label-max-width', `${labelWidth}px`);
      setViewport(readViewport(instance));
    };
    try {
      instance = new MapLibreMap({
        container: container.current,
        center: [30.3083, 59.9571],
        zoom: 12,
        maxZoom: 22,
        renderWorldCopies: false,
        attributionControl: false,
        scrollZoom: true,
        locale: {
          'Map.Title': 'Карта найденных мест',
          'NavigationControl.ZoomIn': 'Приблизить',
          'NavigationControl.ZoomOut': 'Отдалить',
        },
        style: {
          version: 8,
          sources: { streets: { type: 'raster', tiles: [tileUrl], tileSize: 256, scheme: 'xyz', maxzoom: 19 } },
          layers: [{ id: 'streets', type: 'raster', source: 'streets' }],
        },
      });
      instance.on('error', onError);
      instance.on('moveend', updateViewport);
      instance.on('resize', updateViewport);
      instance.addControl(new NavigationControl({ showCompass: false }));
      map.current = instance;
      updateViewport();
    } catch {
      instance?.off('error', onError);
      instance?.remove();
      setUnavailable(true);
      return;
    }

    return () => {
      map.current = null;
      instance.off('error', onError);
      instance.off('moveend', updateViewport);
      instance.off('resize', updateViewport);
      instance.remove();
      placeMarkers.current.clear();
      clusterMarkers.current.clear();
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || (!markers && viewport !== null)) return;

    // Keep the displayed markers while the next viewport is loading.
    const places = viewport === null ? [] : markers!.places;
    const clusters = viewport === null ? [] : markers!.clusters;
    const visiblePlaces = new Set(places.map((point) => point.placeId));
    for (const point of places) {
      let existing = placeMarkers.current.get(point.placeId);
      if (!existing) {
        const href = `/places/${point.placeId}`;
        const element = document.createElement('a');
        element.href = href;
        element.className = 'map-place-marker';
        const label = document.createElement('span');
        label.className = 'map-place-marker__label';
        element.append(label);
        element.addEventListener('click', (event) => openPlace(event, href));
        const marker = new Marker({ element, anchor: 'bottom' })
          .setLngLat([point.longitude, point.latitude])
          .addTo(instance);
        existing = { marker, label };
        placeMarkers.current.set(point.placeId, existing);
      }
      existing.label.textContent = point.name;
      existing.marker.getElement().title = point.name;
      existing.marker.setLngLat([point.longitude, point.latitude]);
    }

    const visibleClusters = new Set<string>();
    for (const cluster of clusters) {
      const key = `${cluster.longitude}:${cluster.latitude}:${cluster.count}`;
      visibleClusters.add(key);
      if (clusterMarkers.current.has(key)) continue;
      const coordinates: [number, number] = [cluster.longitude, cluster.latitude];
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = String(cluster.count);
      element.setAttribute('aria-label', `Мест в группе: ${cluster.count}. Приблизить карту`);
      element.className = 'map-cluster-marker';
      element.dataset.size = cluster.count >= 100 ? 'large' : cluster.count >= 10 ? 'medium' : 'small';
      element.addEventListener('click', () => {
        instance.easeTo({ center: coordinates, zoom: Math.min(instance.getZoom() + 2, instance.getMaxZoom()) });
      });
      const marker = new Marker({ element }).setLngLat(coordinates).addTo(instance);
      clusterMarkers.current.set(key, marker);
    }

    for (const [id, entry] of placeMarkers.current) {
      if (!visiblePlaces.has(id)) {
        entry.marker.remove();
        placeMarkers.current.delete(id);
      }
    }
    for (const [key, marker] of clusterMarkers.current) {
      if (!visibleClusters.has(key)) {
        marker.remove();
        clusterMarkers.current.delete(key);
      }
    }
  }, [markers, viewport]);

  return (
    <div className="min-w-0 space-y-3">
      <figure aria-label="Карта найденных мест" className="relative overflow-hidden rounded-xl border bg-muted">
        <div ref={container} className={unavailable ? 'hidden' : 'h-[65dvh] min-h-80 w-full sm:h-[70dvh]'} />
        {!unavailable && viewport && result.loading && (
          <p className="pointer-events-none absolute top-3 left-3 z-20 rounded-full bg-background/90 px-3 py-1 text-xs text-foreground shadow-sm" role="status">
            Обновляем места…
          </p>
        )}
        {unavailable && (
          <div className="grid min-h-36 place-content-center justify-items-center gap-2 px-4 pt-3 pb-10 text-center text-sm text-muted-foreground" role="alert">
            <MapPinOff className="size-6" aria-hidden="true" />
            <p>Не удалось открыть карту. Места доступны в списке.</p>
          </div>
        )}
        <figcaption className="pointer-events-none absolute inset-x-2 bottom-2 z-20 text-right text-xs">
          <span className="pointer-events-auto inline-block max-w-full rounded-md border bg-background px-2 py-1 text-foreground shadow-sm [overflow-wrap:anywhere]">
            {customTiles ? customTiles.attribution : (
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="rounded-sm underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                © OpenStreetMap contributors
              </a>
            )}
          </span>
        </figcaption>
      </figure>
      {!unavailable && mapError && (
        <Alert role="alert"><AlertDescription>Не удалось загрузить фрагменты карты. Вы можете открыть места из списка.</AlertDescription></Alert>
      )}
      {!unavailable && viewport === null && (
        <p className="text-sm text-muted-foreground" role="status">Приблизьте карту, чтобы увидеть места в этой области.</p>
      )}
      {!unavailable && result.error != null && (
        <Alert role="alert">
          <AlertDescription>
            <p>Не удалось загрузить места на карте.</p>
            <Button type="button" variant="outline" size="sm" onClick={result.reload}>Повторить загрузку точек</Button>
          </AlertDescription>
        </Alert>
      )}
      {!unavailable && markers && markers.places.length === 0 && markers.clusters.length === 0 && (
        <p className="text-sm text-muted-foreground" role="status">В видимой области нет подходящих мест.</p>
      )}
    </div>
  );
}
