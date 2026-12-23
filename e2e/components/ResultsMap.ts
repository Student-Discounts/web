import { inject, locate } from 'codeceptjs';

export default class ResultsMap {
  private get I() { return inject().I; }

  private readonly root = 'figure[aria-label="Карта найденных мест"]';
  private readonly retryMap = locate('button').withText('Повторить загрузку карты');
  private readonly retryPlaces = locate('button').withText('Повторить загрузку точек');

  private cluster(count: number) {
    return locate(this.root + ' button').withAttr({ 'aria-label': 'Мест в группе: ' + count + '. Приблизить карту' });
  }

  private marker(name: string) {
    return locate(this.root + ' a').withText(name);
  }

  async expectCluster(count: number) {
    await this.I.waitForVisible(this.cluster(count));
  }

  async expandCluster(count: number) {
    await this.expectCluster(count);
    await this.I.click(this.cluster(count));
  }

  async expectPlace(name: string) {
    await this.I.waitForVisible(this.marker(name));
  }

  async openPlace(name: string) {
    await this.expectPlace(name);
    await this.I.click(this.marker(name));
  }

  async retrySdkLoad() {
    await this.I.waitForVisible(this.retryMap);
    await this.I.click(this.retryMap);
  }

  async retrySearch() {
    await this.I.waitForVisible(this.retryPlaces);
    await this.I.click(this.retryPlaces);
  }

  async expectEmpty() {
    await this.I.waitForText('В видимой области нет подходящих мест.');
  }
}
