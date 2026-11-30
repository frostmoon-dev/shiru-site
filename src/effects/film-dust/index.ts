import type { EffectEnv, EffectFactory } from '../types';

/**
 * Bioluminescent plankton & rising micro-bubbles (Coloratura / Luminescent Creatures):
 * luminous specks in aqua-cyan, moonlit pearl, celesta gold and rare coral glints drifting
 * softly upward on an ocean current, with occasional tiny translucent bubbles.
 * Reduced motion: one still frame of calm bioluminescence. Low power: fewer motes, 8 fps.
 */
const PALETTE = [
  '126, 236, 226', // luciférine aqua
  '126, 236, 226',
  '226, 245, 242', // moonlit sea-pearl
  '223, 201, 142', // celesta gold
  '240, 179, 164', // deep-sea coral spark
] as const;

const filmDust: EffectFactory = () => {
  let canvas: HTMLCanvasElement | undefined;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;
  let last = 0;
  let fpsMs = 33;
  let specks = 68;
  let ro: ResizeObserver | undefined;

  const size = () => {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  type Mote = { x: number; y: number; r: number; vx: number; vy: number; a: number; tw: number; rgb: string; bubble: boolean };
  let motes: Mote[] = [];
  const seed = (w: number, h: number) => {
    motes = Array.from({ length: Math.round(specks * 0.65) }, () => {
      const bubble = Math.random() < 0.16;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: bubble ? 1.8 + Math.random() * 2.6 : 0.7 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.22,
        vy: bubble ? -(0.22 + Math.random() * 0.35) : -(0.06 + Math.random() * 0.22),
        a: bubble ? 0.16 + Math.random() * 0.22 : 0.16 + Math.random() * 0.38,
        tw: Math.random() * Math.PI * 2,
        rgb: PALETTE[Math.floor(Math.random() * PALETTE.length)]!,
        bubble,
      };
    });
  };
  const frame = (still = false) => {
    if (!ctx || !canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!motes.length) seed(w, h);
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      if (!still) {
        m.tw += 0.04;
        m.x += m.vx + Math.sin(m.tw) * 0.16;
        m.y += m.vy;
        if (m.y < -8) {
          m.y = h + 8;
          m.x = Math.random() * w;
        }
        if (m.x < -8) m.x = w + 8;
        if (m.x > w + 8) m.x = -8;
      }
      const glint = still ? 0.9 : 0.55 + Math.sin(m.tw * 1.45) * 0.45;
      const alpha = m.a * glint;
      if (m.bubble) {
        ctx.strokeStyle = `rgba(210, 246, 244, ${(alpha * 0.9).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.stroke();
        // tiny sunlit crescent glint on upper-left of each bubble
        ctx.fillStyle = `rgba(235, 252, 250, ${(alpha * 0.8).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x - m.r * 0.32, m.y - m.r * 0.32, Math.max(0.5, m.r * 0.22), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // soft bioluminescent halo around brighter plankton
        if (m.r > 1.55) {
          ctx.fillStyle = `rgba(${m.rgb}, ${(alpha * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${m.rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < fpsMs) return;
    last = now;
    frame();
  };

  const setup = (el: HTMLElement, env: EffectEnv) => {
    if (!(el instanceof HTMLCanvasElement)) return false;
    canvas = el;
    ctx = el.getContext('2d');
    if (env.lowPower || env.small) {
      fpsMs = 125;
      specks = 32;
    }
    size();
    ro = new ResizeObserver(() => size());
    ro.observe(el);
    return true;
  };

  return {
    name: 'film-dust',
    mount(el, _opts, env) {
      if (!setup(el, env)) return;
      raf = requestAnimationFrame(loop);
    },
    reducedMotion(el, _opts, env) {
      if (setup(el, env)) frame(true);
    },
    unmount() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro?.disconnect();
      ctx?.clearRect(0, 0, canvas?.width ?? 0, canvas?.height ?? 0);
      canvas = undefined;
      ctx = null;
      motes = [];
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    resume() {
      if (!raf && canvas) raf = requestAnimationFrame(loop);
    },
  };
};
export default filmDust;
