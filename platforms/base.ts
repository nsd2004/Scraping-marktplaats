import { Page } from "puppeteer";

export interface Listing {
  title: string;
  price: string;
  url: string;
}

export abstract class Platform {
  abstract name: string;

  abstract scrapeSearchPage(
    page: Page,
    keyword: string,
    limit: number
  ): Promise<string[]>;

  abstract scrapeItemPage(page: Page, url: string): Promise<Listing>;

  protected delay(ms: number) {
    return new Promise(res => setTimeout(res, ms));
  }
}