/**
 * Sand on a singing plate (Ernst Chladni, 1787). When a note sounds, the grains are shaken off
 * every part of the plate that moves and gather along the lines that don't. As the note fades they
 * drift on, and settle into a drawing of the thing the note belongs to.
 */
import { compile, dpr, prefersReducedMotion, whileVisible } from './env';

const VS = `#version 300 es
in vec2 p; uniform float uSize; flat out float shade;
void main(){ gl_Position = vec4(p * 2. - 1., 0., 1.); gl_Position.y *= -1.; gl_PointSize = uSize;
  shade = .82 + .18 * fract(float(gl_VertexID) * .618); }`;
const FS = `#version 300 es
precision highp float; flat in float shade; uniform float uSize; out vec4 c;
void main(){ float d = length(gl_PointCoord - .5) * uSize; float a = 1. - smoothstep(uSize * .5 - .8, uSize * .5 + .2, d);
  c = vec4(vec3(.902, .925, .918) * shade, 1.) * a * .92; }`;

/** Higher notes shake the plate into finer pieces. */
const MODES: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [2, 7], [4, 7]];

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function mountSand(canvas: HTMLCanvasElement, files: string[]) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const prog = gl && compile(gl, VS, FS);
  if (!gl || !prog) return;
  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uSize = gl.getUniformLocation(prog, 'uSize');

  const N = 12000; // grains per drawing (scripts/art/make_art.py)
  const pos = new Float32Array(N * 2); // what is drawn
  const from = new Float32Array(N * 2);
  const base = new Float32Array(N * 2); // an even scatter, in the same serpentine order as the files
  const push = new Float32Array(N * 2); // grains brushed aside by the pointer
  const seed = Float32Array.from({ length: N }, () => Math.random());
  const cols = 56;
  for (let k = 0; k < N; k++) {
    const c = Math.floor((k / N) * cols), r = ((k / N) * cols) % 1;
    base[k * 2] = (c + Math.random()) / cols;
    base[k * 2 + 1] = c % 2 ? 1 - r : r;
  }
  pos.set(base);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, pos.byteLength, gl.DYNAMIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const figures = MODES.map(() => undefined as Float32Array | undefined);
  const pictures = files.map(() => undefined as Promise<Float32Array> | undefined);

  function figure(i: number) {
    if (figures[i]) return figures[i]!;
    const [n, m] = MODES[i]!;
    const out = new Float32Array(base);
    const A = n * Math.PI, B = m * Math.PI;
    for (let k = 0; k < N; k++) {
      let x = out[k * 2]!, y = out[k * 2 + 1]!;
      for (let it = 0; it < 14; it++) {
        const f = Math.cos(A * x) * Math.cos(B * y) - Math.cos(B * x) * Math.cos(A * y);
        const fx = -A * Math.sin(A * x) * Math.cos(B * y) + B * Math.sin(B * x) * Math.cos(A * y);
        const fy = -B * Math.cos(A * x) * Math.sin(B * y) + A * Math.cos(B * x) * Math.sin(A * y);
        const g = f / (fx * fx + fy * fy + 0.6);
        x -= Math.max(-0.03, Math.min(0.03, g * fx));
        y -= Math.max(-0.03, Math.min(0.03, g * fy));
        x = Math.min(1, Math.max(0, x));
        y = Math.min(1, Math.max(0, y));
      }
      const spread = 0.008;
      out[k * 2] = 0.04 + 0.92 * (x + (Math.random() + Math.random() - 1) * spread);
      out[k * 2 + 1] = 0.04 + 0.92 * (y + (Math.random() + Math.random() - 1) * spread);
    }
    return (figures[i] = out);
  }
  function picture(i: number) {
    return (pictures[i] ??= fetch(files[i]!)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        const v = new Uint16Array(b), out = new Float32Array(N * 2);
        for (let k = 0; k < N; k++) {
          out[k * 2] = v[k * 2]! / 65535;
          out[k * 2 + 1] = v[k * 2 + 1]! / 65535;
        }
        return out;
      })
      .catch(() => {
        pictures[i] = undefined;
        return figure(i); // no picture: the figure itself is worth looking at
      }));
  }

  let W = 0, visible = false, raf = 0, t0 = 0, last = 0;
  let current = -1;
  let fig: Float32Array | undefined, pic: Float32Array | undefined;
  let pointer: { x: number; y: number } | undefined;
  const RING = 1.15, HOLD = 0.75, SETTLE = 2.1;

  function paint() {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, pos);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.uniform1f(uSize, Math.max(1.5, (W / 640) * 2.9) * dpr());
    gl!.drawArrays(gl!.POINTS, 0, N);
  }

  function frame(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    const s = (t - t0) / 1000;
    const shake = s < RING ? 0.013 * Math.sin(Math.min(1, s / 0.25) * 1.57) : 0.013 * Math.exp(-(s - RING) * 3.2);
    const calm = Math.exp(-dt * 2.6);
    let busy = s < RING + HOLD + SETTLE + 0.9 || !pic;
    for (let k = 0; k < N; k++) {
      const i = k * 2, r = seed[k]!;
      let x = from[i]!, y = from[i + 1]!;
      if (fig) {
        const a = ease(Math.min(1, Math.max(0, (s - r * 0.3) / (RING - 0.3))));
        x += (fig[i]! - x) * a;
        y += (fig[i + 1]! - y) * a;
        if (pic) {
          const b = ease(Math.min(1, Math.max(0, (s - RING - HOLD - r * 0.8) / SETTLE)));
          x += (pic[i]! - x) * b;
          y += (pic[i + 1]! - y) * b;
        }
      }
      if (shake > 0.0004) {
        x += (Math.random() - 0.5) * shake;
        y += (Math.random() - 0.5) * shake;
      }
      if (pointer) {
        const dx = x + push[i]! - pointer.x, dy = y + push[i + 1]! - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 0.0049) {
          const d = Math.sqrt(d2) + 1e-4, f = ((0.07 - d) / d) * 0.5;
          push[i]! += dx * f;
          push[i + 1]! += dy * f;
        }
      }
      if (push[i] || push[i + 1]) {
        push[i]! *= calm;
        push[i + 1]! *= calm;
        if (Math.abs(push[i]!) + Math.abs(push[i + 1]!) < 2e-4) push[i] = push[i + 1] = 0;
        else busy = true;
      }
      pos[i] = x + push[i]!;
      pos[i + 1] = y + push[i + 1]!;
    }
    paint();
    if (visible && (busy || pointer)) raf = requestAnimationFrame(frame);
    else raf = 0;
  }
  const wake = () => {
    if (raf || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  async function show(i: number) {
    current = i;
    void picture((i + 1) % files.length); // have the next one ready
    if (prefersReducedMotion()) {
      const p = await picture(i);
      if (current !== i) return;
      fig = pic = p;
      pos.set(p);
      push.fill(0);
      paint();
      return;
    }
    from.set(pos);
    push.fill(0);
    fig = figure(i);
    pic = undefined;
    t0 = performance.now();
    wake();
    const p = await picture(i);
    if (current !== i) return;
    // a slow network just means the figure is held a little longer
    t0 = Math.max(t0, performance.now() - (RING + HOLD) * 1000);
    pic = p;
    wake();
  }

  new ResizeObserver(() => {
    W = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(W * dpr());
    gl.viewport(0, 0, canvas.width, canvas.height);
    paint();
  }).observe(canvas);
  whileVisible(canvas, (v) => {
    visible = v;
    if (v) wake();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  if (!prefersReducedMotion()) {
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      pointer = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      wake();
    });
    for (const ev of ['pointerleave', 'pointerup', 'pointercancel'] as const) canvas.addEventListener(ev, () => (pointer = undefined));
  }
  return { show };
}
