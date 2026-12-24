import type { CatalogOffer, DiscountType } from '@/api/catalog';
import { publicApi } from '@/api/http';
import { pageSize, query } from '@/lib/requests';
import { trackedOnSuccess } from '@/antifraud/activity';

interface SearchOffer extends Pick<CatalogOffer, 'discountType' | 'discountValue' | 'lastVerifiedAt' | 'validFrom' | 'validUntil'> {
  offerId: string;
  schedule: { daysOfWeek: number[]; intervals: { timeFrom: string; timeUntil: string }[] }[];
}

export interface SearchPlace {
  placeId: string;
  name: string;
  city: string;
  addressLine: string;
  categoryCode: string;
  categoryName: string;
  offers: SearchOffer[];
}

export interface SearchFilters {
  q: string;
  city: string;
  categoryCode: string;
  discountType: DiscountType | '';
  lat?: number;
  lon?: number;
  radiusMeters?: number;
}

export interface SearchCenter {
  lat: number;
  lon: number;
}

export function parseRadiusFilters(params: URLSearchParams): Pick<SearchFilters, 'lat' | 'lon' | 'radiusMeters'> {
  const values = ['lat', 'lon', 'radiusMeters'].map((key) => params.get(key));
  if (values.some((value) => value === null || value.trim() === '')) return {};
  const [lat, lon, radiusMeters] = values.map(Number);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90
      || !Number.isFinite(lon) || lon < -180 || lon > 180
      || !Number.isInteger(radiusMeters) || radiusMeters < 1 || radiusMeters > 50_000) return {};
  return { lat, lon, radiusMeters };
}

export interface MapViewport {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
}

export interface MapMarkers {
  places: { placeId: string; name: string; latitude: number; longitude: number }[];
  clusters: { latitude: number; longitude: number; count: number }[];
}

function filterParams(filters: SearchFilters) {
  return {
    q: filters.q.trim() || undefined,
    city: filters.city.trim() || undefined,
    categoryCode: filters.categoryCode.trim() || undefined,
    discountType: filters.discountType || undefined,
  };
}

export function searchPlaces(filters: SearchFilters, offset: number, signal?: AbortSignal): Promise<SearchPlace[]> {
  const params = query({
    ...filterParams(filters),
    lat: filters.lat,
    lon: filters.lon,
    radiusMeters: filters.radiusMeters,
    limit: pageSize,
    offset,
  });
  return trackedOnSuccess('SEARCH', publicApi<SearchPlace[]>('GET', `/api/v1/search/places${params}`, undefined, { signal }));
}

export function searchMapMarkers(filters: SearchFilters, viewport: MapViewport, signal?: AbortSignal): Promise<MapMarkers> {
  const params = query({ ...filterParams(filters), ...viewport, markerLimit: 200 });
  return trackedOnSuccess('MAP_MOVE', publicApi<MapMarkers>('GET', `/api/v1/search/places/map${params}`, undefined, { signal }));
}
