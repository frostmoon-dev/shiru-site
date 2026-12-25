/**
 * The weight of the water on the way down. With a mouse or a trackpad the page has inertia (Lenis) and
 * GSAP keeps time for whatever is tied to the scroll. Neither is downloaded on a touch screen, which has
 * an inertia of its own, or by people who asked for less motion.
 *
 * Only the wheel is smoothed. Links, the keyboard, the scrollbar and "Swim back up" stay the browser's.
 */
import type Lenis from 'lenis';
import { measureDepth, riverbed, tellDepth } from './depth';
import { onMotionChange, prefersReducedMotion } from './env';
import { holding, onHoldChange } from './hold';

let lenis: Lenis | undefined;
let engine: Promise<{ start: () => Lenis }> | undefined;

const wanted = () => matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion() && !holding();

async function load() {
  const [{ default: Smooth }, { gsap }, { ScrollTrigger }] = await Promise.all([import('lenis'), import('gsap'), import('gsap/ScrollTrigger')]);
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((seconds) => lenis?.raf(seconds * 1000));
  ScrollTrigger.create({ start: 0, end: riverbed, onUpdate: tellDepth, onRefresh: tellDepth });

  // "By day" and what is under it slide apart as the line goes by, and meet when it is in the middle of the
  // screen. Scrolling fast drags them over; they straighten up in their own time.
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const far = 0.035; // of the screen. Any further and the tails of the "y" are lost in what is under them
    const upright: (() => void)[] = [];
    for (const [word, way] of [['.day .line__word', 1], ['.line__word--under', -1]] as const) {
      const lean = gsap.quickTo(word, 'skewX', { duration: 0.9, ease: 'power3' });
      upright.push(() => lean(0));
      const aside = () => innerWidth * far, home = 0;
      gsap.fromTo(word, { x: way > 0 ? aside : home }, {
        x: way > 0 ? home : aside,
        ease: 'none',
        scrollTrigger: {
          trigger: '.line__wave', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true,
          onUpdate: (self) => lean(way * Math.max(-8, Math.min(8, self.getVelocity() / -260))),
        },
      });
    }
    const rest = () => upright.forEach((up) => up());
    ScrollTrigger.addEventListener('scrollEnd', rest);
    return () => ScrollTrigger.removeEventListener('scrollEnd', rest);
  });
  return {
    start() {
      // a letter that is longer than its box scrolls by itself
      const l = new Smooth({ lerp: 0.09, prevent: (node) => node.tagName === 'TEXTAREA' });
      l.on('scroll', ScrollTrigger.update);
      return l;
    },
  };
}

async function settle() {
  if (!wanted()) {
    lenis?.destroy();
    lenis = undefined;
    return;
  }
  const { start } = await (engine ??= load());
  if (wanted()) lenis ??= start();
}

/** Stop drifting: something else is about to move the page. */
const letGo = () => lenis?.scrollTo(scrollY, { immediate: true, force: true });

export function mountDescent() {
  measureDepth();
  tellDepth();
  // the plain way, which is all a phone needs; where GSAP runs as well, the second to ask finds nothing new
  addEventListener('scroll', tellDepth, { passive: true });
  new ResizeObserver(() => (measureDepth(), tellDepth())).observe(document.body);
  // a key, a link or the scrollbar is the visitor taking over
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, letGo, { capture: true, passive: true });
  const again = () => void settle().catch(() => {}); // not loaded: the page scrolls as any page does
  onMotionChange(again);
  onHoldChange(again);
  if (document.readyState === 'complete') again();
  else addEventListener('load', again, { once: true });
}
