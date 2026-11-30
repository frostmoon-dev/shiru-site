import type { EffectFactory } from '../types';
import { gsap, lockScroll } from '../../lib/motion';

/**
 * The intro: roses open in two corners, a butterfly flutters in along a wandering curve, settles
 * in the middle with a few slow wing beats, then lifts away past the roses as the page opens onto
 * the hero. ≤ 3 s, skippable (button or Esc), once per session. No flashes.
 * Reduced motion: the butterfly resting among the roses for a moment, then a plain fade.
 */
const SEEN = 'site:intro-seen';

const introEffect: EffectFactory = () => {
  let tl: gsap.core.Timeline | undefined;
  let el: HTMLElement | undefined;
  let done = false;
  let cap = 0;
  let onKey: ((e: KeyboardEvent) => void) | undefined;

  const finish = () => {
    if (done || !el) return;
    done = true;
    tl?.kill();
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* ignore */
    }
    window.clearTimeout(cap);
    const node = el;
    // CSS transition (compositor) rather than a tween, so a busy main thread can't stretch it.
    node.style.transition = 'opacity 300ms ease-out';
    node.style.opacity = '0';
    window.setTimeout(() => {
      document.documentElement.classList.remove('intro-pending');
      // the wing beats are loose tweens (not on the timeline): stop them with the intro
      gsap.killTweensOf(node.querySelectorAll('.intro__wings, .intro__fly'));
      node.style.opacity = '';
      node.style.transition = '';
      lockScroll(false);
      window.dispatchEvent(new Event('site:intro-done'));
      document.getElementById('main')?.focus({ preventScroll: true });
    }, 300);
    if (onKey) document.removeEventListener('keydown', onKey);
  };

  const start = (target: HTMLElement, burst: boolean) => {
    el = target;
    if (!document.documentElement.classList.contains('intro-pending')) return false;
    window.clearTimeout(window.__introFailsafe);
    // Hard cap: whatever the device does, the intro is over 2.7 s after it starts (+0.3 s fade).
    cap = window.setTimeout(finish, 2700);
    lockScroll(true);
    const skip = target.querySelector<HTMLButtonElement>('[data-intro-skip]');
    skip?.addEventListener('click', finish, { once: true });
    skip?.focus({ preventScroll: true });
    onKey = (e) => e.key === 'Escape' && finish();
    document.addEventListener('keydown', onKey);
    // Spent too long loading? Skip straight to the end so the whole thing stays under 3 s.
    const late = performance.now() > 1800;
    return burst && !late;
  };

  return {
    name: 'intro',
    mount(target, _opts, env) {
      const full = start(target, !env.saveData);
      if (!document.documentElement.classList.contains('intro-pending')) return;
      const fly = target.querySelector<HTMLElement>('.intro__fly');
      const wings = target.querySelector<HTMLElement>('.intro__wings');
      const roses = target.querySelectorAll<HTMLElement>('.intro__roses');
      const s = full ? 1 : 0.6; // arrived late: the same flight, quicker
      const w = window.innerWidth;
      const h = window.innerHeight;

      tl = gsap.timeline({ onComplete: finish });
      // sea-fan botanical specimens drift quietly into the corners
      tl.from(roses, { scale: 0.72, rotate: '-=8', opacity: 0, duration: 1.0 * s, ease: 'power2.out', stagger: 0.16 * s }, 0);
      // calm jellyfish bell contraction while rising on a current
      const pulse = gsap.to(wings, { scaleX: 0.9, scaleY: 1.08, duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      tl.add(() => pulse.kill(), 1.35 * s);
      // drifts upward from the lower left, pauses mid-water, then ascends out of frame
      tl.fromTo(
        fly,
        { x: -0.32 * w, y: 0.42 * h, rotate: -10, scale: 0.72, opacity: 0 },
        {
          keyframes: [
            { x: -0.14 * w, y: 0.16 * h, rotate: -5, scale: 0.88, opacity: 1, duration: 0.55 * s, ease: 'sine.out' },
            { x: 0, y: 0, rotate: 0, scale: 1, duration: 0.65 * s, ease: 'power2.out' },
          ],
        },
        0.08 * s,
      )
        // quiet suspension at center with one soft bell breath
        .fromTo(wings, { scaleX: 1, scaleY: 1 }, { scaleX: 0.93, scaleY: 1.05, duration: 0.42 * s, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.28 * s)
        // buoyant ascent as the folio opens onto the hero
        .add(() => {
          gsap.to(wings, { scaleX: 0.88, scaleY: 1.09, duration: 0.42, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        }, 1.98 * s)
        .to(fly, { x: 0.24 * w, y: -0.52 * h, rotate: 9, scale: 0.76, opacity: 0, duration: 0.62 * s, ease: 'power2.in' }, 1.98 * s);
    },
    unmount() {
      tl?.kill();
      if (el) gsap.killTweensOf(el.querySelectorAll('.intro__wings, .intro__fly'));
      if (onKey) document.removeEventListener('keydown', onKey);
    },
    reducedMotion(target) {
      // No motion: the butterfly at rest among the roses for a moment, then a plain fade.
      if (!start(target, false) && !document.documentElement.classList.contains('intro-pending')) return;
      window.setTimeout(finish, 1200);
    },
  };
};
export default introEffect;
