import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createMap, type MapAdapter, type MapOptions } from '@/lib/maps/yandex/adapter';
import { loadMaps } from '@/lib/maps/yandex/loader';

export function useYandexMap(options: Omit<MapOptions, 'onTileError'>) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapAdapter>();
  const [error, setError] = useState('');
  const [tileError, setTileError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const open = useEffectEvent((event: MouseEvent, href: string) => options.onOpen?.(event, href));
  const init = useEffectEvent((sdk: typeof ymaps3, element: HTMLElement) =>
    createMap(sdk, element, { ...options, onOpen: open, onTileError: setTileError }));

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let disposed = false;
    let instance: MapAdapter | undefined;
    const start = performance.now();
    loadMaps().then((sdk) => {
      if (disposed) return;
      instance = init(sdk, element);
      setMap(instance);
      performance.clearMeasures('maps.initialize');
      performance.measure('maps.initialize', { start });
    }).catch((reason: unknown) => {
      if (disposed) return;
      const missing = reason instanceof Error && reason.message === 'missing-key';
      setError(missing ? 'Карта не настроена. Отсутствует ключ Яндекс Карт.' : 'Не удалось открыть Яндекс Карты.');
      console.warn('Ошибка инициализации карты', missing ? 'missing-key' : 'sdk');
    });
    return () => {
      disposed = true;
      instance?.destroy();
    };
  }, [attempt]);

  function retry() {
    setMap(undefined);
    setTileError(false);
    setError('');
    setAttempt((value) => value + 1);
  }

  return { container, map, error, tileError, retry };
}
