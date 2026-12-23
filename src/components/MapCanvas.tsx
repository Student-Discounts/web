import { Minus, Plus } from 'lucide-react';
import type { useYandexMap } from '@/hooks/useYandexMap';
import { Button } from '@/components/ui/button';
import './PlaceMap.css';

type Props = ReturnType<typeof useYandexMap> & { title: string; className: string };

export default function MapCanvas({ container, map, error, tileError, retry, title, className }: Props) {
  return (
    <figure aria-label={title} className="relative isolate overflow-hidden rounded-xl border bg-muted">
      <div ref={container} className={error ? 'hidden' : `map-canvas ${className}`} />
      {error ? (
        <div role="alert" className="grid min-h-36 place-content-center justify-items-center gap-3 p-4 text-center text-sm">
          <p>{error} Места доступны в списке.</p>
          <Button variant="outline" type="button" onClick={retry}>Повторить загрузку карты</Button>
        </div>
      ) : map ? (
        <div className="map-zoom absolute top-1/2 right-3 z-20 grid -translate-y-1/2 gap-1">
          <Button variant="outline" size="icon" type="button" aria-label="Приблизить" onClick={() => map.zoomBy(1)}><Plus className="size-5" /></Button>
          <Button variant="outline" size="icon" type="button" aria-label="Отдалить" onClick={() => map.zoomBy(-1)}><Minus className="size-5" /></Button>
        </div>
      ) : (
        <p role="status" className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-sm">Загружаем карту…</p>
      )}
      {tileError && <figcaption role="alert" className="bg-background p-2 text-sm">Не удалось загрузить часть карты. Проверь подключение к интернету.</figcaption>}
    </figure>
  );
}
