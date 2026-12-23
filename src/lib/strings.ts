/**
 * The string field: a name spelled out by piano strings.
 *
 * Every string hangs still except where it passes through a letter. There it vibrates, and a
 * vibrating string looks like a translucent spindle, darkest at its two turning points. A few
 * dozen of those side by side read as type. Below the waterline the whole thing is reflected in a
 * river. Move across the strings to pluck them.
 *
 * One full-screen fragment shader. Two small textures feed it: the letter mask (one column per
 * string) and the state of each pluck.
 */
import { compile, dpr, onMotionChange, prefersReducedMotion, whileVisible } from './env';
import { degree, note } from './piano';

type Glyphs = { cap: number; glyphs: { w: number; adv: number; d: string }[] };

const ROWS = 512;

const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 frag;
uniform vec2 uRes;      // css px
uniform float uDpr, uTime, uCount, uWater, uGo;
uniform sampler2D uMask, uPluck;
uniform vec4 uDrop[4];  // ripples: x, y, age, strength

const vec3 SKY = vec3(.859, .886, .886), HAZE = vec3(.745, .796, .804);
const vec3 INK = vec3(.071, .145, .176), SHALLOW = vec3(.478, .573, .596), DEEP = vec3(.063, .137, .169);

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

// how dark the strings make this point: x, y in css px, y down
float strings(vec2 p, float soft){
  float gap = uRes.x / uCount, here = floor(p.x / gap), dark = 0.;
  for (float k = -2.; k <= 2.; k++) {
    float j = here + k;
    if (j < 0. || j >= uCount) continue;
    ivec2 at = ivec2(int(j), 0);
    vec4 pl = texelFetch(uPluck, at, 0);                 // swing, where, phase, letter strength
    float y = p.y / uRes.y;
    float letter = texture(uMask, vec2((j + .5) / uCount, y)).r * pl.w;
    letter *= .93 + .07 * sin(uTime * 1.7 + j * .9 + y * 5.);
    float bow = y < pl.y ? y / pl.y : (1. - y) / (1. - pl.y); // a plucked string is a triangle…
    bow = mix(bow, sin(3.14159 * clamp(y, 0., 1.)), .55);     // …that rounds off as it rings
    float x = (j + .5) * gap + pl.x * bow * gap * 2.1 * sin(pl.z);
    float swing = letter * gap * .47 + abs(pl.x) * bow * gap * .55;
    float d = abs(p.x - x);
    float wire = mix(1.05, .5, j / uCount) * min(1., gap / 7.);              // bass strings are thicker
    float line = 1. - smoothstep(wire - soft * .5, wire + soft, d + soft * .3);
    float still = line * mix(.40, .9, clamp(abs(pl.x) * 3., 0., 1.)) * (1. - smoothstep(.4, 2., swing));
    float u = d / max(swing, .001);
    float body = (1. - smoothstep(swing - soft * .6, swing + soft * .6, d)) * smoothstep(.2, min(1.6, gap * .3), swing);
    body *= mix(.80, 1., smoothstep(.45, .95, u)) * mix(.55, 1., clamp(letter * 1.4, 0., 1.));
    dark = max(dark, max(still, body));
  }
  return dark;
}

vec3 sky(vec2 p){
  float y = p.y / uRes.y, fog = noise(vec2(p.x * .0016 + uTime * .012, p.y * .004)) ;
  return mix(SKY, HAZE, smoothstep(0., 1., y * .9 + fog * .28 - .12));
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float shore = uWater * uRes.y;
  vec3 col;
  if (uWater > 1.5) { // no river: the strings fade into the page below
    float out_ = smoothstep(.88, 1., p.y / uRes.y);
    col = mix(mix(sky(p), SKY, out_), INK, strings(p, 1. / uDpr) * (1. - out_));
  } else if (p.y < shore) {
    col = mix(sky(p), INK, strings(p, 1. / uDpr));
  } else {
    float depth = (p.y - shore) / max(uRes.y - shore, 1.);
    float far = p.y - shore;
    float near = 1. / (1. + 26. * depth);                // waves pack together towards the far bank
    float t = uTime * .55;
    float w1 = noise(vec2(p.x * .006 + t * .22, far * (.10 * near + .018) - t)) - .5;
    float w2 = noise(vec2(p.x * .022 - t * .3, far * (.32 * near + .055) - t * 1.7)) - .5;
    float wave = w1 * 1.3 + w2 * .7;
    for (int i = 0; i < 4; i++) {
      vec4 r = uDrop[i];
      vec2 q = (p - r.xy) * vec2(1., 2.4);
      float dist = length(q), front = r.z * 150.;
      wave += r.w * sin((dist - front) * .11) * exp(-pow((dist - front) / 46., 2.)) * exp(-r.z * 1.1);
    }
    vec2 m = vec2(p.x + wave * (5. + 40. * depth), shore - far * 1.12 - wave * (3. + 60. * depth));
    float s = strings(m, 1. / uDpr + 1.6 * depth + .3);
    vec3 up = mix(sky(vec2(m.x, max(m.y, 0.))), INK, s * .92);
    float glance = pow(1. - clamp(depth * 1.05, 0., 1.), 2.4);
    vec3 body = mix(SHALLOW, DEEP, smoothstep(0., .50, depth));
    col = mix(body, up, .10 * (1. - smoothstep(.55, 1., depth)) + .72 * glance);
    col += (wave * .13) * glance + max(wave - .34, 0.) * .10 * (1. - depth);
    col = mix(col, DEEP, smoothstep(.62, 1., depth));
    col = mix(col, vec3(.93, .95, .95), .5 * (1. - smoothstep(0., 1.6, far)) * uGo);
  }
  frag = vec4(col + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 160., 1.);
}`;

export function mountStrings(root: HTMLElement, word: Glyphs) {
  const canvas = root.querySelector('canvas')!;
  const river = root.dataset.river !== undefined;
  const slot = root.querySelector<HTMLElement>('[data-name-slot]')!;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const prog = gl && compile(gl, VS, FS);
  if (!gl || !prog) return; // the drawn name stays

  gl.useProgram(prog);
  const u = Object.fromEntries(['uRes', 'uDpr', 'uTime', 'uCount', 'uWater', 'uGo', 'uMask', 'uPluck', 'uDrop'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const tex = [0, 1].map((unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const f = unit ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return unit;
  });
  gl.uniform1i(u.uMask!, tex[0]!);
  gl.uniform1i(u.uPluck!, tex[1]!);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  let W = 0, H = 0, N = 0, shore0 = 1;
  let state = new Float32Array(0); // 4 per string: swing, where, phase, letter strength
  const drops = new Float32Array(16).fill(99);
  let drop = 0;
  let still = prefersReducedMotion();
  let start = 0; // when the first hammer fell
  let raf = 0;
  let last = 0;

  /** Draws the letters, then reads one column per string. */
  function letters() {
    const r = root.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    const box = { x: s.left - r.left, y: s.top - r.top, w: s.width, h: s.height };
    const c = document.createElement('canvas');
    c.width = W;
    c.height = ROWS;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.scale(1, ROWS / H);
    const inkW = word.glyphs.reduce((a, b) => a + b.w, 0);
    const gaps = word.glyphs.length - 1;
    // fill the height, but never let the letters get closer than a fraction of their width
    const min = river ? 0.2 : 0.16;
    const sx = Math.min(box.h / word.cap, box.w / (inkW * (1 + (min * gaps) / word.glyphs.length)));
    const sy = Math.min(box.h / word.cap, sx * 2.3); // on a narrow screen the strings stretch the letters
    const space = Math.min((box.w - inkW * sx) / gaps, (inkW / word.glyphs.length) * sx * 0.62);
    let x = box.x;
    for (const gl of word.glyphs) {
      g.save();
      g.translate(x, box.y + box.h);
      g.scale(sx, sy);
      g.fill(new Path2D(gl.d));
      g.restore();
      x += gl.w * sx + space;
    }
    const px = g.getImageData(0, 0, W, ROWS).data;
    const out = new Uint8Array(N * ROWS);
    const gap = W / N;
    const col = new Float32Array(ROWS);
    const reach = Math.max(2, Math.round((Math.min(9, 5 + H / 200) * ROWS) / H)); // the spindle's taper
    for (let j = 0; j < N; j++) {
      const a = Math.floor((j + 0.2) * gap), b = Math.max(a + 1, Math.floor((j + 0.8) * gap));
      for (let y = 0; y < ROWS; y++) {
        let sum = 0;
        for (let i = a; i < b; i++) sum += px[(y * W + i) * 4 + 3]!;
        col[y] = sum / (b - a) > 118 ? 1 : 0;
      }
      let acc = 0;
      for (let y = -reach; y < ROWS; y++) {
        if (y + reach < ROWS) acc += col[y + reach]!;
        if (y - reach - 1 >= 0) acc -= col[y - reach - 1]!;
        if (y >= 0) out[y * N + j] = Math.round(255 * Math.sin((Math.min(1, acc / (2 * reach + 1)) * Math.PI) / 2) ** 1.4 * (col[y]! ? 1 : 0.55));
      }
    }
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, N, ROWS, 0, gl!.RED, gl!.UNSIGNED_BYTE, out);
  }

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h || (w === W && Math.abs(h - H) < 1)) return;
    // phones resize the viewport as the address bar slides away: only a new width restarts anything
    W = w;
    H = h;
    const n = Math.round(W / (river ? (W < 700 ? 6 : 9) : W < 700 ? 3 : 5.5));
    if (n !== N) {
      N = n;
      state = new Float32Array(N * 4);
      for (let j = 0; j < N; j++) state.set([0, 0.4, 0, 0], j * 4);
    }
    canvas.width = Math.round(W * dpr());
    canvas.height = Math.round(H * dpr());
    gl!.viewport(0, 0, canvas.width, canvas.height);
    const s = slot.getBoundingClientRect();
    shore0 = river ? (s.bottom - root.getBoundingClientRect().top + 10) / H : 2;
    letters();
    draw(performance.now());
  }

  function pluck(j: number, power: number, where: number) {
    state[j * 4] = Math.min(1, Math.max(state[j * 4]!, power));
    state[j * 4 + 1] = Math.min(0.9, Math.max(0.1, where));
    state[j * 4 + 2] = 0.5;
  }

  let settled = false;
  function draw(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    const since = (t - start) / 1000;
    for (let j = 0; j < N; j++) {
      const i = j * 4;
      // the opening: one hammer blow runs from the bass to the treble and the letters start to ring
      const local = since - 0.25 - (j / N) * 0.9;
      if (still || settled) state[i + 3] = 1;
      else {
        state[i + 3] = local < 0 ? 0 : 1 - Math.exp(-local * 3.4) * Math.cos(local * 9);
        if (local > 0 && local - dt <= 0) pluck(j, 0.75, 0.35);
      }
      if (state[i]! > 0.002) {
        state[i]! *= Math.exp(-dt * (1.5 + (j / N) * 1.6));
        state[i + 2]! += dt * (34 + (j / N) * 22);
      } else state[i] = 0;
    }
    if (since > 4) settled = true;
    for (let k = 0; k < 4; k++) drops[k * 4 + 2]! += dt;

    gl!.activeTexture(gl!.TEXTURE1);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA32F, N, 1, 0, gl!.RGBA, gl!.FLOAT, state);
    // the river rises as you go down
    const gone = Math.min(1, Math.max(0, -root.getBoundingClientRect().top / H));
    gl!.uniform2f(u.uRes!, W, H);
    gl!.uniform1f(u.uDpr!, canvas.width / W);
    gl!.uniform1f(u.uTime!, still ? 12 : (t / 1000) % 3600);
    gl!.uniform1f(u.uCount!, N);
    gl!.uniform1f(u.uWater!, river ? shore0 - (still ? 0 : gone * 0.34) : 2);
    gl!.uniform1f(u.uGo!, 1);
    gl!.uniform4fv(u.uDrop!, drops);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  const loop = (t: number) => {
    draw(t);
    raf = requestAnimationFrame(loop);
  };

  let px = -1, lastNote = -1;
  function move(e: PointerEvent) {
    const r = root.getBoundingClientRect();
    const x = e.clientX - r.left, y = (e.clientY - r.top) / H;
    if (still) return;
    if (river && y > shore0 && Math.abs(x - px) > 1) {
      if (drops[drop * 4 + 2]! > 0.16) {
        drop = (drop + 1) % 4;
        drops.set([x, y * H, 0, 0.55], drop * 4);
      }
    }
    if (px >= 0 && Math.abs(x - px) < W * 0.4) {
      const a = Math.min(px, x), b = Math.max(px, x), gap = W / N;
      for (let j = Math.ceil(a / gap - 0.5); (j + 0.5) * gap <= b && j < N; j++) {
        if (j < 0) continue;
        pluck(j, Math.min(1, 0.4 + (b - a) / 60), y);
        const key = Math.floor((j / N) * 30);
        if (key !== lastNote) {
          lastNote = key;
          note(degree(key), 0.3 + Math.min(0.35, (b - a) / 160), 0, (j / N) * 2 - 1);
        }
      }
    }
    px = x;
  }
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerdown', (e) => {
    px = e.clientX - root.getBoundingClientRect().left - 14;
    lastNote = -1;
    move(e);
  });
  root.addEventListener('pointerleave', () => (px = -1));

  let visible = false;
  const run = () => {
    cancelAnimationFrame(raf);
    if (!visible) return;
    last = performance.now();
    if (still) draw(last);
    else raf = requestAnimationFrame(loop);
  };
  start = performance.now();
  resize();
  root.classList.add('is-live');
  new ResizeObserver(resize).observe(root);
  whileVisible(root, (v) => {
    visible = v;
    run();
  });
  onMotionChange(() => {
    still = prefersReducedMotion();
    run();
  });
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(raf);
    root.classList.remove('is-live');
  });
}
