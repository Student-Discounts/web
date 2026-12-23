import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchMapMarkers, type MapViewport, type SearchFilters } from '@/api/search';
import MapCanvas from '@/components/MapCanvas';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useYandexMap } from '@/hooks/useYandexMap';
import { query, useRead } from '@/lib/requests';

export default function PlaceMap({ filters, returnTo, revision }: { filters: SearchFilters; returnTo: string; revision: number }) {
  const navigate = useNavigate();
  const [viewport, setViewport] = useState<MapViewport | null>();
  const canvas = useYandexMap({
    onViewport: setViewport,
    onOpen(event, href) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void navigate(href, { state: { returnTo } });
    },
  });
  const { map } = canvas;
  const filterKey = query({ ...filters });
  const result = useRead(
    async (signal) => {
      if (!map || !viewport) return;
      const start = performance.now();
      try {
        return await searchMapMarkers(filters, viewport, signal);
      } finally {
        if (!signal.aborted) {
          performance.clearMeasures('maps.search');
          performance.measure('maps.search', { start });
        }
      }
    },
    map && viewport ? JSON.stringify([filterKey, viewport, revision]) : '',
  );
  const markers = result.data;

  // Keep the last result during a pan, but never show results for old filters.
  useEffect(() => {
    map?.setMarkers({ places: [], clusters: [] });
  }, [map, filterKey]);

  useEffect(() => {
    if (!viewport || result.error) map?.setMarkers({ places: [], clusters: [] });
    else if (markers) map?.setMarkers(markers);
  }, [map, viewport, markers, result.error]);

  return (
    <div className="min-w-0 space-y-3">
      <MapCanvas {...canvas} title="Карта найденных мест" className="h-[65dvh] min-h-80 w-full sm:h-[70dvh]" />
      {map && viewport && result.loading && (
        <p className="text-sm text-muted-foreground" role="status">Обновляем места…</p>
      )}
      {map && viewport === null && (
        <p className="text-sm text-muted-foreground" role="status">Приблизьте карту, чтобы увидеть места в этой области.</p>
      )}
      {map && result.error != null && (
        <Alert role="alert">
          <AlertDescription>
            <p>Не удалось загрузить места на карте.</p>
            <Button type="button" variant="outline" size="sm" onClick={result.reload}>Повторить загрузку точек</Button>
          </AlertDescription>
        </Alert>
      )}
      {markers && markers.places.length === 0 && markers.clusters.length === 0 && (
        <p className="text-sm text-muted-foreground" role="status">В видимой области нет подходящих мест.</p>
      )}
    </div>
  );
}
