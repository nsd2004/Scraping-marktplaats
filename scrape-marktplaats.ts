import puppeteer, { Page } from "puppeteer";

interface Listing {
  name: string;
  price: string;
  url: string;
}

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

const setupStealth = async (page: Page) => {
  await page.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });
};

const handleCookieBanner = async (page: Page) => {
  await delay(3000);
  const iframeEl = await page.$('iframe[id*=sp_message_iframe]');
  if (!iframeEl) return;
  const iframe = await iframeEl.contentFrame();
  if (!iframe) return;
  const acceptButton = await iframe.$('button[title="Accepteren"]');
  if (acceptButton) await acceptButton.click();
};

const getListings = async (page: Page): Promise<Listing[]> => {
  await page.waitForSelector('li.hz-Listing.hz-Listing--list-item', { timeout: 15000 });
  const listings: Listing[] = [];
  const items = await page.$$('li.hz-Listing.hz-Listing--list-item');

  for (const item of items) {
    try {
      const wrapper = await item.$('div.hz-Listing-item-wrapper');
      if (!wrapper) continue;

      const linkEl = await wrapper.$('a.hz-Listing-coverLink');
      const titleEl = await wrapper.$('h3.hz-Listing-title');
      const priceEl = await wrapper.$('span.hz-Listing-price, p.hz-Listing-price');

      if (!linkEl || !titleEl) {
        console.warn("Skipping listing: Missing essential link or title element.");
        continue;
      }

      await linkEl.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'auto' }));
      await page.waitForFunction(el => el.offsetParent !== null, {}, linkEl);

      try {
        await linkEl.hover();
        await delay(300);
      } catch (err) {
        console.error("Hover failed:", err);
      }

      let href = await page.evaluate(el => el.getAttribute('href'), linkEl);
      if (!href) {
          console.warn("Skipping listing: Failed to extract URL");
          continue;
      }

      if (!href.startsWith('http')) href = 'https://www.marktplaats.nl' + href;

      const name = await page.evaluate(el => el.textContent?.trim(), titleEl);
      const price = priceEl
        ? await page.evaluate(el => el.textContent?.trim(), priceEl)
        : null; 

      const finalName = name ?? '';
      const finalPrice = price ?? '';
      const finalUrl = href ?? '';
      
      if (finalName.length > 0 && finalUrl.length > 0) {
        listings.push({ 
            name: finalName, 
            price: finalPrice || 'N/A', 
            url: finalUrl 
        });
      } else {
          console.warn(`Skipping listing: Data incomplete (Name: ${finalName}, URL: ${finalUrl}).`);
      }
      
    } catch (err) {
      console.error("Listing processing failed with unexpected error:", err);
    }
  }

  return listings;
};

async function main() {
  const browser = await puppeteer.launch({ headless: false, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  page.setDefaultTimeout(60000);
  await setupStealth(page);

  await page.goto(
    "https://www.marktplaats.nl/l/fietsen-en-brommers/fietsen-tandems/#q:tandems|offeredSince:Altijd",
    { waitUntil: 'networkidle2', timeout: 60000 }
  );

  await handleCookieBanner(page);
  await delay(1000);

  const listings = await getListings(page);
  console.log(`Found ${listings.length} listings`);
  listings.forEach((l, i) => {
    console.log(`\nListing ${i + 1}`);
    console.log(`Name: ${l.name}`);
    console.log(`Price: ${l.price}`);
    console.log(`URL: ${l.url}`);
  });

  await browser.close();
}

void main();