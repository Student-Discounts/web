import type { LngLat } from '@yandex/ymaps3-types';
import type { SearchCenter } from '@/api/search';

export function fromLngLat([lon, lat]: Readonly<LngLat>): SearchCenter | undefined {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return;
  return { lat, lon };
}

export function toLngLat({ lon, lat }: SearchCenter): LngLat {
  return [lon, lat];
}
