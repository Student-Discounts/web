import type { LngLat, YMap, YMapMarker } from '@yandex/ymaps3-types';
import type { MapMarkers, SearchCenter } from '@/api/search';
import { fromLngLat, toLngLat } from '../coordinates';

export function createMarkers(sdk: typeof ymaps3, map: YMap, openPlace: (event: MouseEvent, href: string) => void) {
  const entries = new Map<string, { marker: YMapMarker; element: HTMLElement; point: LngLat }>();
  let selected: YMapMarker | undefined;

  function add(id: string, point: LngLat, element: HTMLElement) {
    const marker = new sdk.YMapMarker({ coordinates: point, blockEvents: true }, element);
    map.addChild(marker);
    entries.set(id, { marker, element, point });
  }

  function update({ places, clusters }: MapMarkers) {
    const remaining = new Set(entries.keys());
    for (const { placeId, longitude, latitude, name } of places) {
      const point: LngLat = [longitude, latitude];
      if (!fromLngLat(point)) continue;
      remaining.delete(placeId);
      const current = entries.get(placeId);
      if (current) {
        if (current.element.title !== name) {
          current.element.title = name;
          current.element.firstElementChild!.textContent = name;
        }
        if (current.point[0] !== longitude || current.point[1] !== latitude) {
          current.marker.update({ coordinates: point });
          current.point = point;
        }
        continue;
      }
      const link = document.createElement('a');
      const href = '/places/' + placeId;
      link.href = href;
      link.title = name;
      link.className = 'map-place-marker';
      const label = document.createElement('span');
      label.className = 'map-place-marker__label';
      label.textContent = name;
      link.append(label);
      link.addEventListener('click', (event) => openPlace(event, href));
      add(placeId, point, link);
    }

    for (const { longitude, latitude, count } of clusters) {
      const point: LngLat = [longitude, latitude];
      if (!fromLngLat(point)) continue;
      const id = 'cluster:' + point.join(':') + ':' + count;
      remaining.delete(id);
      if (entries.has(id)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'map-cluster-marker';
      button.textContent = String(count);
      button.setAttribute('aria-label', 'Мест в группе: ' + count + '. Приблизить карту');
      button.dataset.size = count >= 100 ? 'large' : count >= 10 ? 'medium' : 'small';
      button.addEventListener('click', () => {
        map.setLocation({ center: point, zoom: Math.min(map.zoom + 2, map.zoomRange.max), duration: 300 });
      });
      add(id, point, button);
    }
    for (const id of remaining) {
      map.removeChild(entries.get(id)!.marker);
      entries.delete(id);
    }
  }

  function select(center: SearchCenter) {
    const coordinates = toLngLat(center);
    if (!fromLngLat(coordinates)) return;
    if (selected) return selected.update({ coordinates });
    const pin = document.createElement('div');
    pin.className = 'map-selected-point';
    selected = new sdk.YMapMarker({ coordinates }, pin);
    map.addChild(selected);
  }

  return { update, select };
}
