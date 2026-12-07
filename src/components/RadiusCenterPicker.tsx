import { useEffect, useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import { MapPin, X } from 'lucide-react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { SearchCenter } from '@/api/search';
import { Button } from '@/components/ui/button';

setWorkerUrl(workerUrl);

function PointMap({ center, onConfirm }: { center?: SearchCenter; onConfirm: (point: SearchCenter) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [selected, setSelected] = useState(center);
  const [unavailable, setUnavailable] = useState(false);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let instance: MapLibreMap | undefined;
    try {
      const tileUrl = import.meta.env.VITE_MAP_TILE_URL?.trim();
      const attribution = import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim();
      const customTiles = tileUrl && attribution;
      instance = new MapLibreMap({
        container: container.current,
        center: center ? [center.lon, center.lat] : [30.3083, 59.9571],
        zoom: 12,
        maxZoom: 19,
        renderWorldCopies: false,
        locale: {
          'Map.Title': 'Выбор центра поиска',
          'NavigationControl.ZoomIn': 'Приблизить',
          'NavigationControl.ZoomOut': 'Отдалить',
        },
        style: {
          version: 8,
          sources: { streets: {
            type: 'raster',
            tiles: [customTiles ? tileUrl : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
            attribution: customTiles ? attribution : '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
          } },
          layers: [{ id: 'streets', type: 'raster', source: 'streets' }],
        },
      });
      instance.addControl(new NavigationControl({ showCompass: false }));
      instance.on('click', (event) => {
        setSelected({ lat: event.lngLat.lat, lon: event.lngLat.lng });
      });
      instance.on('error', () => setTileError(true));
      map.current = instance;
    } catch {
      instance?.remove();
      setUnavailable(true);
    }
    return () => {
      map.current = null;
      instance?.remove();
    };
  }, []);

  useEffect(() => {
    if (!map.current || !selected) return;
    const marker = new Marker({ color: '#7650bb' })
      .setLngLat([selected.lon, selected.lat])
      .addTo(map.current);
    return () => { marker.remove(); };
  }, [selected]);

  return (
    <div className="space-y-4">
      <div ref={container} className="h-[min(45vh,22rem)] min-h-48 w-full overflow-hidden rounded-xl border" />
      {unavailable && <p role="alert" className="text-sm text-destructive">Не удалось открыть карту. Попробуй закрыть окно и открыть его снова.</p>}
      {!unavailable && tileError && <p role="alert" className="text-sm text-destructive">Не удалось загрузить часть карты. Проверь подключение к интернету.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">{selected ? 'Точка выбрана' : 'Нажми на нужное место на карте'}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={unavailable} onClick={() => {
            const point = map.current?.getCenter();
            if (point) setSelected({ lat: point.lat, lon: point.lng });
          }}>Выбрать центр карты</Button>
          <Button type="button" disabled={!selected || unavailable} onClick={() => {
            if (selected) onConfirm(selected);
          }}>Использовать точку</Button>
        </div>
      </div>
    </div>
  );
}

export default function RadiusCenterPicker({ center, onSelect }: {
  center?: SearchCenter;
  onSelect: (point: SearchCenter) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="flex flex-wrap items-center gap-3">
        <Dialog.Trigger asChild>
          <Button type="button" variant="outline" size="sm"><MapPin aria-hidden="true" />{center ? 'Изменить точку' : 'Выбрать на карте'}</Button>
        </Dialog.Trigger>
        {center && <span className="text-xs text-muted-foreground">Центр поиска выбран</span>}
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl">
          <div className="space-y-1 pr-9">
            <Dialog.Title className="text-lg font-semibold">Откуда искать места?</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">Выбери точку. Радиус будет отсчитываться от неё.</Dialog.Description>
          </div>
          <Dialog.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Закрыть выбор точки" className="absolute top-3 right-3"><X aria-hidden="true" /></Button></Dialog.Close>
          <PointMap center={center} onConfirm={(point) => { onSelect(point); setOpen(false); }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
