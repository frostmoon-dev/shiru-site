// Photographs the running site for the social cards, and draws the icons.
// Usage: npx astro preview --port 4322, then: node scripts/make-brand.mjs [baseUrl]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4322';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function card(path, out, css) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.goto(base + path);
  await page.addStyleTag({ content: `.bar, .hero__side { display: none !important } ${css}` });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out });
  await page.close();
}
await Promise.all([
  card('/', 'public/og.png', '.hero .hero__field { min-height: 630px !important } .hero .field__inner { padding-top: 40px !important } .hero .field__name { height: 330px !important }'),
  card('/work/', 'public/og-work.png', '.work-top__acts { display: none !important } .work-top .field__inner { padding-top: 56px !important } .work-top .field__name { height: 300px !important }'),
]);

// Five strings; the middle ones are sounding.
const icon = (size) => {
  const strings = [0, 0.22, 0.4, 0.22, 0].map((a, i) => {
    const x = 14 + i * 18, h = a * 20, y0 = 50 - a * 95, y1 = 50 + a * 95;
    return `<path d="M${x} 0V100" stroke="#12252d" stroke-width="${size < 64 ? 4 : 2.2}"/>${a ? `<path d="M${x} ${y0}Q${x - h * 2} 50 ${x} ${y1}Q${x + h * 2} 50 ${x} ${y0}Z" fill="${i === 2 ? '#93263b' : '#12252d'}"/>` : ''}`;
  });
  return `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" style="display:block"><rect width="100" height="100" fill="#dbe2e2"/>${strings.join('')}</svg>`;
};
for (const [size, out] of [[32, 'favicon-32'], [180, 'apple-touch-icon'], [192, 'icon-192'], [512, 'icon-512']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(icon(size));
  await page.screenshot({ path: `public/${out}.png` });
  await page.close();
}
await browser.close();
