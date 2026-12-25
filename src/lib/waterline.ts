/**
 * The line between day and night, as an actual string of water: a row of points that pull on each
 * other. Passing through it or scrolling disturbs it, and the reflection below shakes with it (--stir).
 */
import { onMotionChange, prefersReducedMotion } from './env';
import { holding, onHoldChange } from './hold';

const STEP = 9, HALF = 64;

export function mountWaterline(canvas: HTMLCanvasElement, reflection: HTMLElement) {
  const g = canvas.getContext('2d');
  if (!g) return;
  let W = 0, high = new Float32Array(0), speed = new Float32Array(0);
  let raf = 0, last = 0, time = 0, seen = false, stir = 0, shown = -1;

  function size() {
    W = canvas.clientWidth;
    const k = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * k;
    canvas.height = HALF * 2 * k;
    g!.setTransform(k, 0, 0, k, 0, HALF * k);
    high = new Float32Array(Math.ceil(W / STEP) + 2);
    speed = new Float32Array(high.length);
    draw();
  }
  const calm = (i: number) => (prefersReducedMotion() ? 0 : Math.sin(i * 0.11 + time * 0.9) * 1.6 + Math.sin(i * 0.043 - time * 0.6) * 2.2);
  function trace() {
    g!.beginPath();
    for (let i = 0; i < high.length; i++) g!.lineTo(i * STEP, high[i]! + calm(i));
  }
  function draw() {
    g!.clearRect(0, -HALF, W, HALF * 2);
    // day fills the troughs, dusk fills the crests
    for (const [side, colour] of [[-1, '#c3cfca'], [1, '#93a6a1']] as const) {
      g!.save();
      g!.beginPath();
      g!.rect(0, side < 0 ? 0 : -HALF, W, HALF);
      g!.clip();
      trace();
      g!.lineTo(W + STEP, side * HALF * 2);
      g!.lineTo(0, side * HALF * 2);
      g!.fillStyle = colour;
      g!.fill();
      g!.restore();
    }
    const shine = g!.createLinearGradient(0, 0, W, 0);
    for (const [at, a] of [[0, 0], [0.18, 0.85], [0.7, 0.85], [1, 0]] as const) shine.addColorStop(at, `rgb(238 244 241 / ${a})`);
    trace();
    g!.strokeStyle = shine;
    g!.lineWidth = 2;
    g!.stroke();
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    let energy = 0;
    for (let n = 0; n < 3; n++) {
      const d = dt / 3;
      for (let i = 0; i < high.length; i++) {
        const l = high[Math.max(0, i - 1)]!, r = high[Math.min(high.length - 1, i + 1)]!;
        speed[i]! += ((l + r - 2 * high[i]!) * 900 - high[i]! * 9 - speed[i]! * 1.5) * d;
      }
      for (let i = 0; i < high.length; i++) high[i] = Math.max(-40, Math.min(40, high[i]! + speed[i]! * d));
    }
    for (const h of high) energy += Math.abs(h);
    stir += (Math.min(1, energy / high.length / 5) - stir) * Math.min(1, dt * 4);
    if (Math.abs(stir - shown) > 0.012) reflection.style.setProperty('--stir', (shown = stir).toFixed(3));
    draw();
  }
  function run() {
    cancelAnimationFrame(raf);
    if (seen && !document.hidden && !prefersReducedMotion() && !holding()) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else draw();
  }
  function poke(x: number, force: number, wide = 5) {
    if (holding()) return;
    const c = x / STEP;
    for (let i = Math.max(0, Math.floor(c - wide)); i <= Math.min(high.length - 1, c + wide); i++) speed[i]! += force * Math.cos(((i - c) / wide) * 1.57);
  }

  let py = 0, was = scrollY;
  addEventListener('pointermove', (e) => {
    if (!seen) return;
    const y = e.clientY - canvas.getBoundingClientRect().top - HALF, moved = e.clientY - py;
    py = e.clientY;
    if (Math.abs(y) < 60 && Math.abs(moved) < 120) poke(e.clientX, Math.max(-150, Math.min(150, moved * 9 + (Math.random() - 0.5) * 26)));
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    const y = e.clientY - canvas.getBoundingClientRect().top - HALF;
    if (seen && Math.abs(y) < 160) poke(e.clientX, 420, 7);
  }, { passive: true });
  addEventListener('scroll', () => {
    const d = scrollY - was;
    was = scrollY;
    if (seen) for (let n = 0; n < 3; n++) poke(Math.random() * W, Math.max(-110, Math.min(110, d * (0.8 + Math.random()))), 9);
  }, { passive: true });
  document.addEventListener('visibilitychange', run);
  onMotionChange(run);
  onHoldChange(run);
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => ((seen = e!.isIntersecting), run()), { rootMargin: '80px' }).observe(canvas);
}
