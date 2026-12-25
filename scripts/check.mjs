// Uses every interactive piece of the site once, then runs axe-core (WCAG 2.2 AA) on each page.
// Usage: node scripts/check.mjs [baseUrl] [--only=motion,home,still,rest]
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
  page.on('console', (m) => m.type() === 'error' && !/theme\.mp3/.test(m.location().url) && ok(`no console errors on ${path}`, false, m.text()));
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

/** The weight of the water: who gets it, who doesn't, and what goes by how deep you are. */
async function descent() {
  const libs = (page) => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /lenis|gsap|ScrollTrigger/.test(r.name)).length);
  const depth = (page) => page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--depth')));
  const gliding = (page) => page.waitForFunction(() => document.documentElement.classList.contains('lenis'), null, { timeout: 8000 }).then(() => true, () => false);
  const page = await open('/', { viewport: { width: 1000, height: 600 } });
  await page.addInitScript(() => {
    // what the water sounds like: every low-pass filter, as it is made
    window.filters = [];
    const Real = window.BiquadFilterNode;
    window.BiquadFilterNode = function (c, o) { const f = new Real(c, o); if (o.type === 'lowpass') window.filters.push(f); return f; };
    window.touches = 0;
    document.addEventListener('water:touch', () => window.touches++);
  });
  await page.reload();
  ok('with a mouse the page has inertia', await gliding(page));
  ok('depth is 0 at the surface', (await depth(page)) === 0);
  await page.getByRole('button', { name: 'Listen underwater' }).click();
  await page.waitForFunction(() => window.filters[0]?.context.currentTime > 0.5, null, { timeout: 8000 }).catch(() => {});
  // the first is on the running water; the drops have their own, which sleeps until one falls
  const pitch = () => page.evaluate(() => Math.round(window.filters[0]?.frequency.value));
  const air = await pitch();
  await page.mouse.move(500, 300);
  const from = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1600);
  const wheeled = await page.evaluate(() => scrollY);
  ok('the wheel still goes as far as it should', Math.abs(wheeled - from - 600) < 30, `${from} -> ${wheeled}`);
  // the browser drops a key now and then while the processor is busy drawing the water, so it is pressed again
  const key = async (name, moved) => {
    for (let n = 0; n < 5; n++) {
      await page.keyboard.press(name);
      if (await page.waitForFunction(moved, wheeled, { timeout: 2500 }).then(() => true, () => false)) return true;
    }
    return false;
  };
  const paged = await key('PageDown', (y) => scrollY > y + 300), home = await key('Home', () => scrollY === 0);
  ok('and so does the keyboard, both ways', paged && home, `down ${paged}, up ${home}`);
  await page.evaluate(() => document.querySelector('header a[href$="#letter"]').click());
  const there = await page.waitForFunction(() => Math.abs(document.querySelector('#letter').getBoundingClientRect().top) < 140, null, { timeout: 8000 }).then(() => true, () => false);
  await page.waitForFunction(() => window.filters[0]?.frequency.value < 400, null, { timeout: 12000 }).catch(() => {});
  const water = await pitch();
  ok('a link goes where it says, and that is the riverbed', there && (await depth(page)) > 0.95, String(await depth(page)));
  ok('the water is muffled down there', air > 4000 && water < 400, `${air} Hz -> ${water} Hz`);
  const before = await page.evaluate(() => window.touches);
  await page.locator('.links a').first().hover();
  await page.locator('.links a').nth(1).focus();
  ok('ways to reach me disturb the water', (await page.evaluate(() => window.touches)) >= before + 2);
  await page.evaluate(() => document.querySelector('[data-hold]').click()); // the bar is put away down here
  ok('"Hold still" takes the inertia away', await page.waitForFunction(() => !document.documentElement.classList.contains('lenis'), null, { timeout: 3000 }).then(() => true, () => false));
  await page.context().close();
  for (const [who, opts] of [['on a phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['with less motion', { reducedMotion: 'reduce', viewport: { width: 700, height: 500 } }]]) {
    const p = await open('/', opts);
    await p.waitForTimeout(1500);
    await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
    await p.waitForTimeout(500);
    ok(`${who} the libraries are never fetched, and depth still works`, (await libs(p)) === 0 && (await depth(p)) === 1, `${await libs(p)} files, depth ${await depth(p)}`);
    await p.context().close();
  }
  // a machine that can't draw the water
  const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } }), dry = await ctx.newPage();
  await dry.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : real.call(this, kind, ...rest); };
  });
  await dry.goto(base);
  await dry.locator('html.no-water').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
  ok('without WebGL there is a picture of the water, and the name', (await dry.locator('h1').isVisible()) && (await dry.evaluate(() => getComputedStyle(document.querySelector('.hero'), '::before').backgroundImage.includes('url'))));
  await ctx.close();
}

/** The movement itself. A build step once dropped every scroll animation without a word. */
async function motion() {
  const scrolled = (page, name) => page.evaluate((n) => document.getAnimations().filter((a) => a.animationName === n && !(a.timeline instanceof DocumentTimeline)).length, name);
  const page = await open('/', { deviceScaleFactor: 2, viewport: { width: 1000, height: 700 } });
  await page.locator('html.has-water').waitFor({ state: 'attached' });
  ok('the water is drawn at the full resolution of the screen', (await page.locator('[data-water]').evaluate((c) => c.width / c.clientWidth)) >= 2);
  for (const name of ['refract', 'rule', 'sinkpast', 'go-under', 'along', 'rise', 'turn', 'come-to-rest', 'reach-in', 'loom', 'somebody', 'descend', 'swing-left', 'swing-right']) ok(`"${name}" follows the scroll`, (await scrolled(page, name)) > 0);
  const leaves = (at) => page.evaluate(async (part) => {
    const gate = document.querySelector('[data-gate]'), top = gate.getBoundingClientRect().top + scrollY;
    scrollTo({ top: part === 'letter' ? document.querySelector('#letter').getBoundingClientRect().top + scrollY : top + part * (gate.offsetHeight - innerHeight), behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // how squarely each leaf faces you: 1 is shut, 0 or less is past square
    return [...document.querySelectorAll('.gate__leaf')].map((l) => new DOMMatrix(getComputedStyle(l).transform).m11);
  }, at);
  // and once open, how much of the screen they still cover
  const covered = () => page.evaluate(() => { const [l, r] = [...document.querySelectorAll('.gate__leaf')].map((e) => e.getBoundingClientRect()); return Math.max(l.right, innerWidth - r.left); });
  const room = (n) => page.evaluate(async (i) => {
    const t = document.querySelectorAll('[data-thing]')[i], r = t.getBoundingClientRect();
    document.querySelector('#deep').style.opacity = 0; // the room, not what is in it
    scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' });
    await new Promise((done) => setTimeout(done, 1600));
  }, n).then(() => page.screenshot({ clip: { x: 0, y: 90, width: 1000, height: 260 } })).then((shot) => page.evaluate(async (b64) => {
    const im = new Image();
    im.src = `data:image/png;base64,${b64}`;
    await im.decode();
    const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
    c.drawImage(im, 0, 0);
    const sum = [0, 0, 0], d = c.getImageData(0, 0, im.width, im.height).data;
    d.forEach((v, i) => i % 4 < 3 && (sum[i % 4] += v));
    return sum.map((v) => +((v * 4) / d.length).toFixed(1));
  }, shot.toString('base64')));
  const [hotel, asylum, camp] = [await room(1), await room(2), await room(7)];
  await page.evaluate(() => (document.querySelector('#deep').style.opacity = ''));
  const apart = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) > 12;
  ok('the belongings are kept in different rooms', apart(hotel, asylum) && apart(asylum, camp) && apart(camp, hotel), JSON.stringify({ hotel, asylum, camp }));
  ok('the doors shut in front of you', (await leaves(0.3)).every((m) => m > 0.99));
  ok('and are out of the way by the time you reach the letter', (await leaves('letter')).every((m) => m < 0) && (await covered()) < 24, `${await covered()}px`);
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
  await page.context().close();
}

/** The music, on a bad connection. */
async function lostTape() {
  const page = await open('/');
  let broken = true;
  await page.route('**/theme.mp3', (r) => (broken ? r.abort() : r.continue()));
  const track = page.locator('[data-track]'), note = page.locator('[data-track-note]'), sound = page.locator('.bar__sound');
  await track.click();
  await page.waitForFunction(() => document.querySelector('[data-track-note]').textContent, null, { timeout: 8000 }).catch(() => {});
  ok('a tape that will not play says so, and offers itself again', /wouldn’t play/.test(await note.textContent()) && (await track.textContent()) === 'Play the tea party' && (await pressed(sound)) === 'false', await track.textContent());
  broken = false;
  await track.click();
  ok('and plays once it can', (await appears(page.locator('[data-track][aria-pressed=true]'))) && !(await note.textContent()));
  await page.context().close();
}

/** "Hold still": nothing moves by itself, the way down still works, and it all comes back. */
async function holdStill() {
  const page = await open('/', { viewport: { width: 760, height: 500 } });
  await page.locator('html.has-water').waitFor({ state: 'attached' });
  const hold = page.locator('[data-hold]'), looping = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity && a.playState === 'running').length);
  const same = async () => {
    const one = await page.screenshot();
    await page.waitForTimeout(700);
    return one.equals(await page.screenshot());
  };
  await page.waitForTimeout(3500);
  const before = await looping();
  await hold.click();
  await page.mouse.move(5, 300);
  await page.waitForTimeout(700);
  ok('"Hold still" stops the water and every loop', before > 0 && (await looping()) === 0 && (await same()), `${before} -> ${await looping()}`);
  for (const where of ['#waterline', '#cosplay', '#letter', 'footer']) {
    await page.evaluate((w) => document.querySelector(w).scrollIntoView({ behavior: 'instant' }), where);
    await page.waitForTimeout(1500);
    ok(`and it stays still at ${where}`, (await looping()) === 0 && (await same()));
  }
  await page.reload();
  await page.waitForTimeout(1500);
  ok('it is remembered in this tab', (await hold.textContent()) === 'Let it move' && (await looping()) === 0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(700);
  await hold.click();
  await page.waitForTimeout(400);
  ok('"Let it move" lets it', (await looping()) > 0 && !(await same()) && (await hold.textContent()) === 'Hold still');
  await page.context().close();
  const work = await open('/work/');
  await work.waitForTimeout(5200);
  ok('the work page comes to rest by itself', (await work.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline).length)) === 0);
  await work.context().close();
}

/** Nothing cut off on the narrowest screens, and everything big enough for a finger. */
async function narrow() {
  for (const path of ['/', '/work/', '/movements/the-migration/', '/404.html'])
    for (const width of [320, 344, 390]) {
      const page = await open(path, { viewport: { width, height: 700 }, hasTouch: true, reducedMotion: 'reduce' });
      await page.waitForTimeout(300);
      const { cut, small } = await page.evaluate(() => {
        const cut = [], small = [], shown = (e) => e.checkVisibility() && !e.closest('.sr, .skip, .field--trap, [aria-hidden=true]');
        for (const e of document.querySelectorAll('body *')) {
          if (!shown(e)) continue;
          if (e.matches('input, textarea') && e.getBoundingClientRect().right > innerWidth + 1) cut.push(e.id);
          for (const t of e.childNodes) {
            if (t.nodeType !== 3 || !t.data.trim()) continue;
            const r = document.createRange();
            r.selectNodeContents(t);
            if (r.getBoundingClientRect().right > innerWidth + 1) cut.push(t.data.trim().slice(0, 30));
          }
        }
        for (const e of document.querySelectorAll('a, button, summary, input, textarea')) {
          const r = e.getBoundingClientRect();
          if (shown(e) && (r.width < 44 || r.height < 44)) small.push(`${e.textContent.trim() || e.id} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`);
        }
        return { cut, small };
      });
      ok(`nothing is cut off or too small to touch on ${path} at ${width}`, !cut.length && !small.length, JSON.stringify({ cut, small }));
      await page.context().close();
    }
}

async function theLetter() {
  const page = await open('/');
  await page.waitForTimeout(600);
  const send = page.locator('[data-submit]');
  await send.hover();
  await page.waitForTimeout(900); // the paper is still coming to rest
  await send.hover();
  await page.mouse.down();
  const gave = await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-submit]')).translate === '0px 3px', null, { timeout: 3000 }).then(() => true, () => false);
  ok('a button gives when it is pressed', gave, await send.evaluate((b) => `${b.matches(':active')} ${getComputedStyle(b).translate}`));
  await page.mouse.move(2, 2);
  await page.mouse.up();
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
  home: [personal, phone, theLetter, audits(['/', '/work/'])],
  still: [holdStill, lostTape, narrow],
  rest: [swim, descent,audits(['/movements/the-developer/', '/404.html'])],
};
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? Object.keys(parts);
for (const name of only) await Promise.all(parts[name].map((run) => run()));
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
