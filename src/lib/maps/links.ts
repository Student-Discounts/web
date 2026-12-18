import type { SearchCenter } from '@/api/search';
import { toLngLat } from './coordinates';

export function getYandexMapsUrl(point: SearchCenter) {
  const coordinates = toLngLat(point).join(',');
  return 'https://yandex.ru/maps/?' + new URLSearchParams({ ll: coordinates, pt: coordinates, z: '17' });
}
