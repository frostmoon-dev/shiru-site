const reduced = '(prefers-reduced-motion: reduce)';

export const prefersReducedMotion = () => window.matchMedia(reduced).matches;
export const onMotionChange = (cb: () => void) => window.matchMedia(reduced).addEventListener('change', cb);

/** Device pixels per CSS pixel, capped: past 2 the extra pixels cost more than they show. */
export const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

/** Calls `cb(visible)` as the element enters and leaves the screen, or the tab is hidden. */
export function whileVisible(el: Element, cb: (visible: boolean) => void) {
  let onScreen = false;
  let last: boolean | undefined;
  const tell = () => {
    const now = onScreen && !document.hidden;
    if (now !== last) cb((last = now));
  };
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]!.isIntersecting;
    tell();
  }).observe(el);
  document.addEventListener('visibilitychange', tell);
}

export function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram | null {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
  console.warn(gl.getProgramInfoLog(p));
  return null;
}
