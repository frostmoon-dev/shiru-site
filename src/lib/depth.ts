/**
 * How far down you are: 0 at the surface, 1 at the riverbed, which is where the letter lies. The light,
 * the sound and the styles all take it from here, so they never disagree. After the letter you only
 * look back up; you don't go any deeper.
 */
import { setDepth } from './sound';

let bed = 0, told = -1;

/** Pictures arriving change where the bottom is. */
export function measureDepth() {
  const letter = document.querySelector('#letter');
  bed = letter ? letter.getBoundingClientRect().top + scrollY - innerHeight * 0.2 : document.documentElement.scrollHeight - innerHeight;
}
export const riverbed = () => {
  if (!bed) measureDepth();
  return Math.max(1, bed);
};
export const depth = () => Math.min(1, Math.max(0, scrollY / riverbed()));

/** Tells the styles (--depth) and the sound. In steps too small to see, because each one restyles the page. */
export function tellDepth() {
  const d = Math.round(depth() * 400) / 400;
  if (d === told) return;
  told = d;
  document.documentElement.style.setProperty('--depth', String(d));
  setDepth(d);
}
