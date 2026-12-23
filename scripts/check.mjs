// Uses every interactive piece of the site once, then runs axe-core (WCAG 2.2 AA) on each page.
// Usage: node scripts/check.mjs [baseUrl]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.argv[2] ?? 'http://localhost:4322';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
const ok = (label, pass, extra = '') => ((failed += pass ? 0 : 1), console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}${pass ? '' : `  ${extra}`}`));
async function open(path, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(`no script errors on ${path}`, false, e.message));
  page.on('console', (m) => m.type() === 'error' && ok(`no console errors on ${path}`, false, m.text()));
  page.on('requestfailed', (r) => !/^mailto/.test(r.url()) && !/theme\.mp3|ABORTED/.test(r.url() + r.failure()?.errorText) && ok(`request ${r.url()}`, false, r.failure()?.errorText));
  await page.goto(base + path);
  return page;
}
const pressed = (l) => l.getAttribute('aria-pressed');

async function personal() {
  const page = await open('/');
  await page.waitForTimeout(800);
  ok('the name is drawn by the strings', await page.locator('.field.is-live').count() === 1);
  ok('one h1, "Teha"', (await page.locator('h1').allTextContents()).join() === 'Teha');
  const sound = page.locator('header [data-sound]');
  ok('sound is off to begin with', (await pressed(sound)) === 'false');
  await page.getByRole('button', { name: 'Turn the sound on' }).click();
  ok('one sound switch moves both', (await pressed(sound)) === 'true');
  await page.mouse.move(200, 300);
  await page.mouse.move(900, 320, { steps: 12 });
  const left = page.locator('[data-hand=left] button'), right = page.locator('[data-hand=right] button');
  await left.click();
  await right.click();
  ok('both hands play', (await pressed(left)) === 'true' && (await pressed(right)) === 'true');
  await sound.focus();
  await sound.click();
  ok('sound off rests both hands', (await pressed(left)) === 'false' && (await pressed(right)) === 'false');
  await page.locator('[data-key="6"]').click();
  await page.waitForTimeout(2200);
  ok('a key brings its note', await page.locator('#building.is-sounding').count() === 1);
  await left.click();
  const track = page.locator('[data-track]');
  await track.click();
  await page.waitForTimeout(500);
  ok('the tea party plays and the duet stops for it', (await pressed(track)) === 'true' && (await pressed(left)) === 'false');
  await track.click();
  ok('and stops', (await pressed(track)) === 'false');
  const send = page.locator('[data-submit]');
  await send.click();
  ok('an empty letter shows three errors', (await page.locator('.field__error:not([hidden])').count()) === 3);
  ok('focus goes to the first', await page.evaluate(() => document.activeElement.id === 'f-name'));
  await page.fill('#f-name', 'A');
  await page.fill('#f-email', 'not an address');
  await page.fill('#f-message', 'hello');
  await send.click();
  ok('a bad address is caught', (await page.locator('.field__error:not([hidden])').count()) === 1);
  await page.fill('#f-email', 'a@example.com');
  await page.evaluate(() => (document.querySelector('[data-form]').dataset.mode = 'endpoint', (document.querySelector('[data-form]').action = '/hook')));
  await page.route('**/hook', (r) => r.fulfill({ status: 200, body: '{}' }));
  await send.click();
  const said = await page.locator('[data-status][data-kind=success]').waitFor({ timeout: 8000 }).then(() => true, () => false);
  ok('a good letter is sent, and says so', said, await page.locator('[data-status]').textContent());
  // every tab stop is visible
  await page.goto(`${base}/`);
  await page.keyboard.press('Tab');
  const lost = [];
  for (let i = 0; i < 45; i++) {
    const r = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return 'end';
      const s = getComputedStyle(e);
      return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1 ? '' : e.outerHTML.slice(0, 80);
    });
    if (r === 'end') break;
    if (r) lost.push(r);
    await page.keyboard.press('Tab');
  }
  ok('every tab stop shows focus', !lost.length, lost.join('\n'));
  await page.goto(`${base}/work/`);
  ok('the work page offers the way back to people who came from here', await page.getByRole('link', { name: 'Back to Teha' }).count() === 1);
  await page.context().close();
}

async function workPage() {
  const page = await open('/work/');
  ok('no way back for anyone else', await page.getByRole('link', { name: 'Back to Teha' }).count() === 0);
  ok('noindex on the personal domain', await page.locator('meta[name=robots][content=noindex]').count() === 1);
  await page.locator('details summary').nth(1).click();
  await page.waitForTimeout(700);
  ok('a job opens', await page.getByText('Goldbell Group (Singapore)').isVisible());
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the résumé' }).first().click()]);
  ok('the résumé downloads', dl.suggestedFilename() === 'Nurfatihah-Muhammad-CV.pdf');
  await page.locator('.score__row').first().click();
  await page.waitForURL('**/movements/the-engineering-years/');
  ok('a line of the score opens its movement', await page.locator('h1').count() === 1);
  await page.goto(`${base}/grimoire/the-migration/`);
  await page.waitForURL(/movements\/the-migration/, { timeout: 5000 }).catch(() => {});
  ok('old grimoire links still arrive', /\/movements\/the-migration\/?$/.test(page.url()), page.url());
  await page.context().close();
}

async function phone() {
  const page = await open('/', { viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  await page.getByRole('button', { name: 'Menu' }).click();
  ok('the phone menu opens', await page.getByRole('link', { name: 'Nine notes' }).isVisible());
  await page.getByRole('link', { name: 'Nine notes' }).click();
  await page.waitForTimeout(1500);
  ok('and goes where it says, closing behind it', (await page.evaluate(() => Math.abs(document.querySelector('#figures').getBoundingClientRect().top))) < 120 && !(await page.locator('[data-menu]').isVisible()));
  await page.context().close();
  const bare = await open('/', { javaScriptEnabled: false });
  ok('without JavaScript the name, every note and the form are there', (await bare.locator('.field__name svg').isVisible()) && (await bare.locator('.note').count()) === 9 && !(await bare.locator('[data-key]').first().isVisible()));
  await bare.context().close();
}

async function audit(path, opts, label) {
  const page = await open(path, { reducedMotion: 'reduce', ...opts });
  await page.waitForTimeout(700);
  if (path === '/') await page.locator('[data-submit]').click(); // with its errors showing
  await page.addScriptTag({ content: axe });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
  const bad = r.violations.filter((v) => v.impact !== 'minor');
  ok(`axe ${label} ${path}`, !bad.length, bad.map((v) => `\n   ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any?.[0]?.message ?? ''}`).join('\n      ')}`).join(''));
  await page.context().close();
}
const small = { viewport: { width: 375, height: 800 } };
await Promise.all([
  personal(),
  workPage(),
  phone(),
  (async () => {
    for (const p of ['/', '/work/', '/movements/the-developer/', '/404.html']) {
      await audit(p, {}, 'desktop');
      await audit(p, small, 'phone');
    }
  })(),
]);
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
