import type { EffectEnv, EffectFactory } from '../types';

/**
 * Quiet coastal 35mm film dust (Coloratura monograph):
 * whisper-faint paper & sea-mist specks in muted indigo-slate drifting slowly across sunlit linen.
 * Reduced motion: one still frame. Low power: fewer specks, 8 fps.
 */
const PALETTE = [
  '18, 35, 48',  // ai-zome indigo ink
  '22, 90, 107', // ao-midori sea slate
  '72, 96, 109', // coastal slate
  '141, 110, 73', // warm sand-ochre
] as const;

const filmDust: EffectFactory = () => {
  let canvas: HTMLCanvasElement | undefined;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;
  let last = 0;
  let fpsMs = 45;
  let specks = 42;
  let ro: ResizeObserver | undefined;

  const size = () => {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  type Mote = { x: number; y: number; r: number; vx: number; vy: number; a: number; tw: number; rgb: string };
  let motes: Mote[] = [];
  const seed = (w: number, h: number) => {
    motes = Array.from({ length: Math.round(specks * 0.55) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.55 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -(0.04 + Math.random() * 0.12),
      a: 0.05 + Math.random() * 0.11,
      tw: Math.random() * Math.PI * 2,
      rgb: PALETTE[Math.floor(Math.random() * PALETTE.length)]!,
    }));
  };
  const frame = (still = false) => {
    if (!ctx || !canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!motes.length) seed(w, h);
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      if (!still) {
        m.tw += 0.025;
        m.x += m.vx + Math.sin(m.tw) * 0.1;
        m.y += m.vy;
        if (m.y < -8) {
          m.y = h + 8;
          m.x = Math.random() * w;
        }
        if (m.x < -8) m.x = w + 8;
        if (m.x > w + 8) m.x = -8;
      }
      const breath = still ? 0.85 : 0.65 + Math.sin(m.tw) * 0.35;
      const alpha = m.a * breath;
      ctx.fillStyle = `rgba(${m.rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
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
