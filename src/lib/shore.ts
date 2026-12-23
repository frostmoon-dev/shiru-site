/**
 * The shore above the water: one full-screen fragment shader over a flat beach seen at standing height.
 *
 * Every pixel under the horizon is a point on the ground, (x, z) = (p.x, 1) / (p.y - horizon), so the
 * waves, the wet sand and the writing all live in the same metres. The writing is an ordinary 2D
 * canvas laid on the sand. Four waves make a tide: three small ones, then one that comes far enough
 * to take what is written there. Everything in it is drawn here; there are no pictures to load.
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
uniform sampler2D uMarks;
out vec4 frag;
const float HZ=${HORIZON.toFixed(3)}, EDGE=${EDGE.toFixed(2)};

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
// inside a shape whose edge is at 0, with an edge one pixel wide
float solid(float d,float px){return clamp(.5-d/px,0.,1.);}
// a lighthouse on its rock, one unit tall, standing on y=0; a little crooked by now
float tower(vec2 q,float px){
  float rock=q.y-.2*fall(.1,.52,abs(q.x+.05))*(.55+.75*noise(q.xx*vec2(9.,5.)+3.))+.012;
  q.x-=q.y*.035;
  float x=abs(q.x),d=max(x-mix(.078,.05,clamp(q.y/.78,0.,1.)),q.y-.78);
  d=min(d,max(x-.085,abs(q.y-.785)-.014));
  d=min(d,max(x-.043,abs(q.y-.85)-.055));
  d=min(d,max(x-.055*(1.-(q.y-.9)/.09),abs(q.y-.945)-.045));
  return max(solid(rock,px),solid(d,px));}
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
  float tall_=.132*wide;vec2 rock=vec2(-.31*min(a,1.5),HZ),lamp=rock+tall_*vec2(.03,-.85);
  // its light goes round: sideways through the mist, then for a moment straight at you
  float turn=uTime*.42,side=cos(turn),flash=pow(max(0.,sin(turn)),24.);
  vec3 warm=vec3(1.,.83,.56);
  if(dy<0.){
    c=sky(p,-dy);
    float t=tower((p-rock)*vec2(1,-1)/tall_,px/tall_);
    c=mix(c,vec3(.085,.11,.115)+vec3(.12,.12,.11)*smoothstep(-.03,0.,dy)+vec3(.05)*smoothstep(0.,.07,(p.x-rock.x)/tall_),t*.94);
    vec2 v=p-lamp;
    for(int i=0;i<2;i++){float k=i==0?side:-side,along=v.x*sign(k),w=.0035+along*.055;
      if(along>0.)c+=warm*.34*exp(-pow(v.y/w,2.))*exp(-along*3.2/(.12+abs(k)))*smoothstep(0.,.35,abs(k))*(.6+.6*fbm(v*vec2(5.,14.)+uTime*.05));}
    float l=length(v);
    c+=warm*(.9*fall(.0,.011*wide,l)*(.35+flash)+exp(-l*46.)*(.16+.9*flash)+.2*exp(-l*7.)*flash);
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
    // petals, left at the tide line; the big wave takes them and brings others
    float lot=floor((uTime/${EVERY.toFixed(1)}+.63)/4.);
    for(int i=0;i<16;i++){float f=float(i);vec2 o=vec2(hash(vec2(f,lot+1.3)),hash(vec2(lot+4.1,f)));
      vec2 at=vec2((o.x-.5)*a*2.3*(1.7+1.6*o.y),1.62+1.75*o.y*o.y),d=g-at;if(dot(d,d)>.02)continue;
      float an=o.x*40.,big=.028+.022*hash(o*9.);mat2 m=mat2(cos(an),-sin(an),sin(an),cos(an));
      vec2 k=m*(d+vec2(.0,-.016))/big;c*=1.-.5*fall(.7,1.25,length(k*vec2(1.5,1.)));
      k=m*d/big;k.x+=.2*k.y*k.y;float e=length(k*vec2(1.55+.5*k.y,1.))-1.;
      vec3 t=mix(vec3(.4,.03,.05),vec3(.17,.012,.022),smoothstep(-.7,.8,k.y))*(.75+.5*smoothstep(-.5,.6,k.x))+up*.07;
      c=mix(c,t,solid(e,.12+z*px*z/big));}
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
    c=haze(c,z);float front=99.;
    c+=warm*flash*.16*exp(-pow((p.x-lamp.x)/(.012+dy*.16),2.))*smoothstep(.42,.75,noise(vec2(p.x*40.,z*3.+uTime)))*fall(.05,.5,dy);
    if(dy<tall_){float w=(noise(vec2(p.x*30.,z*1.5+uTime*.6))-.5)*.014*(1.+dy*22.);
      c=mix(c,vec3(.1,.13,.135),tower(vec2(p.x-rock.x+w,dy*1.05)/tall_,px*4./tall_)*.6*fall(.01,tall_*.9,dy));}
    // someone's letter, folded into a boat
    float bz=6.6+.5*sin(uTime*.05);vec2 bp=vec2(.2*min(a,1.2)*sin(uTime*.028+.9)+.04,HZ+1./bz-.004+.0035*sin(uTime*1.1));
    vec3 boat=vec3(0);float bm=0.;
    {float bs=.042*wide,tip=.09*sin(uTime*.8);vec2 q=mat2(cos(tip),-sin(tip),sin(tip),cos(tip))*(p-bp)*vec2(1,-1)/bs;
      if(max(abs(q.x),abs(q.y))<1.6){
        float hull=max(max(-q.y,q.y-.42-.16*abs(q.x)),abs(q.x)-.52-q.y*.85),sail=max(-q.y+.2,abs(q.x)-.46*(1.-(q.y-.2)/.72));
        bm=max(solid(hull,px*1.3/bs),solid(sail,px*1.3/bs));
        boat=vec3(.72,.73,.67)*(hull<0.?.62+.2*smoothstep(-.6,.7,q.x):q.x>0.?1.:.7);
        c=mix(c,vec3(.42,.45,.43),solid(max(abs(q.x)-.5-q.y*.3,abs(q.y+.32)-.32),.35)*.4*(.5+noise(vec2(q.x*2.,q.y*9.+uTime))));}}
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
      c=mix(c,haze(w,at),clamp(on,0.,1.));if(on>.5){front=at;if(at<bz)bm*=1.-on;}}
    c=mix(c,haze(boat,bz),bm);
    // spray and sea-smoke along the horizon
    c=mix(c,sky(p,0.),fall(0.,.012,dy)*.6);
    // what is left of a breakwater, going out to sea
    float z0=a<.8?3.25:2.15,row=.43*min(a,1.75)*z0;
    for(int i=8;i>=0;i--){float f=float(i),pz=z0+f*(.34+.09*f),h1=hash(vec2(f,3.7)),high=(.13+.2*h1)*(1.-.035*f),bx=(row+.05*(h1-.5))/pz;
      if(abs(p.x-bx)>.12/pz)continue;
      float foot=1./pz,t=(foot-dy)*pz/high,x=(p.x-bx)*pz+t*high*.16*(h1-.45),w=.034*(1.+.25*noise(vec2(f,t*3.)))*(1.-.12*t);
      if(front<pz-.05&&t<1.2)continue;
      if(t<0.){c*=1.-.5*solid(abs(x)-w,.02)*fall(0.,1.3,-t);continue;}
      float ragged=1.-.12*noise(vec2(x*70.+f*9.,f)),on=solid(max((abs(x)-w)/pz,(t-ragged)*high/pz),px*1.4);
      vec3 wood=vec3(.075,.078,.074)*(.6+.8*noise(vec2(x*110.+f*7.,t*3.)));
      wood+=vec3(.2,.2,.18)*smoothstep(-.1,-1.,x/w)*(.5+.5*noise(vec2(f,t*9.)))+up*.12*fall(.0,.4,t);
      wood=mix(wood,vec3(.1,.13,.1),fall(.25,.55,t+.2*noise(vec2(x*60.,f)))*.5);
      c=mix(c,haze(wood,pz),on);
      if(pz>edge)c=mix(c,vec3(.68,.72,.69),fall(.0,.16,t)*on*.7*noise(vec2(x*80.,uTime*1.5+f)));}
    c*=1.+.12*flash;
    // the light doesn't reach your feet
    c*=1.-.45*smoothstep(.25,.7,dy);
  }
  c*=clamp(1.05-.62*pow(length((uv-vec2(.5,.45))*vec2(.95,.9)),2.),0.,1.);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.026;
  frag=vec4(c,1);}`;

const NAMES = ['uRes', 'uTime', 'uWave', 'uWash', 'uBack', 'uWet'] as const;

export async function mountShore(canvas: HTMLCanvasElement, word: string) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const prog = gl && compile(gl, VS, FS);
  if (!gl || !prog) return;
  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  const put = (image: TexImageSource) => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  await document.fonts.load('italic 80px Fell');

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
      put(sand);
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
