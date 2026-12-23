/**
 * Between the water and the shore. A link marked data-cross doesn't jump: the page you are leaving goes
 * dark first (the shore closes over you, the water lets you rise towards the light), and the page you
 * come to opens in that same dark. If the sound was on, it comes along.
 */
import { prefersReducedMotion } from './env';
import { carry, soundOn } from './sound';

const LONG = 1300;
/** Dark meets dark, so the browser's own cross-fade between pages stays out of it. */
const plain = Object.assign(document.createElement('style'), { textContent: '@view-transition { navigation: none; }' });

document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-cross]');
  if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (soundOn()) carry.pack();
  if (prefersReducedMotion()) return;
  e.preventDefault();
  if (document.documentElement.classList.contains('is-crossing')) return;
  document.documentElement.classList.add('is-crossing');
  document.head.append(plain);
  document.dispatchEvent(new CustomEvent('crossing'));
  setTimeout(() => (location.href = link.href), LONG);
});
// coming back with the browser's own button finds the page as it was
addEventListener('pageshow', () => {
  document.documentElement.classList.remove('is-crossing');
  plain.remove();
});
