const point = { longitude: 30.3083, latitude: 59.9571 };

export const place = {
  ...point,
  placeId: '019a0000-0000-7000-8000-000000000001',
  name: 'Кофейня',
};

export const cluster = { ...point, count: 21 };

export const catalogPlace = {
  id: place.placeId,
  name: place.name,
  city: 'Санкт-Петербург',
  addressLine: 'Кронверкский пр., 49',
  category: { code: 'cafe', name: 'Кафе' },
  timezone: 'Europe/Moscow',
  location: { lat: point.latitude, lon: point.longitude },
  offers: [],
};
