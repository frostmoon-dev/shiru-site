// Photographs the running site for the social cards, and draws the icons.
// Usage: npx astro preview --port 4322, then: node scripts/make-brand.mjs [baseUrl]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const sharp = createRequire(import.meta.url)('sharp');
const base = process.argv[2] ?? 'http://localhost:4322';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function card(path, out, css) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.goto(base + path);
  await page.addStyleTag({ content: `.bar { display: none !important } ${css}` });
  if (path === '/') await page.locator('html.has-water').waitFor({ state: 'attached' });
  await page.waitForTimeout(2200);
  // chat apps skip a card that is too heavy, and film grain compresses badly
  await sharp(await page.screenshot()).png({ palette: true, quality: 100, dither: 0.8 }).toFile(out);
  await page.close();
}
await Promise.all([
  card('/', 'public/og.png', '.hero { min-height: 630px !important } .hero__tag, .hero__acts { display: none !important }'),
  card('/work/', 'public/og-work.png', '.still__acts { display: none !important } .still__air { height: 300px !important }'),
]);

// One white rose on black water, with a little red under it.
const roses = `data:image/webp;base64,${readFileSync(new URL('../src/assets/water/roses-1.webp', import.meta.url)).toString('base64')}`;
for (const [size, out] of [[32, 'favicon-32'], [180, 'apple-touch-icon'], [192, 'icon-192'], [512, 'icon-512']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // upper-right rose of the three: centre (377, 146) of 571 x 541, about 270 across
  const k = (size * 0.86) / 270;
  await page.setContent(`<body style="margin:0;overflow:hidden;background:radial-gradient(circle at 60% 70%, #8c1020, #2a070d 48%, #060c0e 72%)">
    <div style="position:absolute;inset:0;background:url(${roses}) ${size / 2 - 377 * k}px ${size / 2 - 146 * k}px / ${571 * k}px auto no-repeat;clip-path:circle(43% at 50% 50%);filter:saturate(.7) contrast(1.08)"></div>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `public/${out}.png` });
  await page.close();
}
await browser.close();
