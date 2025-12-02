import { Page } from "puppeteer";
import { Platform, Listing } from "./base";

export class Marktplaats extends Platform {
  name = "marktplaats";

  protected async setupStealth(page: Page) {
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
  }

  protected async handleCookieBanner(page: Page) {
    await this.delay(3000);
    const iframeEl = await page.$('iframe[id*=sp_message_iframe]');
    if (!iframeEl) return;
    const iframe = await iframeEl.contentFrame();
    if (!iframe) return;
    const acceptButton = await iframe.$('button[title="Accepteren"]');
    if (acceptButton) await acceptButton.click();
  }

  async scrapeSearchPage(page: Page, keyword: string, limit: number): Promise<string[]> {
    await this.setupStealth(page);
    await page.setViewport({ width: 1920, height: 1080 });
    page.setDefaultTimeout(60000);

    const searchUrl = `https://www.marktplaats.nl/q/${encodeURIComponent(keyword)}/`;
    await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });

    await this.handleCookieBanner(page);
    await this.delay(1000);

    const urls: string[] = [];
    let collected = 0;

    while (collected < limit) {
      try {
        await page.waitForSelector('li.hz-Listing.hz-Listing--list-item', { timeout: 15000 });
        const items = await page.$$('li.hz-Listing.hz-Listing--list-item');

        for (const item of items) {
          if (collected >= limit) break;

          try {
            const wrapper = await item.$('div.hz-Listing-item-wrapper');
            if (!wrapper) continue;

            const linkEl = await wrapper.$('a.hz-Listing-coverLink');
            if (!linkEl) continue;

            let href = await page.evaluate(el => el.getAttribute('href'), linkEl);
            if (!href) continue;

            if (!href.startsWith('http')) {
              href = 'https://www.marktplaats.nl' + href;
            }

            if (!urls.includes(href)) {
              urls.push(href);
              collected++;
            }
          } catch (err) {
            console.error("Error extracting URL:", err);
          }
        }

        if (collected >= limit) break;

        const nextButton = await page.$('a[rel="next"]');
        if (!nextButton) break;

        await nextButton.click();
        await this.delay(2000);
      } catch (error) {
        console.error("Error processing search page:", error);
        break;
      }
    }

    return urls.slice(0, limit);
  }

  async scrapeItemPage(page: Page, url: string): Promise<Listing> {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await this.delay(2000);

    const title = await page.evaluate(() => {
      const titleEl = document.querySelector('h1');
      return titleEl?.textContent?.trim() || '';
    });

    const priceText = await page.evaluate(() => {
      const priceSelectors = [
        '[data-testid="price"]',
        '.hz-Listing-price',
        '.price',
        '[class*="price"]',
        'dd[class*="price"]',
        '.mp-Listing-price'
      ];

      for (const selector of priceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent?.trim()) {
          return element.textContent.trim();
        }
      }
      return '';
    });

    return {
      title: title,
      price: priceText,
      url
    };
  }
}