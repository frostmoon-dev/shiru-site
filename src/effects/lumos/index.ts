import type { EffectEnv, EffectFactory } from '../types';

/**
 * Luciférine (lumos): the cursor carries a bioluminescent ocean light. A pale aqua-pearl tip
 * sits on the pointer, an ethereal water-light halo trails it, opalescent plankton sparks drift
 * off its wake, and clicking sends a gentle concentric sonar ripple across the water.
 *
 * Mouse/trackpad only. The system cursor stays visible: people who enlarge it still need it.
 * Reduced motion: the light follows the pointer exactly, with no motes, ripples or flare.
 */
type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; rgb: string };
type Ripple = { x: number; y: number; life: number; max: number; maxR: number };

const MOTE_COLORS = ['126, 236, 226', '214, 250, 246', '223, 201, 142', '240, 179, 164'] as const;

const lumos: EffectFactory = () => {
  let host: HTMLElement | undefined;
  let core: HTMLElement | undefined;
  let halo: HTMLElement | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;
  let last = 0;
  let calm = false;
  let motesOn = true;
  const motes: Mote[] = [];
  const ripples: Ripple[] = [];
  const p = { x: -999, y: -999 };
  const h = { x: -999, y: -999 };

  const place = (el: HTMLElement, x: number, y: number) => (el.style.transform = `translate3d(${x}px, ${y}px, 0)`);

  const resize = () => {
    if (!canvas) return;
    canvas.width = document.documentElement.clientWidth;
    canvas.height = document.documentElement.clientHeight;
  };
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    h.x += (p.x - h.x) * (calm ? 1 : 0.18);
    h.y += (p.y - h.y) * (calm ? 1 : 0.18);
    if (halo) place(halo, h.x, h.y);
    let busy = Math.abs(p.x - h.x) + Math.abs(p.y - h.y) > 0.3;
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // expanding concentric sonar ripples on click
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]!;
        rp.life += dt;
        if (rp.life >= rp.max) {
          ripples.splice(i, 1);
          continue;
        }
        const progress = rp.life / rp.max;
        const ease = 1 - Math.pow(1 - progress, 3);
        const radius = 6 + ease * rp.maxR;
        const alpha = (1 - progress) * 0.42;
        ctx.strokeStyle = `rgba(126, 236, 226, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.2 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        if (progress > 0.16) {
          const p2 = (progress - 0.16) / 0.84;
          const r2 = 4 + (1 - Math.pow(1 - p2, 3)) * (rp.maxR * 0.68);
          ctx.strokeStyle = `rgba(223, 201, 142, ${((1 - p2) * 0.24).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, r2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // bioluminescent wake sparks
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i]!;
        m.life += dt;
        if (m.life >= m.max) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const k = 1 - m.life / m.max;
        ctx.fillStyle = `rgba(${m.rgb}, ${(0.62 * k).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * (0.45 + k * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      busy ||= motes.length > 0 || ripples.length > 0;
    }
    raf = busy ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !host) return;
    host.classList.add('is-lit');
    p.x = e.clientX;
    p.y = e.clientY;
    if (h.x < -900) {
      h.x = p.x;
      h.y = p.y;
    }
    if (core) place(core, p.x, p.y);
    if (motesOn && Math.random() < 0.38 && motes.length < 44) {
      motes.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 32,
        vy: -12 - Math.random() * 28,
        life: 0,
        max: 0.55 + Math.random() * 0.75,
        r: 0.7 + Math.random() * 1.4,
        rgb: MOTE_COLORS[Math.floor(Math.random() * MOTE_COLORS.length)]!,
      });
    }
    wake();
  };
  const onLeave = () => host?.classList.remove('is-lit');
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm || !halo) return;
    halo.classList.remove('is-flaring');
    void halo.offsetWidth;
    halo.classList.add('is-flaring');
    if (motesOn && ripples.length < 6) {
      ripples.push({ x: e.clientX, y: e.clientY, life: 0, max: 0.95, maxR: 72 });
      wake();
    }
  };

  const build = (el: HTMLElement, env: EffectEnv, reduced: boolean) => {
    if (env.coarsePointer) return;
    host = el;
    calm = reduced;
    motesOn = !reduced && !env.lowPower;
    el.classList.add('lumos');
    halo = document.createElement('div');
    halo.className = 'lumos__halo';
    core = document.createElement('div');
    core.className = 'lumos__core';
    el.append(halo, core);
    if (motesOn) {
      canvas = document.createElement('canvas');
      canvas.className = 'lumos__motes';
      el.prepend(canvas);
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize, { passive: true });
    }
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
  };

  return {
    name: 'lumos',
    mount(el, _opts, env) {
      build(el, env, false);
    },
    reducedMotion(el, _opts, env) {
      build(el, env, true);
    },
    unmount() {
      cancelAnimationFrame(raf);
      raf = 0;
      motes.length = 0;
      ripples.length = 0;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      canvas?.remove();
      core?.remove();
      halo?.remove();
      host?.classList.remove('lumos', 'is-lit');
      canvas = core = halo = host = undefined;
      ctx = null;
    },
  };
};
export default lumos;
