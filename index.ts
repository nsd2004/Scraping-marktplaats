import puppeteer from "puppeteer";
import { Marktplaats } from "./platforms/marktplaats";
import { Mediamarkt } from "./platforms/mediamarkt";
import { Asos } from "./platforms/asos";
import { Listing, Platform } from "./platforms/base";
import * as fs from "fs";

const platforms: { [key: string]: new () => Platform } = {
  marktplaats: Marktplaats,
  mediamarkt: Mediamarkt,
  asos: Asos
};

function getPlatform(platformName: string): Platform {
  const PlatformClass = platforms[platformName.toLowerCase()];
  if (!PlatformClass) {
    throw new Error(`platform "${platformName}" doesn't exist`);
  }
  return new PlatformClass();
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log("Usage: yarn scrape <platform> <search-term> <limit>");
    console.log("Example: yarn scrape marktplaats tshirt 20");
    process.exit(1);
  }

  const platformName = args[0];
  const searchTerm = args[1];
  const inputLimit = parseInt(args[2]);
  const limit = (!isNaN(inputLimit) && inputLimit > 0)
    ? Math.min(inputLimit, 100)
    : 100;

  console.log(`Searching for "${searchTerm}" with limit ${limit} on ${platformName}`);

  let platform;
  try {
    platform = getPlatform(platformName);
    console.log(`Platform instance: ${platform.name}`);
  } catch (error: any) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox"]
  });

  try {
    const page = await browser.newPage();

    console.log("Scraping search page for URLs");
    const urls = await platform.scrapeSearchPage(page, searchTerm, limit);
    console.log(`Found ${urls.length} URLs`);

    if (urls.length === 0) {
      console.log("No URLs found.");
      fs.writeFileSync("result.json", JSON.stringify([], null, 2));
      return;
    }

    const results: Listing[] = [];

    for (let i = 0; i < urls.length; i++) {
      console.log(`Scraping item ${i + 1}/${urls.length}`);

      try {
        const newPage = await browser.newPage();
        await newPage.setViewport({ width: 1920, height: 1080 });
        const listing = await platform.scrapeItemPage(newPage, urls[i]);
        await newPage.close();

        results.push(listing);
      } catch (error: any) {
        console.error(`Failed to scrape ${urls[i]}:`, error.message);
        results.push({
          title: "Failed to scrape",
          price: "0",
          url: urls[i]
        });
      }
    }

    fs.writeFileSync("result.json", JSON.stringify(results, null, 2));
    console.log(`Saved ${results.length} listings to result.json`);

  } catch (error: any) {
    console.error("Scraping failed:", error.message);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
