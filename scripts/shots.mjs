// Screenshots at three widths, with console errors and horizontal overflow reported.
// Usage: node scripts/shots.mjs [baseUrl] [path] [name] [--reduced] [--w=1440,390] [--at=#waterline,#deep,footer]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const [base = 'http://localhost:4322', path = '/', name = 'home'] = args.filter((a) => !a.startsWith('--'));
const reduced = args.includes('--reduced');
mkdirSync('tmp-shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let errors = 0;
await Promise.all(
  (flag('w') ?? '1440,820,390').split(',').map(async (w) => {
    w = Number(w);
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: w < 500 });
    const page = await ctx.newPage();
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && (errors++, console.log(`[${w}] ${m.type()}: ${m.text()}`)));
    page.on('pageerror', (e) => (errors++, console.log(`[${w}] pageerror: ${e.message}`)));
    await page.goto(base + path, { waitUntil: 'load' });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `tmp-shots/${name}-${w}-top.png` });
    for (const at of (flag('at') ?? '').split(',').filter(Boolean)) {
      const [sel, off = '0'] = at.split('+');
      await page.evaluate(([s, o]) => window.scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY + Number(o), behavior: 'instant' }), [sel, off]);
      await page.waitForTimeout(2600);
      await page.screenshot({ path: `tmp-shots/${name}-${w}-${at.replace(/\W+/g, '')}.png` });
    }
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 0) (errors++, console.log(`[${w}] horizontal overflow ${over}px`));
    await ctx.close();
  }),
);
await browser.close();
console.log(errors ? `${errors} problem(s)` : 'no problems');
