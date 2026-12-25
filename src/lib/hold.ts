/**
 * "Hold still": stops everything that moves by itself, for as long as the visitor wants. Scrolling still
 * takes them down, because that is them moving. Kept for this tab only.
 */
const KEY = 'site:hold';
let held = false;
try {
  held = sessionStorage.getItem(KEY) === '1';
} catch {
  /* storage blocked: it lasts until they leave the page */
}

export const holding = () => held;
export const onHoldChange = (cb: () => void) => document.addEventListener('hold:change', cb);

const endless = (a: Animation) => a.effect?.getTiming().iterations === Infinity;
const pauseLoops = () => document.getAnimations().filter(endless).forEach((a) => a.pause());

export function setHold(value: boolean) {
  held = value;
  try {
    if (held) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {
    /* as above */
  }
  if (held) pauseLoops();
  else document.getAnimations().filter((a) => endless(a) && a.playState === 'paused').forEach((a) => a.play());
  document.dispatchEvent(new CustomEvent('hold:change'));
}

// some loops only begin once their part of the page is reached
document.addEventListener('animationstart', () => held && pauseLoops());
if (held) pauseLoops();
