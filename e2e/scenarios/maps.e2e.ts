import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { cluster, place } from '../fixtures/places';
import { mockMapRoutes } from '../support/mapRoutes';

Feature('Поиск скидок на карте');

Scenario('Из кластера в карточку и обратно с выбранной категорией', async ({ I, searchPage, resultsMap, placePage }) => {
  const traffic = await mockMapRoutes(I);
  await searchPage.openMap();
  await resultsMap.expandCluster(cluster.count);
  await resultsMap.expectPlace(place.name);
  deepStrictEqual(traffic.map.map(params => params.get('zoom')), ['12', '14']);
  strictEqual(traffic.map[0].get('markerLimit'), '200');

  await searchPage.filterByCategory('cafe');
  await resultsMap.openPlace(place.name);
  strictEqual(traffic.map.at(-1)?.get('categoryCode'), 'cafe');
  await placePage.expectPlace(place.name, place.longitude, place.latitude);
  await placePage.backToResults();
  await resultsMap.expectCluster(cluster.count);
  strictEqual(traffic.map.at(-1)?.get('categoryCode'), 'cafe');
  strictEqual(traffic.sdkLoads, 1);
});

Scenario('На мобильном экране карта загружается по запросу и сохраняет выбранную точку', async ({ I, searchPage, radiusPicker }) => {
  const traffic = await mockMapRoutes(I);
  await I.resizeWindow(390, 844);
  await searchPage.openList();
  strictEqual(traffic.sdkLoads, 0);

  await searchPage.chooseRadiusCenter();
  await radiusPicker.selectCenter();
  await radiusPicker.expectPoint(place.longitude, place.latitude);
  await radiusPicker.selectPoint();
  await radiusPicker.expectPoint(30.4, 59.9);
  await radiusPicker.confirm();
  await searchPage.submit();
  await searchPage.expectRadius(59.9, 30.4, 3000);

  await searchPage.changeRadiusCenter();
  await radiusPicker.expectPoint(30.4, 59.9);
  strictEqual(traffic.list.at(-1)?.get('radiusMeters'), '3000');
  strictEqual(traffic.sdkLoads, 1);
});

Scenario('Отмена изменения центра сохраняет подтверждённую точку', async ({ I, searchPage, radiusPicker }) => {
  await mockMapRoutes(I);
  await searchPage.openList();
  await searchPage.chooseRadiusCenter();
  await radiusPicker.selectCenter();
  await radiusPicker.confirm();

  await searchPage.changeRadiusCenter();
  await radiusPicker.selectPoint();
  await radiusPicker.expectPoint(30.4, 59.9);
  await radiusPicker.cancel();

  await searchPage.changeRadiusCenter();
  await radiusPicker.expectPoint(place.longitude, place.latitude);
});

Scenario('Ошибки SDK и поиска можно исправить по отдельности', async ({ I, searchPage, resultsMap }) => {
  const traffic = await mockMapRoutes(I, { failFirstSdk: true, failFirstSearch: true, empty: true });
  await searchPage.openMap();
  await resultsMap.retrySdkLoad();
  await resultsMap.retrySearch();
  await resultsMap.expectEmpty();
  strictEqual(traffic.sdkLoads, 2);
  strictEqual(traffic.map.length, 2);
  await searchPage.showList();
});
