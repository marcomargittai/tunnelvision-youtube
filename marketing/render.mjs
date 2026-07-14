import { chromium } from "playwright";
import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const DIR = dirname(fileURLToPath(import.meta.url));
const SLIDES = join(DIR, "slides");
const OUT = join(DIR, "out");

const files = readdirSync(SLIDES).filter((f) => f.endsWith(".html")).sort();

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
});

for (const file of files) {
  const url = pathToFileURL(join(SLIDES, file)).href;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const out = join(OUT, file.replace(/\.html$/, ".png"));
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1280, height: 800 } });
  console.log(`rendered ${file} -> ${out}`);
}

await browser.close();
console.log("done");
