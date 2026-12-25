/**
 * What it sounds like down there, made in the browser: water pressing on the ears, a low hum that
 * never quite resolves, and a drop now and then. Off until the visitor asks for it, on every visit.
 * The deeper the page, the less gets through.
 */
let ctx: AudioContext | undefined;
let bed: GainNode;
let muffle: BiquadFilterNode;
let cave: ConvolverNode;
let on = false;
let deep = 0;
let track: HTMLAudioElement | undefined;

const TRACK = '/media/theme.mp3'; // Teha's own piece, "The Tea Party That Never Ended"

export const soundOn = () => on;
const announce = () => document.dispatchEvent(new CustomEvent('sound:change'));
export const onSoundChange = (cb: () => void) => document.addEventListener('sound:change', cb);

function noise(c: AudioContext, seconds: number, shape: (i: number, n: number, last: number) => number) {
  const n = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < n; i++) d[i] = last = shape(i, n, last);
  }
  return buf;
}

function wake(): AudioContext {
  if (ctx) return ctx;
  const c = (ctx = new AudioContext());
  const out = new DynamicsCompressorNode(c, { threshold: -18, ratio: 3 });
  out.connect(c.destination);
  cave = new ConvolverNode(c, { buffer: noise(c, 4, (_, __, last) => (last + (Math.random() * 2 - 1) * 0.35) * 0.72) });
  const tail = cave.buffer!;
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i]! *= (1 - i / d.length) ** 3;
  }
  cave.connect(out);

  muffle = new BiquadFilterNode(c, { type: 'lowpass', frequency: 700, Q: 0.4 });
  bed = new GainNode(c, { gain: 0 });
  // below 50 Hz small speakers only rattle
  muffle.connect(bed).connect(new BiquadFilterNode(c, { type: 'highpass', frequency: 50 })).connect(out);

  // the pressure: brown noise, breathing
  const water = new AudioBufferSourceNode(c, { buffer: noise(c, 8, (_, __, last) => (last + (Math.random() * 2 - 1) * 0.02) / 1.02), loop: true });
  const swell = new GainNode(c, { gain: 1.5 });
  lfo(c, 0.07, 0.7, swell.gain);
  water.connect(swell).connect(muffle);
  water.start();

  // the hum: a minor chord spread very wide, each voice slightly out with itself
  for (const [f, g] of [[55, 0.1], [82.2, 0.1], [130.6, 0.1], [196.4, 0.065], [311, 0.035]] as const) {
    const voice = new GainNode(c, { gain: g });
    lfo(c, 0.03 + f / 6000, g * 0.6, voice.gain);
    for (const cents of [-5, 5]) {
      const o = new OscillatorNode(c, { frequency: f, detune: cents });
      o.connect(voice);
      o.start();
    }
    voice.connect(muffle);
    voice.connect(new GainNode(c, { gain: 0.12 })).connect(cave);
  }
  return c;
}
function lfo(c: AudioContext, rate: number, depth: number, to: AudioParam) {
  const o = new OscillatorNode(c, { frequency: rate });
  o.connect(new GainNode(c, { gain: depth })).connect(to);
  o.start();
}

/** A drop landing on the surface. `power` 0 to 1, `pan` -1 to 1. */
let lastDrop = 0;
export function drip(power = 0.5, pan = 0) {
  if (!on || !ctx || ctx.currentTime - lastDrop < 0.09) return;
  const t = (lastDrop = ctx.currentTime), f = 380 + Math.random() * 520;
  const o = new OscillatorNode(ctx, { frequency: f });
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.07);
  const g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.09 * power, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  const place = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, pan)) });
  o.connect(g).connect(place);
  place.connect(cave);
  place.connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.2);
}

function mix() {
  if (!ctx) return;
  const t = ctx.currentTime;
  bed.gain.setTargetAtTime(trackPlaying() ? 0.08 : 0.5, t, 0.8);
  muffle.frequency.setTargetAtTime(1200 * (1 - deep) ** 1.6 + 190, t, 0.6);
}
/** How far down the page is, 0 to 1. */
export function setDepth(d: number) {
  if (Math.abs(d - deep) < 0.01) return;
  deep = d;
  if (on) mix();
}

/** Must be called from a click or key press the first time (browsers insist). */
export function setSound(value: boolean) {
  if (value === on) return;
  on = value;
  if (on) {
    void wake().resume();
    mix();
  } else {
    track?.pause();
    void ctx?.suspend();
  }
  announce();
}

export const trackPlaying = () => !!track && !track.paused;
export type TrackState = 'stopped' | 'loading' | 'playing' | 'lost';
let state: TrackState = 'stopped';
export const trackState = (): TrackState => (state === 'loading' || state === 'lost' ? state : trackPlaying() ? 'playing' : 'stopped');
export function toggleTrack() {
  const settle = (now: TrackState) => {
    state = now;
    mix();
    announce();
  };
  if (trackPlaying()) {
    track!.pause();
    return settle('stopped');
  }
  const quiet = !on;
  setSound(true);
  if (!track) {
    track = new Audio(TRACK);
    track.loop = true;
    track.volume = 0.6;
  }
  const mine = track;
  const lost = () => {
    if (track !== mine) return;
    mine.pause(); // a track that failed still says it is playing
    track = undefined; // so that the next press asks for it again
    settle('lost');
    if (quiet) setSound(false);
  };
  mine.onerror = lost;
  settle('loading');
  mine.play().then(
    () => settle('playing'),
    (e: DOMException) => {
      if (e.name !== 'AbortError') lost();
      else if (mine.paused && state === 'loading') settle('stopped'); // stopped before it had begun
    },
  );
}

document.addEventListener('visibilitychange', () => {
  if (!ctx || !on) return;
  if (document.hidden) {
    void ctx.suspend();
    if (trackPlaying()) {
      track!.pause();
      track!.dataset.resume = '1';
    }
  } else {
    void ctx.resume();
    if (track?.dataset.resume) {
      delete track.dataset.resume;
      track.play().catch(() => {});
    }
  }
});
