import type { EffectEnv, EffectFactory } from '../types';

/**
 * Coloratura caustics: sunlit ao-midori (blue-green) light shafts and drifting underwater
 * caustic ribbons streaming down from the ocean surface, gently dimming as you dive deeper
 * down the page.
 *
 * Reduced motion: one calm, still frame of sunlit surface rays.
 * Low power / small screens: lower resolution & gentler frame cadence.
 */
const caustics: EffectFactory = () => {
  let canvas: HTMLCanvasElement | undefined;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;
  let last = 0;
  let fpsMs = 42; // ~24 fps — silky underwater drift without stressing the GPU
  let t = 0;
  let ro: ResizeObserver | undefined;

  const size = () => {
    if (!canvas) return;
    // Render at a soft, painterly scale (0.45x CSS pixels) so gradients blend like water refraction.
    const scale = 0.45;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
  };

  type Ray = { x: number; spread: number; speed: number; phase: number; hue: string; alpha: number };
  const rays: Ray[] = [
    { x: 0.14, spread: 0.2, speed: 0.24, phase: 0.2, hue: '66, 188, 198', alpha: 0.11 },
    { x: 0.34, spread: 0.24, speed: 0.19, phase: 1.7, hue: '126, 236, 226', alpha: 0.095 },
    { x: 0.54, spread: 0.22, speed: 0.27, phase: 3.1, hue: '54, 162, 184', alpha: 0.115 },
    { x: 0.74, spread: 0.26, speed: 0.21, phase: 4.5, hue: '157, 232, 223', alpha: 0.085 },
    { x: 0.88, spread: 0.18, speed: 0.17, phase: 5.4, hue: '223, 201, 142', alpha: 0.045 },
  ];

  const draw = (time: number) => {
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Gently attenuate surface rays as the visitor dives deeper down the page
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const depth = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    const surfaceStrength = 1 - depth * 0.42;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Diagonal sunlit water shafts from above
    for (const r of rays) {
      const sway = Math.sin(time * r.speed + r.phase) * 0.055;
      const pulse = 0.72 + Math.sin(time * (r.speed * 1.6) + r.phase * 1.3) * 0.28;
      const topX = (r.x + sway) * w;
      const botX = topX + w * 0.14 + Math.cos(time * 0.15 + r.phase) * w * 0.04;
      const topHalf = w * r.spread * 0.22;
      const botHalf = w * r.spread * 0.65;
      const rayH = h * (0.72 + Math.sin(time * 0.2 + r.phase) * 0.08);
      const a = r.alpha * pulse * surfaceStrength;

      const grad = ctx.createLinearGradient(topX, 0, botX, rayH);
      grad.addColorStop(0, `rgba(${r.hue}, ${(a * 1.15).toFixed(4)})`);
      grad.addColorStop(0.45, `rgba(${r.hue}, ${(a * 0.55).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${r.hue}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - topHalf, -10);
      ctx.lineTo(topX + topHalf, -10);
      ctx.lineTo(botX + botHalf, rayH);
      ctx.lineTo(botX - botHalf, rayH);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Soft drifting pelagic caustic waves (delicate harmonic ribbons)
    for (let i = 0; i < 3; i++) {
      const yBase = h * (0.18 + i * 0.28);
      const amp = h * (0.035 + i * 0.01);
      const phase = time * (0.28 - i * 0.05) + i * 2.1;
      const waveAlpha = (0.042 - i * 0.008) * (0.85 + depth * 0.3);

      ctx.strokeStyle = i === 2 ? `rgba(223, 201, 142, ${(waveAlpha * 0.7).toFixed(4)})` : `rgba(126, 236, 226, ${waveAlpha.toFixed(4)})`;
      ctx.lineWidth = Math.max(1.2, h * 0.012);
      ctx.beginPath();
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const px = (s / steps) * w;
        const py =
          yBase +
          Math.sin(s * 0.55 + phase) * amp +
          Math.cos(s * 0.32 - phase * 0.7) * (amp * 0.55);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < fpsMs) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.04;
    last = now;
    t += dt;
    draw(t);
  };

  const setup = (el: HTMLElement, env: EffectEnv) => {
    if (!(el instanceof HTMLCanvasElement)) return false;
    canvas = el;
    ctx = el.getContext('2d');
    if (env.lowPower || env.small) fpsMs = 110;
    size();
    ro = new ResizeObserver(() => size());
    ro.observe(el);
    return true;
  };

  return {
    name: 'caustics',
    mount(el, _opts, env) {
      if (!setup(el, env)) return;
      draw(1.2);
      raf = requestAnimationFrame(loop);
    },
    reducedMotion(el, _opts, env) {
      if (setup(el, env)) draw(1.2);
    },
    unmount() {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      ro?.disconnect();
      ctx?.clearRect(0, 0, canvas?.width ?? 0, canvas?.height ?? 0);
      canvas = undefined;
      ctx = null;
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    },
    resume() {
      if (!raf && canvas) raf = requestAnimationFrame(loop);
    },
  };
};

export default caustics;
