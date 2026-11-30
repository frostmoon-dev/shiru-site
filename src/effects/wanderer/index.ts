import type { EffectEnv, EffectFactory } from '../types';
import { gsap } from '../../lib/motion';
import { gutter } from '../../lib/gutter';

/**
 * The wanderer: the butterfly pinned in the lace frame is only resting.
 *
 * Press it and it struggles, pulls free of its pin and flies off. From then on it lives on the
 * page: it settles on whatever is marked `data-perch`, opens and closes its wings now and then,
 * moves on when its perch scrolls out of sight, and takes off when the cursor (or a finger) comes
 * too close. Press the empty pin and it comes back. The frame stays empty for the rest of the visit
 * (sessionStorage), so it is still loose when you return from another page.
 *
 *   <span data-effect="wanderer" data-effect-eager data-effect-options='{"src":"…","release":"…",…}'>
 *     <img class="lace__moth"> <span class="lace__pin">
 *   </span>
 *   <h2 data-perch="end">            settles just past the end of the text
 *   <div data-perch="0.9 0.1">       settles at 90% across, 10% down the box
 *   <li data-perch="…" data-perch-min="720">   only on viewports at least this wide
 *
 * The butterfly itself is decoration (aria-hidden, no pointer events); the control is a real
 * button with a label, and the frame's caption says what happened.
 * Reduced motion: it stays pinned. Nothing is offered that would only work by moving.
 */
const KEY = 'site:jelly-free';
const RATIO = 748 / 519; // moon-jelly.png height / width

type Opts = { src?: string; release?: string; recall?: string; pinned?: string; freed?: string };
type Point = { x: number; y: number };
type Perch = { el: HTMLElement; spot: string };
type State = 'pinned' | 'flying' | 'perched';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

const wanderer: EffectFactory = () => {
  let host: HTMLElement | undefined;
  let moth: HTMLElement | null = null;
  let caption: HTMLElement | null = null;
  let btn: HTMLButtonElement | undefined;
  let label: HTMLElement | undefined;
  let fly: HTMLElement | undefined;
  let wings: HTMLElement | undefined;
  let opts: Opts = {};
  let state: State = 'pinned';
  let perch: Perch | undefined;
  let W = 58;
  const pos = { x: 0, y: 0, r: 0, s: 1, o: 1 };
  let flight: gsap.core.Tween | undefined;
  let beat: gsap.core.Tween | undefined;
  let idle: gsap.core.Tween | undefined;
  let busyUntil = 0;
  let scrollTimer = 0;
  let watch = 0;
  let ro: ResizeObserver | undefined;

  const render = () => {
    if (!fly) return;
    fly.style.transform = `translate3d(${(pos.x - W / 2).toFixed(1)}px, ${(pos.y - (W * RATIO) / 2).toFixed(1)}px, 0) rotate(${pos.r.toFixed(1)}deg) scale(${pos.s.toFixed(3)})`;
    fly.style.opacity = pos.o.toFixed(2);
  };

  /* ---------- where things are (document coordinates) ---------- */
  const docW = () => document.documentElement.clientWidth;
  const docH = () => document.documentElement.scrollHeight;
  const keepIn = (p: Point): Point => ({ x: clamp(p.x, W * 0.7, docW() - W * 0.7), y: clamp(p.y, W, docH() - W) });
  const shown = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    try {
      return el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    } catch {
      return getComputedStyle(el).visibility !== 'hidden';
    }
  };
  const spotOf = (p: Perch): Point => {
    let x: number;
    let y: number;
    if (p.spot === 'end') {
      // just past the last line of the element's own text
      const text = [...p.el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()).pop();
      const range = document.createRange();
      range.selectNodeContents(text ?? p.el);
      const rects = range.getClientRects();
      const last = rects[rects.length - 1] ?? p.el.getBoundingClientRect();
      x = last.right + W * 0.45;
      y = last.top + last.height * 0.28;
    } else {
      const [fx = 0.9, fy = 0.1] = p.spot.split(/\s+/).map(Number);
      const r = p.el.getBoundingClientRect();
      x = r.left + r.width * fx;
      y = r.top + r.height * fy;
    }
    return keepIn({ x: x + window.scrollX, y: y + window.scrollY });
  };
  const inView = (p: Point, pad = 0) => {
    const y = p.y - window.scrollY;
    return y > 84 - pad && y < window.innerHeight - 48 + pad;
  };
  const perches = (): Perch[] =>
    [...document.querySelectorAll<HTMLElement>('[data-perch]')]
      .filter((el) => window.innerWidth >= Number(el.dataset.perchMin ?? 0) && shown(el))
      .map((el) => ({ el, spot: el.dataset.perch || '0.9 0.1' }));
  const home = (): Point => {
    const r = (moth ?? host!).getBoundingClientRect();
    return { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY };
  };
  /** How big the framed jellyfish is drawn, as a scale of the loose one. */
  const homeScale = () => (moth ? moth.getBoundingClientRect().width / W : 1) || 1;

  /* ---------- bell pulse ---------- */
  const stopWings = () => {
    beat?.kill();
    idle?.kill();
    beat = idle = undefined;
  };
  const beatFast = () => {
    stopWings();
    if (wings) {
      beat = gsap.fromTo(
        wings,
        { scaleX: 1, scaleY: 1 },
        { scaleX: 0.89, scaleY: 1.09, duration: 0.48, ease: 'sine.inOut', yoyo: true, repeat: -1 },
      );
    }
  };
  /** At rest: a calm underwater bell contraction every few seconds. */
  const breathe = () => {
    stopWings();
    if (!wings) return;
    gsap.set(wings, { scaleX: 1, scaleY: 1 });
    const again = () => {
      if (!wings || state !== 'perched') return;
      idle = gsap.to(wings, {
        scaleX: rand(0.92, 0.96),
        scaleY: rand(1.04, 1.07),
        duration: rand(0.85, 1.3),
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 1,
        delay: rand(1.8, 4.5),
        onComplete: again,
      });
    };
    again();
  };

  /* ---------- drift ---------- */
  type FlightOpts = { from?: Point; fromScale?: number; toScale?: number; fade?: 'in' | 'out'; rest?: number; onLand?: () => void };
  const flyTo = (to: Point, o: FlightOpts = {}) => {
    if (!fly) return;
    flight?.kill();
    state = 'flying';
    fly.classList.add('is-out', 'is-flying');
    const a = o.from ?? { x: pos.x, y: pos.y };
    const dx = to.x - a.x;
    const dy = to.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    // a gentle underwater current arc
    const nx = -dy / dist;
    const ny = dx / dist;
    const side = Math.random() < 0.5 ? -1 : 1;
    const bow = clamp(dist * rand(0.18, 0.34), 32, 190) * side;
    const lift = clamp(dist * 0.14, 22, 95);
    const c1 = { x: a.x + dx * 0.32 + nx * bow, y: a.y + dy * 0.32 + ny * bow - lift };
    const c2 = { x: a.x + dx * 0.7 - nx * bow * 0.5, y: a.y + dy * 0.7 - ny * bow * 0.5 - lift * 0.5 };
    const s0 = o.fromScale ?? pos.s;
    const s1 = o.toScale ?? 1;
    const rest = o.rest ?? rand(-10, 10);
    const pulses = Math.max(2, Math.round(dist / 130));
    const drive = { t: 0 };
    let heading = pos.r;
    beatFast();
    flight = gsap.to(drive, {
      t: 1,
      duration: clamp(dist / 320, 1.05, 2.8),
      ease: 'sine.inOut',
      onUpdate: () => {
        const t = drive.t;
        const u = 1 - t;
        const bx = u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x;
        const by = u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y;
        const tx = 3 * u * u * (c1.x - a.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (to.x - c2.x);
        const ty = 3 * u * u * (c1.y - a.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (to.y - c2.y);
        const bob = Math.sin(t * Math.PI * pulses) * 5 * Math.sin(t * Math.PI);
        pos.x = bx + nx * bob;
        pos.y = by + ny * bob;
        let want = (Math.atan2(ty, tx) * 180) / Math.PI + 90;
        // jellyfish lean softly into the current rather than turning sideways
        want = clamp(((want + 540) % 360) - 180, -32, 32);
        const settle = t > 0.78 ? (t - 0.78) / 0.22 : 0;
        want = want * (1 - settle) + rest * settle;
        heading += (want - heading) * 0.14;
        pos.r = heading;
        const height = Math.sin(t * Math.PI);
        pos.s = (s0 + (s1 - s0) * t) * (1 + 0.14 * height);
        pos.o = o.fade === 'in' ? clamp(t / 0.25, 0, 1) : o.fade === 'out' ? clamp((1 - t) / 0.25, 0, 1) : 1;
        fly!.style.setProperty('--lift', height.toFixed(2));
        render();
      },
      onComplete: () => {
        flight = undefined;
        fly?.classList.remove('is-flying');
        fly?.style.setProperty('--lift', '0');
        pos.r = rest;
        pos.s = s1;
        render();
        o.onLand?.();
      },
    });
  };

  const settleOn = (p: Perch) => {
    perch = p;
    state = 'perched';
    busyUntil = performance.now() + 900;
    stopWings();
    if (wings) {
      beat = gsap.fromTo(
        wings,
        { scaleX: 0.94, scaleY: 1.05 },
        { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'sine.out', onComplete: breathe },
      );
    }
  };

  /** Pick somewhere to go: a perch on screen, not the one it is on, not right under the pointer. */
  const choose = (avoid?: Point, allowOffscreen = false, leaving = false): Perch | undefined => {
    const frame = host?.closest('figure');
    const all = perches().filter((p) => p.el !== perch?.el && !(leaving && frame?.contains(p.el)));
    const scored = all.map((p) => ({ p, at: spotOf(p) }));
    const near = scored.filter(({ at }) => inView(at) && (!avoid || Math.hypot(at.x - avoid.x, at.y - avoid.y) > 220));
    if (near.length) return near[Math.floor(Math.random() * near.length)]!.p;
    if (!allowOffscreen || !scored.length) return undefined;
    const mid = window.scrollY + window.innerHeight / 2;
    return scored.sort((m, n) => Math.abs(m.at.y - mid) - Math.abs(n.at.y - mid))[0]!.p;
  };

  /** Something came too close. */
  const startle = (from?: Point) => {
    if (state !== 'perched' || performance.now() < busyUntil) return;
    const next = choose(from);
    if (next) return flyTo(spotOf(next), { onLand: () => settleOn(next) });
    const here = perch;
    if (!here) return;
    const up = keepIn({ x: pos.x + rand(-140, 140), y: pos.y - rand(90, 150) });
    flyTo(up, { rest: pos.r, onLand: () => flyTo(spotOf(here), { onLand: () => settleOn(here) }) });
  };

  /** Its perch has scrolled away (or vanished): turn up somewhere the visitor can see. */
  const follow = () => {
    if (state !== 'perched' || !perch) return;
    const gone = !shown(perch.el);
    if (!gone && inView({ x: pos.x, y: pos.y }, 60)) return;
    const next = choose();
    if (!next) return;
    const to = spotOf(next);
    const above = pos.y < window.scrollY + window.innerHeight / 2;
    const from = keepIn({ x: clamp(to.x + rand(-240, 240), 40, docW() - 40), y: above ? window.scrollY + 40 : window.scrollY + window.innerHeight - 40 });
    flyTo(to, { from, fade: 'in', fromScale: 0.7, onLand: () => settleOn(next) });
  };

  /* ---------- the frame ---------- */
  const setFrame = (empty: boolean) => {
    host?.classList.toggle('is-empty', empty);
    if (label) label.textContent = (empty ? opts.recall : opts.release) ?? '';
    if (caption) caption.textContent = (empty ? opts.freed : opts.pinned) ?? caption.textContent;
    try {
      if (empty) sessionStorage.setItem(KEY, '1');
      else sessionStorage.removeItem(KEY);
    } catch {
      /* private mode: it just won't remember */
    }
  };

  const release = () => {
    if (!fly || !moth || state !== 'pinned') return;
    state = 'flying';
    const at = home();
    const s0 = homeScale();
    // a gentle buoyant pulse out of the specimen frame
    gsap
      .timeline({
        onComplete: () => {
          gsap.set(moth, { clearProps: 'all' });
          Object.assign(pos, { x: at.x, y: at.y, r: 0, s: s0, o: 1 });
          render();
          setFrame(true);
          gutter();
          const next = choose(undefined, true, true);
          const to = next ? spotOf(next) : keepIn({ x: at.x + 190, y: at.y - 220 });
          flyTo(to, { fromScale: s0, onLand: () => (next ? settleOn(next) : (state = 'perched')) });
        },
      })
      .to(moth, { scaleX: 0.88, scaleY: 1.09, y: -8, duration: 0.34, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0)
      .to(moth, { y: -18, duration: 0.22, ease: 'power2.in' }, 0.56);
  };

  const recall = () => {
    if (!fly || state === 'pinned') return;
    const at = home();
    const onScreen = inView({ x: pos.x, y: pos.y }, 80) && state !== 'flying';
    const from = onScreen ? undefined : keepIn({ x: at.x + rand(-300, 300), y: window.scrollY + 40 });
    perch = undefined;
    flyTo(at, {
      from,
      fade: onScreen ? undefined : 'in',
      toScale: homeScale(),
      rest: 0,
      onLand: () => {
        stopWings();
        fly?.classList.remove('is-out');
        setFrame(false);
        state = 'pinned';
      },
    });
  };

  /* ---------- listeners ---------- */
  const near = (e: PointerEvent, radius: number) => Math.hypot(e.clientX + window.scrollX - pos.x, e.clientY + window.scrollY - pos.y) < radius;
  const onMove = (e: PointerEvent) => {
    if (state === 'perched' && e.pointerType === 'mouse' && near(e, 92)) startle({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
  };
  const onDown = (e: PointerEvent) => {
    if (state === 'perched' && near(e, 64)) startle({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
  };
  const onScroll = () => {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(follow, 650);
  };
  /** Layout moves under it (images arriving, a card turning, the letter opening): stay on the perch. */
  const hold = () => {
    if (state !== 'perched' || !perch) return;
    if (!shown(perch.el)) return follow();
    const at = spotOf(perch);
    if (Math.abs(at.x - pos.x) + Math.abs(at.y - pos.y) < 1) return;
    pos.x = at.x;
    pos.y = at.y;
    render();
  };
  const measure = () => {
    W = window.innerWidth < 720 ? 46 : 60;
    fly?.style.setProperty('--w', `${W}px`);
    hold();
  };

  return {
    name: 'wanderer',
    mount(el, options, _env: EffectEnv) {
      host = el;
      opts = options as Opts;
      moth = el.querySelector<HTMLElement>('.lace__moth');
      caption = el.closest('figure')?.querySelector<HTMLElement>('.lace__caption') ?? null;
      if (!moth || !opts.src) return;
      el.style.setProperty('--moth', `url("${opts.src}")`);
      caption?.setAttribute('aria-live', 'polite');

      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lace__release';
      label = document.createElement('span');
      label.className = 'visually-hidden';
      btn.append(label);
      btn.addEventListener('click', () => (state === 'pinned' ? release() : recall()));
      el.append(btn);

      fly = document.createElement('div');
      fly.className = 'wanderer';
      fly.setAttribute('aria-hidden', 'true');
      const img = new Image();
      img.src = opts.src;
      img.alt = '';
      img.decoding = 'async';
      img.width = 519; // moon-jelly.png own proportions
      img.height = 748;
      img.className = 'wanderer__wings';
      wings = img;
      fly.append(img);
      document.body.append(fly);
      measure();

      let free = false;
      try {
        free = sessionStorage.getItem(KEY) === '1';
      } catch {
        /* ignore */
      }
      setFrame(free);
      if (free) {
        // already loose from earlier in this visit: find it somewhere sensible
        const p = choose(undefined, true);
        if (p) {
          const at = spotOf(p);
          Object.assign(pos, { x: at.x, y: at.y, r: rand(-16, 16), s: 1, o: 1 });
          fly.classList.add('is-out');
          render();
          perch = p;
          state = 'perched';
          breathe();
        } else {
          setFrame(false);
        }
      }

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', measure, { passive: true });
      ro = new ResizeObserver(hold);
      ro.observe(document.body);
      watch = window.setInterval(hold, 1200);
    },
    // Reduced motion: it stays pinned, and no button is offered.
    reducedMotion() {},
    unmount() {
      flight?.kill();
      stopWings();
      if (moth) gsap.killTweensOf(moth);
      window.clearTimeout(scrollTimer);
      window.clearInterval(watch);
      ro?.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      fly?.remove();
      btn?.remove();
      host?.classList.remove('is-empty');
      if (caption && opts.pinned) caption.textContent = opts.pinned;
      host = fly = wings = btn = label = perch = ro = undefined;
      moth = caption = null;
      state = 'pinned';
    },
  };
};
export default wanderer;
