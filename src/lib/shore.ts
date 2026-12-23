/**
 * The shore above the water: one full-screen fragment shader over a flat beach seen at standing height.
 *
 * Every pixel under the horizon is a point on the ground, (x, z) = (p.x, 1) / (p.y - horizon), so the
 * waves, the wet sand and the writing all live in the same metres. The writing is an ordinary 2D
 * canvas laid on the sand. Four waves make a tide: three small ones, then one that comes far enough
 * to take what is written there.
 */
import { compile, onMotionChange, prefersReducedMotion } from './env';

const HORIZON = -0.14;
/** Seconds between one wave and the next, and how many are on their way in at a time. */
const EVERY = 8.5, COMING = 3;
/** Where the sea ends when it rests, and the piece of beach that can be written on: x ±WIDE, z NEAR to FAR. */
const EDGE = 3.7, WIDE = 2.4, NEAR = 1.4, FAR = 3.8;

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uWave, uWash, uBack, uWet;
uniform sampler2D uMarks, uRoses, uHouse;
out vec4 frag;
const float HZ=${HORIZON.toFixed(3)}, EDGE=${EDGE.toFixed(2)};

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
vec4 cut(sampler2D t,vec2 p,vec2 size,float turn,float blur){
  float c=cos(turn),s=sin(turn);
  vec2 q=mat2(c,-s,s,c)*p/size+.5,e=step(vec2(0),q)*step(q,vec2(1));
  return textureLod(t,q,blur)*e.x*e.y;}
// the lace the sea leaves: walls between bubbles, thick where there is much foam and torn where there is little
float lace(vec2 p,float much){p+=.9*vec2(fbm(p*.8),fbm(p*.8+9.))+.18*vec2(noise(p*5.),noise(p*5.+9.));vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);float d=length(o+vec2(hash(i+o),hash(i+o+4.7))-f);if(d<a){b=a;a=d;}else b=min(b,d);}
  return fall(0.,.05+.75*much*much,b-a)*smoothstep(.12,.5,much);}

// up is the height above the horizon
vec3 sky(vec2 p,float up){
  vec2 q=vec2(p.x-.12,0)/(up+.16)+vec2(uTime*.012,1./(up+.16));
  float n=fbm(q*.75+.5*fbm(q*.6+uTime*.008)),gap=exp(-up*8.5);
  vec3 c=mix(vec3(.115,.15,.16),vec3(.3,.36,.36),smoothstep(.28,.75,n));
  // the last of the light, under the cloud
  float side=exp(-pow((p.x-.16)*1.5,2.));
  c=mix(c,vec3(.7,.71,.65),gap*(.32+.5*side)*(.65+.5*n));
  c+=vec3(.3,.06,.06)*exp(-up*17.)*side*.62;
  return c;}

vec3 haze(vec3 c,float z){return mix(c,vec3(.43,.47,.45),1.-exp(-max(0.,z-5.)*.022));}

void main(){
  float a=uRes.x/uRes.y;vec2 uv=gl_FragCoord.xy/uRes;uv.y=1.-uv.y;
  vec2 p=(uv-.5)*vec2(a,1);
  float dy=p.y-HZ,px=1./uRes.y,wide=min(1.,.35+a*.5);
  vec3 c;
  vec2 hs=vec2(.17,.17*818./900.)*wide,ha=vec2(-.3*min(a,1.5),HZ-hs.y*.24);
  if(dy<0.){
    c=sky(p,-dy);
    // a house that did not get out in time
    vec4 h=cut(uHouse,p-ha,hs,-.09,max(0.,log2(900.*px/hs.x)));
    c=mix(c,mix(vec3(.12,.155,.16),h.rgb/max(h.a,.01),.12)+vec3(.13)*smoothstep(-.05,0.,dy),h.a*.9);
  }else{
    float z=1./max(dy,.002),x=p.x*z;
    // the ground it stands on: sand
    float edge=EDGE-uWash+.16*(noise(vec2(x*1.1,uWave*3.))-.5)+.05*(noise(vec2(x*5.,uWave*7.))-.5);
    float reached=EDGE-uWet+.2*(noise(vec2(x*1.1,4.))-.5);
    vec3 up=sky(vec2(p.x,0),dy*.8);
    vec2 g=vec2(x,z);
    float lay0=fbm(g*vec2(1.3,3.2)+2.);
    float fade=fall(1.5,7.,z),wet=smoothstep(-.35,.4,z-reached+.25*(lay0-.5));
    float grain=(noise(g*170.)-.5)*fade+(noise(g*70.)-.5)*.6,lay=lay0;
    vec3 dry=vec3(.34,.33,.3)*(.72+.45*lay)*(1.+grain*.3);
    // the writing: a groove with a little wall around it, lit from the sea
    vec2 mu=vec2(x/${(WIDE * 2).toFixed(2)}+.5,(z-${NEAR.toFixed(2)})/${(FAR - NEAR).toFixed(2)});
    float inn=step(0.,mu.x)*step(mu.x,1.)*step(0.,mu.y)*step(mu.y,1.);
    float m=0.,rim=0.,slope=0.;
    if(inn>0.){m=texture(uMarks,mu).a;rim=max(0.,textureLod(uMarks,mu,4.2).a-m*.75);
      slope=textureLod(uMarks,mu+vec2(0,.007),1.).a-textureLod(uMarks,mu-vec2(0,.007),1.).a;}
    dry*=1.-.62*m;dry*=1.+rim*.5;dry+=vec3(.2,.2,.18)*slope*.75;
    vec3 soaked=dry*vec3(.4,.43,.44);
    float shine=(.34+.52*fall(.05,.5,dy))*(.78+.35*lay)*(1.-.35*m);
    c=mix(dry,mix(soaked,up,shine),wet);
    // red, let go of by the roses, drawn down to the sea
    float stain=0.;
    vec3 rp[3];rp[0]=vec3(-.46*min(a,1.7),.275,.2);rp[1]=vec3(.47*min(a,1.7),.17,.13);rp[2]=vec3(.33*min(a,1.5),.41,.24);
    for(int i=0;i<3;i++){float rz=1./(rp[i].y-HZ),rx=rp[i].x*rz,d=z-rz;
      stain+=fall(.0,.3+.1*max(d,0.),abs(x-rx+.12*sin(z*4.+float(i))*d))*smoothstep(-.12,.1,d)*fall(.2,1.5,d)*smoothstep(.25,.7,fbm(vec2(x*5.,z*2.)+float(i)*5.));}
    c=mix(c,vec3(.2,.02,.03)+up*.1,min(stain,1.)*.6);
    // the sheet of water that runs up, and slides back
    float in_=z-edge;
    if(in_>0.){
      float deep=smoothstep(0.,1.7,in_);
      vec2 r=vec2(x*2.4+.3*noise(g*3.+uTime*.3),z*4.+uTime*.35);
      float rip=fbm(r)-.47;
      vec3 seen=sky(vec2(p.x+rip*.1,0),max(.0,dy*.75+rip*.1));
      vec3 sea=mix(vec3(.05,.085,.09),vec3(.1,.16,.155),fbm(g*vec2(.5,1.2)+uTime*.05));
      vec3 film=mix(c*.72,seen,.42+.2*fall(.05,.4,dy));
      vec3 body=mix(sea,seen,.16+.6*pow(fall(0.,.42,dy),2.)+rip*.35);
      c=mix(film,body,deep);
      float much=clamp(.95*fall(.0,1.25,in_)*(1.-.4*uBack)+.9*(fbm(g*vec2(1.6,2.6)+uWave)-.5),0.,1.),l=lace(vec2(x*9.,z*12.+uBack*3.),much)*(.5+.5*noise(g*21.));
      float froth=l*fall(.5,1.5,in_)*(.8-.35*uBack);
      froth=max(froth,fall(.015,.075,in_)*(.95-.35*uBack)*(.7+.5*noise(g*26.)));
      c=mix(c,vec3(.74,.78,.75),clamp(froth,0.,1.)*fall(3.,5.6,z)*.9);
      c*=1.-.3*fall(0.,.03,-in_);
    } else c*=1.-.3*fall(0.,.05,-in_);
    // the open sea, and what is on its way in, the farthest first
    c=haze(c,z);
    if(abs(p.x-ha.x)<hs.x*.6&&dy<hs.y){float w=(noise(vec2(p.x*30.,z*1.5+uTime*.6))-.5)*.014*(1.+dy*22.);
      vec4 h=cut(uHouse,vec2(p.x-ha.x+w,-dy*1.05-ha.y+HZ),hs,-.09,3.);c=mix(c,vec3(.13,.17,.175),h.a*.5*fall(.02,hs.y*.8,dy));}
    for(int i=0;i<${COMING};i++){
      float ph=(uWave+float(i))/${COMING}.,seed=float(i)-floor(uTime/${EVERY.toFixed(1)});
      float bend=noise(vec2(x*.22+seed*7.,1.))-.5,at=mix(20.,EDGE+.1,1.-pow(1.-ph,1.7))+bend*(2.6-1.9*ph);
      float tall=.2*smoothstep(.05,.62,ph)*(1.-.86*smoothstep(.76,1.,ph))*(.45+.9*noise(vec2(x*.4+seed*5.,3.)));
      float foot=1./at,top=(1.-tall)/at,t=(foot-dy)/max(foot-top,1e-4);
      // behind it the water is still boiling
      float past=1./dy-at;
      if(t>1.||past>0.){float s=dy<top&&past<2.8?lace(vec2(x*5.,z*4.)+seed,clamp(.85*fall(.0,2.8,past)+.8*(fbm(g*vec2(.9,.7)+seed)-.5),0.,1.))*smoothstep(.55,.85,ph):0.;c=mix(c,vec3(.6,.65,.63),s*.55*(.5+.5*noise(g*14.)));}
      if(t<0.||t>1.12)continue;
      float broke=smoothstep(.5,.8,ph+.24*(noise(vec2(x*.9+seed*3.,7.))-.5));
      float curl=noise(vec2(x*7.,uTime*1.6+seed)),run=fbm(vec2(x*8.,t*1.8-uTime*1.5+seed));
      vec3 w=mix(vec3(.035,.065,.07),vec3(.17,.27,.25),pow(clamp(t,0.,1.),1.7))*(.75+.5*fbm(vec2(x*3.,t*2.5+uTime*.3)));
      w=mix(w,sky(vec2(p.x,0),.12),.16);
      float foam=max(broke*smoothstep(.25,.62,run+.45*t-.05),smoothstep(.84,1.,t+.12*curl)*smoothstep(.2,.5,ph)*.9);
      w=mix(w,vec3(.78,.82,.79)*(.62+.45*run),clamp(foam,0.,1.));
      float on=smoothstep(0.,.12,t)*fall(.96,1.02+.1*curl*broke,t)*smoothstep(.02,.012*at,tall*8.);
      c=mix(c,haze(w,at),clamp(on,0.,1.));}
    // spray and sea-smoke along the horizon
    c=mix(c,sky(p,0.),fall(0.,.012,dy)*.6);
    for(int i=0;i<3;i++){vec3 r=rp[i];float s=r.z*wide*1.3,turn=(i==0?.35:i==1?2.7:-.5);
      // a wave that gets this far lifts them, and tugs
      float rz=1./(r.y-HZ),lift=smoothstep(0.,.5,rz-edge);
      vec2 d=p-r.xy-vec2(.006*sin(uTime*.9+float(i)),-.012)*lift;
      if(max(abs(d.x),abs(d.y))>s)continue;
      vec2 sz=vec2(s,s*502./900.*.82);
      c*=1.-.6*cut(uRoses,d-vec2(-.004,.016),sz*1.03,turn,4.5).a;
      vec4 k=cut(uRoses,d,sz,turn,max(0.,log2(900.*px/s)-.4));
      vec3 ink=k.rgb/max(k.a,.01);float l=dot(ink,vec3(.3,.6,.1));
      c=mix(c,mix(vec3(l),ink,.45)*vec3(.74,.77,.75)*(.24+.68*smoothstep(0.,.95,l)),k.a);}
    // the light doesn't reach your feet
    c*=1.-.45*smoothstep(.25,.7,dy);
  }
  c*=clamp(1.05-.62*pow(length((uv-vec2(.5,.45))*vec2(.95,.9)),2.),0.,1.);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.026;
  frag=vec4(c,1);}`;

type Art = { roses: string; house: string };
const NAMES = ['uRes', 'uTime', 'uWave', 'uWash', 'uBack', 'uWet'] as const;

export async function mountShore(canvas: HTMLCanvasElement, word: string, art: Art) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const prog = gl && compile(gl, VS, FS);
  if (!gl || !prog) return;
  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;
  const textures = ['uMarks', 'uRoses', 'uHouse'].map((n, i) => (gl.uniform1i(gl.getUniformLocation(prog, n), i), gl.createTexture()));
  const put = (i: number, image: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]!);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  await Promise.all([
    ...[art.roses, art.house].map(async (src, i) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      put(i + 1, im);
    }),
    document.fonts.load('italic 80px Fell'),
  ]);

  // The sand that can be written on, and the name waiting to be written on it.
  const layer = () => Object.assign(document.createElement('canvas'), { width: 2048, height: 1024 });
  const sand = layer(), name = layer();
  const s = sand.getContext('2d')!, n = name.getContext('2d')!;
  const mx = (x: number) => (x / (WIDE * 2) + 0.5) * sand.width, my = (z: number) => ((z - NEAR) / (FAR - NEAR)) * sand.height;
  let changed = true, written = 0, from = 0, to = 0;
  let W = 0, H = 0, scale = 1, still = prefersReducedMotion();

  function size() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (W * H))) * scale;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    // As wide as the screen allows, and stretched away from you so that it reads from where you stand.
    const mid = 2.4, across = Math.min(0.72, (W / H) * 0.74) * mid, away = Math.min(1.05, across * 0.72);
    n.clearRect(0, 0, name.width, name.height);
    n.save();
    n.font = 'italic 200px Fell';
    const w = n.measureText(word).width;
    n.translate(mx(0), my(mid));
    n.scale((mx(across) - mx(0)) / w, (my(NEAR) - my(NEAR + away)) / 175);
    n.textAlign = 'center';
    n.fillText(word, 0, 62);
    n.restore();
    from = mx(-across * 0.62);
    to = mx(across * 0.62);
    if (written > 0) write(0, 1);
    paint();
  }
  /** Writes the part of the name between two points of its length. */
  function write(a: number, b: number) {
    const x = Math.floor(from + (to - from) * a), w = Math.ceil((to - from) * (b - a)) + 1;
    s.drawImage(name, x, 0, w, name.height, x, 0, w, name.height);
    changed = true;
  }

  let time = EVERY * 0.45, last = 0, raf = 0, wash = 0, back = 1, wet = 1.1, tide = -1, upload = 0;
  const reach = (i: number) => (i % 4 === 3 ? 2.15 : 0.3 + 0.32 * Math.abs(Math.sin(i * 12.9898)));

  function sea(dt: number) {
    const i = Math.floor(time / EVERY), t = time / EVERY - i, far = reach(i);
    // up quickly, held for a breath, and slowly back
    const rise = 1 - (1 - Math.min(1, t / 0.34)) ** 3, gone = Math.max(0, (t - 0.4) / 0.6);
    back = gone;
    // the next one is already pushing before this one has quite left
    wash = far * rise * (1 - gone * gone * (3 - 2 * gone));
    wet = Math.max(wash, wet - dt * 0.045, 0.8);
    if (i !== tide) {
      tide = i;
      canvas.dataset.tide = String(i % 4);
    }
    // what it covers, it takes
    if (wash > 0.75) {
      s.globalCompositeOperation = 'destination-out';
      s.fillStyle = `rgb(0 0 0 / ${Math.min(1, dt * 2.6)})`;
      const y = my(EDGE - wash);
      s.fillRect(0, y, sand.width, sand.height - y);
      s.globalCompositeOperation = 'source-over';
      changed = true;
      if (far > 1) written = -0.35;
    } else if (written < 1 && (far < 1 || t > 0.8)) {
      // and then someone writes it again
      const next = Math.min(1, written + dt / 3.6);
      if (next > 0) write(Math.max(0, written), next);
      written = next;
    }
  }

  function paint() {
    if (!W || !H) return;
    if (changed && time - upload > (still ? -1 : 0.05)) {
      put(0, sand);
      changed = false;
      upload = time;
    }
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform2f(at.uRes, canvas.width, canvas.height);
    gl!.uniform1f(at.uTime, time);
    gl!.uniform1f(at.uWave, (time / EVERY) % 1);
    gl!.uniform1f(at.uWash, wash);
    gl!.uniform1f(at.uBack, back);
    gl!.uniform1f(at.uWet, wet);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  // Only a machine that keeps falling behind loses pixels, and never below the screen's own points.
  let slow = 0, counted = 0, strikes = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last, dt = Math.min(0.1, gap / 1000);
    last = now;
    if (gap < 250) {
      slow += gap;
      if (++counted === 40) {
        strikes = slow / counted > 27 ? strikes + 1 : 0;
        slow = counted = 0;
        const least = Math.max(0.7, 1 / Math.min(devicePixelRatio || 1, 2));
        if (strikes > 1 && scale > least) (strikes = 0), (scale = Math.max(least, scale * 0.8)), size();
      }
    }
    time += dt;
    sea(dt);
    paint();
  }
  function run() {
    cancelAnimationFrame(raf);
    if (still) {
      time = EVERY * 1.62;
      wash = 0.3;
      back = 0.6;
      wet = 1.1;
      if (written < 1) write(0, 1);
      written = 1;
      upload = 0;
      paint();
    } else if (!document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  // A finger, or a stick: it digs where you press and drag.
  let pen: { x: number; y: number } | null = null;
  const ground = (e: PointerEvent) => {
    const dy = e.clientY / H - 0.5 - HORIZON, z = 1 / Math.max(dy, 0.01);
    return { x: mx((e.clientX / W - 0.5) * (W / H) * z), y: my(z), z };
  };
  const dig = (e: PointerEvent) => {
    const to = ground(e);
    if (!pen || to.z > FAR || to.z > EDGE - wash) return void (pen = pen && to);
    s.lineCap = s.lineJoin = 'round';
    s.lineWidth = 30;
    s.strokeStyle = 'rgb(0 0 0 / 0.95)';
    s.beginPath();
    s.moveTo(pen.x, pen.y);
    s.lineTo(to.x, to.y + 0.1);
    s.stroke();
    pen = to;
    changed = true;
    if (still) paint();
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pen = ground(e);
    dig(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    for (const c of e.getCoalescedEvents?.() ?? []) dig(c);
    dig(e);
  });
  for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, () => (pen = null));
  document.addEventListener('visibilitychange', run);
  onMotionChange(() => {
    still = prefersReducedMotion();
    run();
  });
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('has-shore'));
  new ResizeObserver(size).observe(canvas);
  size();
  run();
  document.documentElement.classList.add('has-shore');
}
