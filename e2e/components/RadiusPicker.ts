import { inject, locate } from 'codeceptjs';

export default class RadiusPicker {
  private get I() { return inject().I; }

  private readonly map = '[role="dialog"] figure[aria-label="Выбор центра поиска"]';
  private readonly center = locate('button').withText('Выбрать центр карты');
  private readonly confirmButton = locate('button').withText('Использовать точку');

  async selectCenter() {
    await this.I.waitForEnabled(this.center);
    await this.I.click(this.center);
  }

  async selectPoint() {
    await this.I.waitForEnabled(this.center);
    await this.I.click(this.map, null, { position: { x: 35, y: 70 } });
  }

  async expectPoint(longitude: number, latitude: number) {
    await this.I.waitForVisible(this.map + ' [data-point="' + longitude + ',' + latitude + '"]');
  }

  async cancel() {
    await this.I.click('[role="dialog"] button[aria-label="Закрыть выбор точки"]');
    await this.I.waitForInvisible(this.map);
  }

  async confirm() {
    await this.I.waitForEnabled(this.confirmButton);
    await this.I.click(this.confirmButton);
    await this.I.waitForInvisible(this.map);
  }
}
