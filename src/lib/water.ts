/**
 * The water behind the personal page: one full-screen fragment shader.
 *
 * At the top you look straight down on it: white roses, the red coming off them, and the name lying
 * under the surface, sinking for as long as nobody touches it. The first screen of scrolling takes
 * you through the surface. From there it is the inside of the river, darker the further the page
 * goes, until the footer, where you look back up and see how far away the roses are.
 */
import { compile, onMotionChange, prefersReducedMotion } from './env';
import { drip, setDepth } from './sound';

const DROPS = 8;
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes, uPoint;
uniform float uTime, uSink, uDive, uDepth, uUp, uTravel;
uniform vec4 uDrop[${DROPS}];
uniform sampler2D uRoses, uHand, uMoon, uName;
out vec4 frag;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
// a cut-out: position from its centre, width, aspect (w/h), turn, blur
vec4 cut(sampler2D t,vec2 p,float w,float ar,float turn,float blur){
  float c=cos(turn),s=sin(turn);
  vec2 q=mat2(c,-s,s,c)*p/vec2(w,w/ar)+.5,e=step(vec2(0),q)*step(q,vec2(1));
  return textureLod(t,q,blur)*e.x*e.y;}
vec3 rose(vec4 s){float l=dot(s.rgb,vec3(.3,.6,.1));
  return mix(vec3(l),s.rgb,.5)*vec3(.8,.86,.86)*(.3+.72*smoothstep(0.,.9,l/max(s.a,.01)));}

vec2 ripples(vec2 p){vec2 g=vec2(0);
  for(int i=0;i<${DROPS};i++){float t=uTime-uDrop[i].z;if(t<0.||t>5.)continue;
    vec2 v=p-uDrop[i].xy;float d=length(v)+1e-4,r=d-t*.24;
    g+=v/d*sin(r*70.)*exp(-abs(r)*17.)*exp(-t*1.1)*uDrop[i].w;}
  return g;}

vec3 surface(vec2 p,float a){
  float dive=uDive,zoom=1.+dive*dive*2.4;
  vec2 g=ripples(p)+.5*(vec2(fbm(p*3.+uTime*.09),fbm(p*3.+9.-uTime*.08))-.46);
  vec2 w=(p+g*.05)/zoom;
  vec3 c=mix(vec3(.012,.026,.03),vec3(.045,.095,.1),fbm(w*2.2+uTime*.03)*fall(.1,.9,length(w*vec2(.7,1.))));
  float narrow=min(1.,a*.95);
  vec4 hd=cut(uHand,w-vec2(.03*narrow,.36+uSink*.06),.52*narrow,634./704.,.55,2.5);
  c=mix(c,vec3(.32,.45,.44)*hd.rgb/max(hd.a,.01),hd.a*(.34+.12*uSink));
  // the name, going down
  vec2 q=(p+g*(.05+.05*uSink))/zoom/(1.-uSink*.16);q.y+=.075-uSink*.02;
  float lod=uSink*3.+dive*2.5,far=exp2(lod)*.9/uRes.y,nm=0.;vec2 tq=q/vec2(a,1)+.5;
  for(int i=0;i<6;i++){float an=float(i)*1.047+.3;nm+=textureLod(uName,tq+vec2(cos(an)/a,sin(an))*far,lod).a/6.;}
  c=mix(c,mix(vec3(.93,.95,.9),vec3(.16,.3,.3),smoothstep(0.,1.,uSink)),nm*(1.-uSink*.3)*fall(.25,.75,dive));
  // the roses, and what is leaving them
  float tall=fall(.6,1.2,a),size=mix(1.,.62,tall);
  vec2 at[3]=vec2[3](vec2(-a*.36,-.27),vec2(a*.38,mix(.2,.1,tall)),vec2(a*.27,-.46));
  vec2 b=w+.22*(vec2(fbm(w*3.+uTime*.05),fbm(w*3.+5.-uTime*.04))-.5);
  float near=min(length(b-at[0]),min(length((b-at[1])*vec2(1,.9)),length(b-at[2])+.1));
  c=mix(c,vec3(.36,.012,.03),.85*fall(.05,.52,near)*smoothstep(.25,.7,fbm(b*5.+vec2(0,-uTime*.06))));
  // a moon, in pieces
  vec4 mn=cut(uMoon,(p+g*.3+.05*vec2(fbm(vec2(p.x*3.,p.y*26.+uTime*.25))-.5,0))/zoom-vec2(.02,-.37),.2+.06*min(a,1.),1.,0.,1.5);
  c+=mn.rgb*vec3(.5,.62,.62)*.6*smoothstep(.3,.62,fbm(vec2(p.x*4.,p.y*30.-uTime*.2)));
  c+=vec3(.6,.75,.75)*pow(max(0.,dot(normalize(vec3(-g*1.4,1.)),normalize(vec3(.25,.5,.9)))-.86),2.)*3.;
  // you pass them on the way in: they grow, blur and slide out of sight
  for(int i=0;i<3;i++){float f=float(i),wd=(i==0?.66:i==1?.6:.42)*size*(1.+dive*1.1),turn=(i==0?-.5:i==1?2.4:.9)+.05*sin(uTime*.17+f*2.)+dive*.35*(i==1?-1.:1.);
    vec2 r=at[i]*(1.+dive*1.7)+.012*vec2(sin(uTime*.23+f),cos(uTime*.19+f*3.))+ripples(at[i])*.02;
    c*=1.-.75*cut(uRoses,p-r-vec2(.018,.03),wd,900./502.,turn,4.).a;
    vec4 s=cut(uRoses,p-r,wd,900./502.,turn,.5+dive*2.2);
    c=c*(1.-s.a)+rose(s);}
  // quieter where the words are, and under the menu
  c*=mix(.16,1.,smoothstep(-.5,-.33,p.y+.07*dive))+.0;
  return c*(1.-.72*smoothstep(.1,.42,p.y)*fall(.25,.75,abs(p.x)/max(a*.62,.5)));}

vec3 below(vec2 p,float a){
  float d=uDepth,lit=pow(1.-d,1.6);
  vec3 c=mix(vec3(.007,.014,.017),vec3(.03,.088,.094),lit*fall(-.55,.6,p.y));
  // light that got this far
  float x=p.x+p.y*.22;
  float rays=pow(fbm(vec2(x*3.2+uTime*.02,uTime*.07)),2.6)*2.4+.5*pow(fbm(vec2(x*8.-uTime*.03,3.+uTime*.05)),3.);
  c+=vec3(.12,.24,.235)*rays*lit*fall(-.5,.55,p.y);
  // the red, thinning out
  vec2 b=p*vec2(1.6,1.)+vec2(0,uTravel*.35)+.5*vec2(fbm(p*2.+uTime*.03),fbm(p*2.+7.-uTime*.03));
  c=mix(c,vec3(.3,.012,.028),smoothstep(.52,.8,fbm(b*2.1))*.75*pow(max(0.,1.-d*1.7),1.2));
  // your lantern
  float glow=exp(-dot(p-uPoint,p-uPoint)*9.);
  c+=vec3(.018,.04,.04)*glow*(1.-uUp);
  // motes: they hang where they are, so they stream past as you sink
  for(int i=0;i<3;i++){float f=float(i),s=7.+f*6.;
    vec2 m=p*s+vec2(f*3.7+.3*sin(uTime*.1+f),uTravel*s*(.75-f*.2)-uTime*.05*(f+1.)),id=floor(m);
    vec2 o=vec2(hash(id+f),hash(id+f+7.1))*.7+.15;
    float r=hash(id+f+3.3),tw=.6+.4*sin(uTime*(.4+r)+r*40.);
    c+=vec3(.5,.66,.62)*fall(.01,.05+.05*r,length(fract(m)-o))*step(.52,r)*tw*(.1+.22*lit+.5*glow)*(1.-.6*uUp);}
  // looking up: a round window of light, which is what the surface looks like from underneath
  if(uUp>0.){
    vec2 v=(p-vec2(0,-.25))/min(1.,.45+a*.6);float wob=.035*(fbm(p*5.+uTime*.12)-.5),R=length(v)+wob;
    float hole=fall(.1,.27,R)*uUp;
    c=mix(c,vec3(.36,.5,.49)*(.6+.7*fbm(v*9.+uTime*.1)),hole*.62);
    c+=vec3(.1,.17,.165)*exp(-max(R-.2,0.)*7.)*uUp;
    for(int i=0;i<5;i++){float f=float(i),an=f*1.257+.5+uTime*.012;vec2 r=vec2(cos(an),sin(an)*.9)*(.18+.025*sin(f*5.));
      vec4 s=cut(uRoses,v-r+wob*.4,.115+.03*sin(f*3.),900./502.,an+f,3.);
      c=mix(c,rose(s)/max(s.a,.01)*.62+vec3(.03,.0,.008),s.a*.92*uUp);}}
  return c;}

void main(){
  float a=uRes.x/uRes.y;vec2 uv=gl_FragCoord.xy/uRes;uv.y=1.-uv.y;
  vec2 p=(uv-.5)*vec2(a,1);
  float in_=smoothstep(.35,1.,uDive);
  vec3 c=vec3(0);
  if(in_<1.)c+=surface(p,a)*(1.-in_);
  if(in_>0.)c+=below(p,a)*in_;
  c*=clamp(1.-.85*pow(length((uv-.5)*vec2(.9,1.)),2.2),0.,1.);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.04;
  frag=vec4(c,1);}`;

type Art = { roses: string; hand: string; moon: string };
const UNITS = ['uRoses', 'uHand', 'uMoon', 'uName'] as const;

export async function mountWater(canvas: HTMLCanvasElement, name: HTMLElement, art: Art) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const prog = gl && compile(gl, VS, FS);
  if (!gl || !prog) return;
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const at = Object.fromEntries(['uRes', 'uPoint', 'uTime', 'uSink', 'uDive', 'uDepth', 'uUp', 'uTravel', 'uDrop'].map((n) => [n, u(n)]));
  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const textures = UNITS.map((n, i) => (gl.uniform1i(u(n), i), gl.createTexture()));
  const put = (i: number, image: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]!);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const image = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    return im;
  };
  await Promise.all([
    ...[art.roses, art.hand, art.moon].map(async (src, i) => put(i, await image(src))),
    document.fonts.load('italic 80px Fell'),
  ]);

  let W = 0, H = 0, scale = 1, still = prefersReducedMotion();
  const word = name.textContent!.trim();
  function size() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    const k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.7e6 / (W * H))) * scale;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = canvas.width;
    c.height = canvas.height;
    g.textAlign = 'center';
    g.font = 'italic 100px Fell';
    const px = Math.min(c.height * 0.44, (c.width * 0.76 * 100) / g.measureText(word).width);
    g.font = `italic ${px}px Fell`;
    g.fillText(word, c.width / 2, c.height / 2 + px * 0.24);
    put(3, c);
    scrolled();
  }

  const drops = new Float32Array(DROPS * 4).fill(-99);
  let nextDrop = 0;
  const drop = (x: number, y: number, power: number) => {
    drops.set([x, y, time, power], nextDrop * 4);
    nextDrop = (nextDrop + 1) % DROPS;
    if (dive < 0.8) drip(power, (x / (W / H)) * 2);
  };

  let time = 0, last = 0, raf = 0, sink = 0.08, stray = 2;
  let dive = 0, depth = 0, up = 0, travel = 0;
  let px = 0, py = 0, gx = 0, gy = 0, sx = 9, sy = 9;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const foot = document.querySelector<HTMLElement>('footer');
  function scrolled() {
    if (!H) return;
    const whole = document.documentElement.scrollHeight - innerHeight;
    travel = scrollY / H;
    dive = clamp(scrollY / (innerHeight * 0.95));
    depth = clamp((scrollY - innerHeight * 0.6) / Math.max(1, whole - innerHeight * 1.6));
    up = foot ? clamp((innerHeight - foot.getBoundingClientRect().top) / (innerHeight * 0.75)) : 0;
    up *= up;
    setDepth(clamp(scrollY / Math.max(1, whole)));
    if (still) paint();
  }

  function paint() {
    if (!W || !H) return;
    gl!.uniform2f(at.uRes!, canvas.width, canvas.height);
    gl!.uniform2f(at.uPoint!, px, py);
    gl!.uniform1f(at.uTime!, time);
    gl!.uniform1f(at.uSink!, sink);
    gl!.uniform1f(at.uDive!, dive);
    gl!.uniform1f(at.uDepth!, depth);
    gl!.uniform1f(at.uUp!, up);
    gl!.uniform1f(at.uTravel!, travel);
    gl!.uniform4fv(at.uDrop!, drops);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  // If the machine can't keep up, draw fewer pixels rather than fewer frames.
  let slow = 0, counted = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (gap < 250) {
      slow += gap;
      if (++counted === 45) {
        if (slow / counted > 26 && scale > 0.45) {
          scale *= 0.78;
          size();
        }
        slow = counted = 0;
      }
    }
    const dt = Math.min(0.1, gap / 1000);
    time += dt;
    if (dive < 0.95) {
      sink = Math.min(0.84, sink + dt / 15);
      if (time > stray) {
        stray = time + 3.5 + Math.random() * 3;
        drop((Math.random() - 0.5) * (W / H) * 0.8, (Math.random() - 0.5) * 0.7, 0.45);
      }
    }
    const k = 1 - Math.exp(-dt * 5);
    px += (gx - px) * k;
    py += (gy - py) * k;
    paint();
  }
  function run() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (still) {
      sink = 0.08;
      time = 6;
      paint();
    } else if (!document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  const touch = (e: PointerEvent) => {
    if (!W || !H) return;
    gx = (e.clientX / W - 0.5) * (W / H);
    gy = e.clientY / H - 0.5;
    if (still || dive > 0.8) return;
    if (e.type === 'pointerdown' || Math.hypot(gx - sx, gy - sy) > 0.07) {
      sx = gx;
      sy = gy;
      drop(gx, gy, e.type === 'pointerdown' ? 1 : 0.8);
      sink = Math.max(0, sink - 0.1);
    }
  };
  addEventListener('pointermove', touch, { passive: true });
  addEventListener('pointerdown', touch, { passive: true });
  addEventListener('scroll', scrolled, { passive: true });
  document.addEventListener('visibilitychange', run);
  onMotionChange(() => {
    still = prefersReducedMotion();
    run();
  });
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('has-water'));
  size();
  new ResizeObserver(size).observe(canvas);
  run();
  document.documentElement.classList.add('has-water');
}
