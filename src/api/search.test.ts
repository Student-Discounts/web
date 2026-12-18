import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseRadiusFilters, searchMapMarkers, searchPlaces } from './search';

afterEach(() => vi.unstubAllGlobals());

describe('radius filters', () => {
  it('accepts zero coordinates', () => {
    expect(parseRadiusFilters(new URLSearchParams('lat=0&lon=0&radiusMeters=3000')))
      .toEqual({ lat: 0, lon: 0, radiusMeters: 3000 });
  });

  it.each([
    '',
    'lat=59&radiusMeters=3000',
    'lat=&lon=30&radiusMeters=3000',
    'lat=Infinity&lon=30&radiusMeters=3000',
    'lat=91&lon=30&radiusMeters=3000',
    'lat=59&lon=-181&radiusMeters=3000',
    'lat=59&lon=30&radiusMeters=0',
    'lat=59&lon=30&radiusMeters=50001',
    'lat=59&lon=30&radiusMeters=1.5',
  ])('ignores incomplete or invalid URL parameters %s', (query) => {
    expect(parseRadiusFilters(new URLSearchParams(query))).toEqual({});
  });

  it('sends radius parameters to the list endpoint and excludes them from the map endpoint', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
    vi.stubGlobal('fetch', fetcher);
    const filters = {
      q: '', city: '', categoryCode: '', discountType: '' as const,
      lat: 59.9386, lon: 30.3141, radiusMeters: 3000,
    };

    await searchPlaces(filters, 20, new AbortController().signal);
    const listUrl = new URL(String(fetcher.mock.calls[0][0]), 'http://localhost');
    expect(Object.fromEntries(listUrl.searchParams)).toMatchObject({
      lat: '59.9386', lon: '30.3141', radiusMeters: '3000', limit: '20', offset: '20',
    });

    await searchMapMarkers(filters, { west: 30, east: 31, south: 59, north: 60, zoom: 12 }, new AbortController().signal);
    const mapUrl = new URL(String(fetcher.mock.calls[1][0]), 'http://localhost');
    expect(mapUrl.searchParams.has('radiusMeters')).toBe(false);
    expect(mapUrl.searchParams.has('lat')).toBe(false);
    expect(mapUrl.searchParams.has('lon')).toBe(false);
  });
});
