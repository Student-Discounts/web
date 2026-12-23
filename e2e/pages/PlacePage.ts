import { inject, locate } from 'codeceptjs';
import { ok, strictEqual } from 'node:assert/strict';

export default class PlacePage {
  private get I() { return inject().I; }

  async expectPlace(name: string, longitude: number, latitude: number) {
    await this.I.waitForText(name, 5, 'h1');
    const link = locate('a').withText('Открыть в Яндекс Картах');
    await this.I.waitForVisible(link);
    const href = await this.I.grabAttributeFrom(link, 'href');
    ok(href);
    const { origin, searchParams } = new URL(href);
    strictEqual(origin, 'https://yandex.ru');
    strictEqual(searchParams.get('pt'), [longitude, latitude].join(','));
  }

  async backToResults() {
    await this.I.click('К результатам поиска');
  }
}
