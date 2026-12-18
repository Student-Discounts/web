import { inject, locate } from 'codeceptjs';

export default class SearchPage {
  private get I() { return inject().I; }

  private readonly category = '#search-category';
  private readonly submitButton = 'form[role="search"] button[type="submit"]';
  private readonly listLink = locate('nav[aria-label="Вид результатов"] a').withText('Список');
  private readonly pickerButton = locate('button').withText('Выбрать на карте');

  async openMap() {
    await this.I.amOnPage('/search?view=map');
  }

  async openList() {
    await this.I.amOnPage('/search');
    await this.expectList();
  }

  async showList() {
    await this.I.click(this.listLink);
    await this.expectList();
  }

  private async expectList() {
    await this.I.waitForVisible(this.pickerButton);
  }

  async filterByCategory(code: string) {
    await this.I.fillField(this.category, code);
    await this.submit();
    await this.I.waitForURL(url => url.searchParams.get('categoryCode') === code);
  }

  async submit() {
    await this.I.click(this.submitButton);
  }

  async chooseRadiusCenter() {
    await this.I.click(this.pickerButton);
  }

  async changeRadiusCenter() {
    await this.I.click('Изменить точку');
  }

  async expectRadius(lat: number, lon: number, meters: number) {
    await this.I.waitForURL(url => url.searchParams.get('lat') === String(lat)
      && url.searchParams.get('lon') === String(lon)
      && url.searchParams.get('radiusMeters') === String(meters));
  }
}
