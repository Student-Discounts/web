import { resolve } from 'node:path';
import { catalogPlace, cluster, place } from '../fixtures/places';

type Options = {
  failFirstSdk?: boolean;
  failFirstSearch?: boolean;
  empty?: boolean;
};

// Counters belong to one scenario. CodeceptJS replaces the browser context between tests.
export async function mockMapRoutes(I: CodeceptJS.I, options: Options = {}) {
  const traffic = { sdkLoads: 0, map: [] as URLSearchParams[], list: [] as URLSearchParams[] };
  await I.mockRoute('https://api-maps.yandex.ru/v3/**', route => {
    traffic.sdkLoads++;
    if (options.failFirstSdk && traffic.sdkLoads === 1) return route.abort();
    return route.fulfill({ path: resolve('e2e/fixtures/yandex-sdk.js'), contentType: 'application/javascript' });
  });
  await I.mockRoute(/\/api\/v1\/search\/places(?:\?|$)/, route => {
    traffic.list.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: [] });
  });
  await I.mockRoute('**/api/v1/search/places/map?*', route => {
    const params = new URL(route.request().url()).searchParams;
    traffic.map.push(params);
    if (options.failFirstSearch && traffic.map.length === 1) return route.fulfill({ status: 503, json: {} });
    const grouped = params.get('zoom') === '12';
    return route.fulfill({ json: {
      places: options.empty || grouped ? [] : [place],
      clusters: options.empty || !grouped ? [] : [cluster],
    } });
  });
  await I.mockRoute('**/api/v1/catalog/places/' + place.placeId, route => route.fulfill({ json: catalogPlace }));
  return traffic;
}
