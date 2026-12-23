import { useEffect, useState } from 'react';
import { Dialog } from 'radix-ui';
import { MapPin, X } from 'lucide-react';
import MapCanvas from '@/components/MapCanvas';
import { useYandexMap } from '@/hooks/useYandexMap';
import type { SearchCenter } from '@/api/search';
import { Button } from '@/components/ui/button';

function PointMap({ center, onConfirm }: { center?: SearchCenter; onConfirm: (point: SearchCenter) => void }) {
  const [selected, setSelected] = useState(center);
  const canvas = useYandexMap({ center, onClick: setSelected });
  const { map } = canvas;

  useEffect(() => {
    if (selected) map?.setSelectedPoint(selected);
  }, [map, selected]);

  return (
    <div className="space-y-4">
      <MapCanvas {...canvas} title="Выбор центра поиска" className="h-[min(45vh,22rem)] min-h-48 w-full" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">{selected ? 'Точка выбрана' : 'Нажми на нужное место на карте'}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!map} onClick={() => {
            const point = map?.getCenter();
            if (point) setSelected(point);
          }}>Выбрать центр карты</Button>
          <Button type="button" disabled={!selected || !map} onClick={() => {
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
