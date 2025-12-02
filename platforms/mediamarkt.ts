import { Page } from "puppeteer";
import { Platform, Listing } from "./base.js";

export class Mediamarkt extends Platform {
  name = "mediamarkt";

  async scrapeSearchPage(page: Page, keyword: string, limit: number): Promise<string[]> {
    throw new Error("pending");
  }

  async scrapeItemPage(page: Page, url: string): Promise<Listing> {
    throw new Error("pending");
  }
}