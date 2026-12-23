import type { LngLatBounds } from '@yandex/ymaps3-types';
import type { MapViewport } from '@/api/search';

export function searchViewport([[west, y1], [east, y2]]: LngLatBounds, width: number): MapViewport | null {
  const south = Math.min(y1, y2);
  const north = Math.max(y1, y2);
  const span = east - west;
  if (![west, east, south, north, width].every(Number.isFinite) || width <= 0 ||
      west < -180 || east > 180 || span <= 0 || span > 60 ||
      south < -90 || north > 90 || south === north || north - south > 30) return null;

  // Search uses a 512 CSS pixel world at zoom 0. Derive its scale from the
  // unrotated viewport, independent of the SDK's native zoom and device DPI.
  const scale = Math.log2(width * 360 / (span * 512));
  const zoom = Math.min(22, Math.max(0, Math.floor(scale + 1e-6)));
  return { west, south, east, north, zoom };
}
