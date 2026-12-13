// Renders the brand artboards in tools/brand.html to PNG.
//   npx http-server . -p 8766   (or any static server at the repo root)
//   node tools/render-brand.mjs
//   node tools/render-brand.mjs post "Title" path/to/screenshot.png out.png "KICKER"
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://localhost:8766/tools/brand.html';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

async function shot(query, size, out, scale = 1) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale });
  await page.goto(`${BASE}?${new URLSearchParams(query)}`);
  await page.waitForSelector('body[data-ready="1"]');
  await page.locator('.art').screenshot({ path: out });
  await page.close();
  console.log('wrote', out);
}

const [mode, title, img, out, kicker] = process.argv.slice(2);
if (mode === 'post') {
  await shot({ a: 'post', t: title, img, k: kicker || 'Build log' }, { width: 1600, height: 900 }, out);
} else {
  await shot({ a: 'og' }, { width: 1200, height: 630 }, 'public/brand/og.png');
  await shot({ a: 'icon' }, { width: 180, height: 180 }, 'public/brand/apple-touch-icon.png');
  await shot({ a: 'banner' }, { width: 1500, height: 500 }, 'docs/x-header.png');
  await shot({ a: 'board' }, { width: 1600, height: 1000 }, 'docs/brand-board.png');
}
await browser.close();
