// Uses every interactive piece of the site once, then runs axe-core (WCAG 2.2 AA) on each page.
// Usage: node scripts/check.mjs [baseUrl] [--only=motion,home,crossing,shore]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://localhost:4322';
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
const appears = (l) => l.waitFor({ timeout: 8000 }).then(() => true, () => false);
const pressed = (l) => l.getAttribute('aria-pressed');

async function brightness(page, clip) {
  const shot = await page.screenshot({ clip });
  return page.evaluate(async (b64) => {
    const im = new Image();
    im.src = `data:image/png;base64,${b64}`;
    await im.decode();
    const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
    c.drawImage(im, 0, 0);
    const d = c.getImageData(0, 0, im.width, im.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i];
    return sum / (d.length / 4);
  }, shot.toString('base64'));
}
/** How much of the top left corner is as light as a white rose. */
async function paleness(page) {
  const shot = await page.screenshot({ clip: { x: 0, y: 80, width: 420, height: 320 } });
  return page.evaluate(async (b64) => {
    const im = new Image();
    im.src = `data:image/png;base64,${b64}`;
    await im.decode();
    const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
    c.drawImage(im, 0, 0);
    const d = c.getImageData(0, 0, im.width, im.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) n += d[i] > 110;
    return n / (d.length / 4);
  }, shot.toString('base64'));
}

/** The long swim back up from the bottom of the page. */
async function swim() {
  const page = await open('/', { viewport: { width: 700, height: 500 } });
  await page.locator('html.has-water').waitFor({ state: 'attached' });
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
  await page.waitForTimeout(400);
  const deep = await page.evaluate(() => scrollY);
  // watched from inside the page: on a slow machine it can be over before the test looks again
  await page.evaluate(() => {
    window.between = 0;
    addEventListener('scroll', () => (window.between ||= scrollY), { passive: true });
  });
  await page.locator('[data-swim]').click();
  const arrived = await page.waitForFunction(() => scrollY === 0 && document.activeElement.id === 'top', null, { timeout: 12000 }).then(() => true, () => false);
  const partway = await page.evaluate(() => window.between);
  ok('"Swim back up" swims, arrives, and takes the focus along', partway > 0 && partway <= deep && arrived, `${deep} -> ${partway}`);
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
  // timed inside the page, so that a slow machine can't finish the swim before the wheel turns
  const [held, later] = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('[data-swim]').click();
    await wait(500);
    dispatchEvent(new WheelEvent('wheel'));
    const y = scrollY;
    await wait(3500);
    return [y, scrollY];
  });
  ok('and lets go as soon as you scroll yourself', held > 100 && held === later, `${held} -> ${later}`);
  await page.context().close();
}

/** The movement itself. A build step once dropped every scroll animation without a word. */
async function motion() {
  const scrolled = (page, name) => page.evaluate((n) => document.getAnimations().filter((a) => a.animationName === n && !(a.timeline instanceof DocumentTimeline)).length, name);
  const page = await open('/', { deviceScaleFactor: 2, viewport: { width: 1000, height: 700 } });
  await page.locator('html.has-water').waitFor({ state: 'attached' });
  ok('the water is drawn at the full resolution of the screen', (await page.locator('[data-water]').evaluate((c) => c.width / c.clientWidth)) >= 2);
  for (const name of ['surface', 'sinkpast', 'go-under', 'along', 'rise', 'turn', 'come-to-rest', 'reach-in']) ok(`"${name}" follows the scroll`, (await scrolled(page, name)) > 0);
  let holes = 0;
  for (let k = 0; k < 3; k++) {
    for (const y of [2600, 2300]) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y + k * 400);
      await page.waitForTimeout(600);
    }
    holes += await page.evaluate(async (b64) => {
      const im = new Image();
      im.src = `data:image/png;base64,${b64}`;
      await im.decode();
      const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
      c.drawImage(im, 0, 0);
      return c.getImageData(5, im.height - 12, 1, 1).data[3] < 255 ? 1 : 0;
    }, (await page.screenshot()).toString('base64'));
  }
  ok('the page is drawn right to the bottom when the menu slides back in', !holes, `${holes} of 3 had a gap`);
  await page.context().close();
  const work = await open('/work/');
  ok('the lines of the history are drawn by the scroll', (await scrolled(work, 'hold')) > 0);
  await work.context().close();
  const still = await open('/', { reducedMotion: 'reduce', viewport: { width: 600, height: 500 } });
  await still.locator('html.has-water').waitFor({ state: 'attached' });
  await still.waitForTimeout(2200);
  const one = await still.screenshot();
  await still.waitForTimeout(700);
  ok('nothing moves for people who ask for less motion', one.equals(await still.screenshot()));
  await still.context().close();
}

async function personal() {
  const page = await open('/');
  await page.waitForTimeout(800);
  ok('the water is there, with the name in it', await page.locator('html.has-water').waitFor({ timeout: 8000, state: 'attached' }).then(() => true, () => false));
  // the white roses must actually be on the screen, not just drawn somewhere behind it; the opening brings them in
  let pale = 0;
  for (let n = 0; n < 12 && pale < 0.08; n++) {
    await page.waitForTimeout(1000);
    pale = await paleness(page);
  }
  ok('and the roses can be seen once it has opened', pale >= 0.08, `${(pale * 100).toFixed(1)}% of the corner is rose`);
  ok('one h1, "Teha"', (await page.locator('h1').allTextContents()).join() === 'Teha');
  const sound = page.locator('header [data-sound]');
  ok('sound is off to begin with', (await pressed(sound)) === 'false');
  await page.getByRole('button', { name: 'Listen underwater' }).click();
  ok('one sound switch moves both', (await pressed(sound)) === 'true');
  await page.mouse.move(200, 300);
  await page.mouse.move(900, 320, { steps: 12 });
  await page.evaluate(() => document.querySelector('#cats').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  const litness = () => page.locator('#cats').evaluate((e) => Number(e.style.getPropertyValue('--lit')));
  const away = await litness();
  const box = await page.locator('#cats .thing__art').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(400);
  ok('a drowned thing lights up when you come close', (await litness()) > 0.95 && away < 0.6, `${away} -> ${await litness()}`);
  await page.waitForTimeout(1500);
  const seen = await brightness(page, { x: box.x + box.width * 0.35, y: box.y + box.height * 0.35, width: box.width * 0.3, height: box.height * 0.3 });
  ok('and is really bright when it does', seen > 70, `average ${seen.toFixed(0)} of 255`);
  const track = page.locator('[data-track]');
  await track.click();
  ok('the tea party plays', await appears(page.locator('[data-track][aria-pressed=true]')));
  await sound.focus();
  await sound.click();
  ok('sound off stops everything', (await pressed(track)) === 'false' && (await pressed(sound)) === 'false');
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
  ok('the paper floats away', await page.locator('body > .sheet').count() === 1);
  await page.waitForTimeout(6500);
  ok('and leaves a clean sheet', await page.locator('.sheet').count() === 1 && (await page.inputValue('#f-message')) === '');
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
  ok('a job opens', await appears(page.getByText('Goldbell Group (Singapore)')));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the résumé' }).first().click()]);
  ok('the résumé downloads', dl.suggestedFilename() === 'Nurfatihah-Muhammad-CV.pdf');
  await page.locator('.spans .span').first().click();
  await page.waitForURL('**/movements/the-engineering-years/');
  ok('a line of the history opens its page', await page.locator('h1').count() === 1);
  await page.goto(`${base}/grimoire/the-migration/`);
  await page.waitForURL(/movements\/the-migration/, { timeout: 5000 }).catch(() => {});
  ok('old grimoire links still arrive', /\/movements\/the-migration\/?$/.test(page.url()), page.url());
  await page.context().close();
}

async function phone() {
  const page = await open('/', { viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  await page.getByRole('button', { name: 'Menu' }).click();
  ok('the phone menu opens', await page.getByRole('link', { name: 'Belongings' }).isVisible());
  await page.getByRole('link', { name: 'Belongings' }).click();
  const arrived = await page.waitForFunction(() => Math.abs(document.querySelector('#deep').getBoundingClientRect().top) < 120, null, { timeout: 8000 }).then(() => true, () => false);
  ok('and goes where it says, closing behind it', arrived && !(await page.locator('[data-menu]').isVisible()));
  await page.context().close();
  const bare = await open('/', { javaScriptEnabled: false });
  ok('without JavaScript the name, every belonging and the form are there', (await bare.locator('h1').isVisible()) && (await bare.locator('.thing').count()) === 9 && !(await bare.locator('[data-track]').isVisible()));
  await bare.context().close();
}

/** The beach above the water. */
async function shore() {
  const page = await open('/shore/', { reducedMotion: 'reduce', viewport: { width: 700, height: 560 }, deviceScaleFactor: 2 });
  await page.locator('html.has-shore').waitFor({ state: 'attached' });
  await page.waitForTimeout(2200);
  ok('the beach is drawn at the full resolution of the screen', (await page.locator('[data-shore]').evaluate((c) => c.width / c.clientWidth)) >= 1.99);
  const before = await page.screenshot();
  await page.waitForTimeout(600);
  ok('and holds still for people who ask for less motion', before.equals(await page.screenshot()));
  const patch = { x: 40, y: 440, width: 110, height: 40 };
  const smooth = await brightness(page, patch);
  await page.mouse.move(45, 460);
  await page.mouse.down();
  await page.mouse.move(145, 460, { steps: 8 });
  await page.mouse.up();
  const dug = await brightness(page, patch);
  ok('you can write in the sand', dug > smooth * 1.15, `${smooth.toFixed(1)} -> ${dug.toFixed(1)}`);
  const name = { x: 200, y: 370, width: 300, height: 110 };
  const was = await page.screenshot({ clip: name });
  await page.getByLabel('A word for the sand').fill('Mara');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  ok('or with the keyboard', !was.equals(await page.screenshot({ clip: name })) && (await page.getByRole('status').textContent()).includes('Mara'));
  await page.context().close();
  const bare = await open('/shore/', { javaScriptEnabled: false });
  ok('without JavaScript the beach still has its words and the way back', (await bare.locator('h1').isVisible()) && (await bare.locator('a[data-cross]').isVisible()));
  await bare.context().close();
}

/** Up out of the water and down again. */
async function crossing() {
  const cross = await open('/', { viewport: { width: 600, height: 500 } });
  await cross.locator('[data-sound]').first().click();
  await cross.getByRole('link', { name: 'Rise to the shore' }).click();
  await cross.waitForURL('**/shore/', { timeout: 20000 }).catch(() => {});
  ok('you can rise from the water to the shore', /\/shore\/$/.test(cross.url()), cross.url());
  await cross.waitForTimeout(2500);
  ok('and the sound comes along', (await cross.locator('.bar__sound').getAttribute('aria-pressed')) === 'true');
  await cross.getByRole('link', { name: 'Go back under' }).click({ timeout: 20000 });
  await cross.waitForURL((u) => u.pathname === '/', { timeout: 20000 }).catch(() => {});
  ok('and go back under', new URL(cross.url()).pathname === '/', cross.url());
  await cross.context().close();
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
const audits = (paths) => async () => {
  for (const p of paths) {
    await audit(p, {}, 'desktop');
    await audit(p, small, 'phone');
  }
};
// Side by side, but not all at once: the water is drawn by the processor here, and too many of them
// starve each other until nothing arrives in time.
const parts = {
  motion: [motion, workPage],
  home: [personal, phone, audits(['/', '/work/'])],
  crossing: [crossing],
  shore: [shore, swim, audits(['/shore/', '/movements/the-developer/', '/404.html'])],
};
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? Object.keys(parts);
for (const name of only) await Promise.all(parts[name].map((run) => run()));
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
