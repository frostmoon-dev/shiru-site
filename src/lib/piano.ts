/**
 * A felted upright piano, synthesised in the browser: no samples, nothing to download.
 *
 * Each note is a few slightly stretched partials (real strings are stiff, so their overtones run
 * sharp), two strings per note a hair out of tune, and the thud of the hammer. Everything goes
 * through a generated hall. Sound is off until the visitor asks for it, on every visit.
 */
let ctx: AudioContext | undefined;
let dry: GainNode;
let hall: GainNode;
let on = false;
let track: HTMLAudioElement | undefined;

const TRACK = '/media/theme.mp3'; // Teha's own piece, "The Tea Party That Never Ended"
const cache = new Map<number, AudioBuffer>();

/** D natural minor: the scale every string on the site is tuned to. */
const SCALE = [0, 2, 3, 5, 7, 8, 10];
export const degree = (n: number, root = 38) => root + 12 * Math.floor(n / 7) + SCALE[((n % 7) + 7) % 7]!;

export const soundOn = () => on;
export const now = () => ctx?.currentTime ?? 0;

const announce = () => document.dispatchEvent(new CustomEvent('piano:change'));
export const onSoundChange = (cb: () => void) => document.addEventListener('piano:change', cb);

function room(c: AudioContext) {
  const seconds = 3.2;
  const ir = c.createBuffer(2, c.sampleRate * seconds, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * t); // the tail darkens as it fades
      d[i] = lp * (1 - t) ** 3.2;
    }
  }
  const conv = c.createConvolver();
  conv.buffer = ir;
  return conv;
}

function wake(): AudioContext {
  if (ctx) return ctx;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -16;
  out.ratio.value = 3;
  // take a little weight off the bottom, where the pedal lets the bass pile up
  out.connect(new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 150, gain: -5 })).connect(ctx.destination);
  dry = ctx.createGain();
  dry.gain.value = 0.62;
  dry.connect(out);
  hall = ctx.createGain();
  hall.gain.value = 0.42;
  hall.connect(room(ctx)).connect(out);
  return ctx;
}

function render(c: AudioContext, midi: number): AudioBuffer {
  const rate = 24000;
  const f0 = 440 * 2 ** ((midi - 69) / 12);
  const sustain = 2.6 * 2 ** ((60 - midi) / 20); // low strings ring longer
  const n = Math.floor(rate * Math.min(6, sustain * 2.4));
  const buf = c.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  for (let k = 1; k <= 12; k++) {
    const f = f0 * k * Math.sqrt(1 + 0.0004 * k * k);
    if (f > 9000) break;
    const amp = (k ** -1.25 * Math.exp(-f / 1500)) / 2;
    const fade = Math.exp((-1 - k * 0.42) / (sustain * rate));
    for (const cents of [-0.7, 0.7]) {
      // a rotating pair instead of Math.sin per sample
      const w = (2 * Math.PI * f * 2 ** (cents / 1200)) / rate;
      const cw = Math.cos(w), sw = Math.sin(w);
      let re = 1, im = 0, a = amp;
      for (let i = 0; i < n; i++) {
        d[i]! += im * a;
        [re, im] = [re * cw - im * sw, re * sw + im * cw];
        a *= fade;
      }
    }
  }
  const attack = Math.floor(rate * 0.006);
  let lp = 0;
  for (let i = 0; i < rate * 0.05; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.12;
    d[i]! += lp * 0.35 * Math.exp(-i / (rate * 0.012));
  }
  for (let i = 0; i < attack; i++) d[i]! *= i / attack;
  const release = Math.floor(rate * 0.2);
  for (let i = 0; i < release; i++) d[n - 1 - i]! *= i / release;
  return buf;
}

/** Plays a note if sound is on. `when` is on the audio clock; `pan` runs from -1 to 1. */
export function note(midi: number, velocity = 0.6, when = 0, pan = 0) {
  if (!on || !ctx) return;
  let buf = cache.get(midi);
  if (!buf) cache.set(midi, (buf = render(ctx, midi)));
  const src = new AudioBufferSourceNode(ctx, { buffer: buf });
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700 + velocity * 4200, Q: 0.3 });
  const gain = new GainNode(ctx, { gain: velocity ** 1.5 });
  const place = new StereoPannerNode(ctx, { pan: pan * 0.7 });
  src.connect(tone).connect(gain).connect(place);
  place.connect(dry);
  place.connect(hall);
  src.start(Math.max(when, ctx.currentTime));
}

/** Must be called from a click or key press the first time (browsers insist). */
export function setSound(value: boolean, greet = true) {
  if (value === on) return;
  on = value;
  if (on) {
    const c = wake();
    void c.resume();
    if (greet) [38, 45, 53, 57, 64].forEach((m, i) => note(m, 0.42, c.currentTime + 0.05 + i * 0.11, i / 2.5 - 0.8));
  } else {
    track?.pause();
    void ctx?.suspend();
  }
  announce();
}

export const trackPlaying = () => !!track && !track.paused;
export function toggleTrack() {
  if (trackPlaying()) {
    track!.pause();
    return announce();
  }
  setSound(true, false);
  if (!track) {
    track = new Audio(TRACK);
    track.loop = true;
    track.volume = 0.6;
  }
  track.play().then(announce, announce);
}
export const stopTrack = () => trackPlaying() && toggleTrack();

document.addEventListener('visibilitychange', () => {
  if (!ctx || !on) return;
  if (document.hidden) {
    void ctx.suspend();
    if (track && !track.paused) {
      track.pause();
      track.dataset.resume = '1';
    }
  } else {
    void ctx.resume();
    if (track?.dataset.resume) {
      delete track.dataset.resume;
      void track.play();
    }
  }
});
