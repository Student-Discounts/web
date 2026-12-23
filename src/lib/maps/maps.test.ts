import { describe, expect, it } from 'vitest';
import { fromLngLat, toLngLat } from './coordinates';
import { getYandexMapsUrl } from './links';
import { searchViewport } from './viewport';

describe('map coordinates', () => {
  it('keeps longitude first for markers and external links', () => {
    const point = { lat: 59.9571, lon: 30.3083 };
    expect(toLngLat(point)).toEqual([30.3083, 59.9571]);
    expect(fromLngLat(toLngLat(point))).toEqual(point);
    const url = new URL(getYandexMapsUrl(point));
    expect(url.origin).toBe('https://yandex.ru');
    expect(Object.fromEntries(url.searchParams)).toEqual({ ll: '30.3083,59.9571', pt: '30.3083,59.9571', z: '17' });
  });

  it('accepts zero and negative values and rejects out-of-range coordinates', () => {
    expect(fromLngLat([-12, 0])).toEqual({ lon: -12, lat: 0 });
    expect(fromLngLat([181, 0])).toBeUndefined();
    expect(fromLngLat([0, -91])).toBeUndefined();
    expect(fromLngLat([NaN, 0])).toBeUndefined();
  });
});

describe('Search viewport', () => {
  it('matches the Search clustering boundary for a 512-pixel world', () => {
    const span = 1230 * 360 / (512 * 2 ** 12);
    expect(searchViewport([[30, 60], [30 + span, 59]], 1230)).toEqual({
      west: 30, east: 30 + span, south: 59, north: 60, zoom: 12,
    });
    expect(searchViewport([[30, 59], [30 + span * 1.1, 60]], 1230)?.zoom).toBe(11);
    expect(searchViewport([[30, 59], [30 + span / 4, 60]], 1230)?.zoom).toBe(14);
  });
  it('accepts the maximum area and caps the zoom', () => {
    expect(searchViewport([[-30, -15], [30, 15]], 500)).not.toBeNull();
    expect(searchViewport([[0, 0], [1e-8, 1e-8]], 500)?.zoom).toBe(22);
  });
  it.each([
    [0, 0, 61, 1], [0, 0, 1, 31], [170, 0, -170, 1], [170, 0, 181, 1],
    [0, 0, 0, 1], [0, 0, 1, 0], [0, 89, 1, 91], [0, 0, NaN, 1],
  ])('rejects unsupported bounds %s %s %s %s', (w, s, e, n) => {
    expect(searchViewport([[w, s], [e, n]], 800)).toBeNull();
  });
});
