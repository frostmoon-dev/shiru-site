/**
 * The water behind the personal page: one full-screen fragment shader.
 *
 * At the top you look straight down on it: white roses, the red coming off them, and the name lying
 * under the surface, sinking for as long as nobody touches it. It opens on black water and a single
 * drop of blood. Petals come down, float for a while and drown; the roses can be pushed about, and shed
 * if you touch them; wherever you press, the water bleeds. The first screen of scrolling takes
 * you through the surface. From there it is the inside of the river, darker the further the page
 * goes, until the footer, where you look back up and see how far away the roses are.
 *
 * On the way down the belongings each have a room of their own (rooms.ts), drawn into the same water.
 *
 * Drawn twice. The slow, soft things (water, blood, light) go into a small picture first; then everything
 * with an edge (the name, roses, petals, motes) is laid over it at the screen's own resolution.
 */
import { compile, onMotionChange, prefersReducedMotion } from './env';
import { depth as howDeep, measureDepth } from './depth';
import { holding, onHoldChange } from './hold';
import { mountRooms, ROOMS_GLSL } from './rooms';
import { drip, trackLevel } from './sound';

const DROPS = 10;
const PETALS = 9;
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes, uPoint, uHand;
uniform vec3 uWarm;
uniform float uTime, uSink, uDive, uDepth, uUp, uTravel, uOpen, uRush, uRise, uBusy;
uniform vec2 uAt[3];
uniform vec3 uRose[3], uFall[${PETALS}];
uniform vec4 uPetal[${PETALS}];
uniform vec4 uDrop[${DROPS}];
uniform sampler2D uRoses, uRoses2, uRoses3, uWoman, uMoon, uName, uSoft, uMore;
uniform vec3 uRoseAr, uRoseW;
uniform float uWomanAr, uMoving;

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
// when she moves, her outline comes along in the right half of the picture
vec4 woman(vec2 p,float w,float turn,float blur){
  if(uMoving<.5)return cut(uWoman,p,w,uWomanAr,turn,blur);
  float c=cos(turn),s=sin(turn);
  vec2 q=mat2(c,-s,s,c)*p/vec2(w,w/uWomanAr)+.5,e=step(vec2(0),q)*step(q,vec2(1));
  q.x=clamp(q.x,.012,.988)*.5;
  float a=smoothstep(.03,.97,textureLod(uWoman,q+vec2(.5,0),blur).g)*e.x*e.y;
  return vec4(textureLod(uWoman,q,blur).rgb*a,a);}
vec4 cutRose(int idx,vec2 p,float w,float turn,float blur){
  if(idx==0)return cut(uRoses,p,w,uRoseAr.x,turn,blur);
  if(idx==1)return cut(uRoses2,p,w,uRoseAr.y,turn,blur);
  return cut(uRoses3,p,w,uRoseAr.z,turn,blur);}
vec3 rose(vec4 s){float l=dot(s.rgb,vec3(.3,.6,.1));
  return mix(vec3(l),s.rgb,.5)*vec3(.8,.86,.86)*(.3+.72*smoothstep(0.,.9,l/max(s.a,.01)));}

vec2 ripples(vec2 p){vec2 g=vec2(0);if(uBusy<.5)return g;
  for(int i=0;i<${DROPS};i++){float t=uTime-uDrop[i].z;if(t<0.||t>5.)continue;
    vec2 v=p-uDrop[i].xy;float d=length(v)+1e-4,r=d-t*.24;if(abs(r)>.3)continue;
    g+=v/d*sin(r*56.)*exp(-abs(r)*15.)*exp(-t*1.05)*uDrop[i].w;}
  return g;}
// how much light is left; on the way back up it opens sooner than it closed
float light(){return pow(1.-uDepth,mix(1.6,.7,uRise));}

`;

const SOFT = `${HEAD}
layout(location=0) out vec4 soft;
layout(location=1) out vec4 more;
// where a press or a falling drop broke the surface, it bleeds
float bleeding(vec2 p){float s=0.;
  for(int i=0;i<${DROPS};i++){float t=uTime-uDrop[i].z;if(t<0.||t>6.||uDrop[i].w<.95)continue;
    vec2 v=p-uDrop[i].xy;float R=.012+.115*pow(t,.7);if(length(v)>R*2.)continue;
    float n=fbm(v*11.+uDrop[i].xy*7.+vec2(0,-t*.2)),l=length(v)/R;
    s+=fall(-.2,1.15,l+(n-.42)*2.6)*fall(.5,2.,l)*exp(-t*.55)*smoothstep(0.,.5,t);}
  return min(s,1.);}

// the net of light that moving water throws: soft cells that keep changing shape, brightest where their edges meet
float net(vec2 p){
  p=p*1.5+.5*vec2(noise(p*1.3+uTime*.12),noise(p*1.3+5.-uTime*.1));
  vec2 id=floor(p),f=fract(p);float a=9.,b=9.,c=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);float h=hash(id+o)*6.28;
    vec2 v=o+.5+.38*vec2(sin(h+uTime*.42),cos(h*1.7+uTime*.36))-f;float d=dot(v,v);
    if(d<a){c=b;b=a;a=d;}else if(d<b){c=b;b=d;}else if(d<c)c=d;}
  float e=1.-smoothstep(0.,.62,b-a),k=1.-smoothstep(0.,.9,c-a);
  return (e*e*e*.42+k*k*k*.8)*(.35+.9*noise(p*.6-uTime*.07));}

vec2 swell(vec2 p){return .5*(vec2(fbm(p*3.+uTime*.09),fbm(p*3.+9.-uTime*.08))-.46);}

// the water and the moon; the red is kept apart, because it stains the name as well
vec3 surface(vec2 p,float a,vec2 sw,out float red,out float plume){
  float zoom=1.+uDive*uDive*2.4;
  vec2 g=ripples(p)+sw,w=(p+g*.05)/zoom;
  vec3 c=mix(vec3(.012,.026,.03),vec3(.045,.095,.1),fbm(w*2.2+uTime*.03)*fall(.1,.9,length(w*vec2(.7,1.))));
  // a moon, in pieces
  vec4 mn=cut(uMoon,(p+g*.3+.05*vec2(fbm(vec2(p.x*3.,p.y*26.+uTime*.25))-.5,0))/zoom-vec2(.02,-.36),.15+.05*min(a,1.),1.,0.,1.);
  c+=mn.rgb*vec3(.5,.62,.62)*.6*smoothstep(.02,.4,uOpen)*smoothstep(.3,.62,fbm(vec2(p.x*4.,p.y*30.-uTime*.2)));
  vec2 b=w+.22*(vec2(fbm(w*3.+uTime*.05),fbm(w*3.+5.-uTime*.04))-.5);
  // the moonlight in it, stronger where your hand is
  c+=vec3(.05,.075,.08)*net((p+g*.12)/zoom*3.4)*(.45+1.1*exp(-dot(p-uPoint,p-uPoint)*7.)*uHand.x)*smoothstep(.3,.9,uOpen);
  // each of them bleeds at its own pace, and more when you come near (uWarm)
  float near=min(length(b-uAt[0])-uWarm.x,min(length((b-uAt[1])*vec2(1,.9))-uWarm.y,length(b-uAt[2])+.1-uWarm.z))+.5*(1.-smoothstep(.4,1.,uOpen));
  red=.85*fall(.05,.5,near)*smoothstep(.25,.7,fbm(b*5.+vec2(0,-uTime*.06)));
  plume=bleeding(p+g*.04)*.85*(1.-uDive);
  return c;}

vec3 below(vec2 p,float a){
  // cold moonlight at the top, and then only the teal that is left when everything else has been taken out
  float d=uDepth,lit=light(),moon=fall(0.,.55,d);
  vec3 c=mix(vec3(.004,.0145,.0155),mix(vec3(.018,.084,.082),vec3(.044,.088,.108),moon),lit*fall(-.55,.6,p.y));
  // light that got this far
  float x=p.x+p.y*.22;
  float rays=pow(fbm(vec2(x*3.2+uTime*.02,uTime*.07)),2.6)*2.4+.5*pow(fbm(vec2(x*8.-uTime*.03,3.+uTime*.05)),3.);
  c+=mix(vec3(.07,.22,.21),vec3(.17,.25,.275),moon)*rays*lit*fall(-.5,.55,p.y);
  // just under the surface the net is still sharp
  if(lit>.2)c+=vec3(.13,.2,.21)*net(vec2(p.x*2.6,p.y*4.+uTravel*2.2))*lit*lit*lit*fall(-.5,.3,p.y);
  // the red, thinning out
  vec2 b=mat2(.8,.6,-.6,.8)*(p*1.25+vec2(0,uTravel*.35));b+=1.1*vec2(fbm(b*1.7+uTime*.03),fbm(b*1.7+7.-uTime*.03));
  c=mix(c,vec3(.3,.012,.028),smoothstep(.5,.82,fbm(b*2.1))*.75*pow(max(0.,1.-d*1.7),1.2));
  // your lantern
  c+=vec3(.018,.04,.04)*exp(-dot(p-uPoint,p-uPoint)*9.)*(1.-uUp);
  // looking up: a round window of light, which is what the surface looks like from underneath
  if(uUp>0.){vec2 v=(p-vec2(0,-.25))/min(1.,.45+a*.6);float R=length(v)+.035*(fbm(p*5.+uTime*.12)-.5);
    c=mix(c,vec3(.36,.5,.49)*(.6+.7*fbm(v*9.+uTime*.1)),fall(.1,.27,R)*uUp*(.62+.07*sin(uTime*.55)));
    c+=vec3(.1,.17,.165)*exp(-max(R-.2,0.)*7.)*uUp;}
  return c;}

void main(){
  float a=uRes.x/uRes.y;vec2 uv=gl_FragCoord.xy/uRes;uv.y=1.-uv.y;
  vec2 p=(uv-.5)*vec2(a,1),sw=swell(p);
  float under=smoothstep(.35,1.,uDive),red=0.,plume=0.;
  vec3 c=vec3(0);
  if(under<1.)c+=surface(p,a,sw,red,plume)*(1.-under);
  if(under>0.)c+=below(p,a)*under;
  float dither=(hash(gl_FragCoord.xy)-.5)/255.;
  soft=vec4(sqrt(c)+dither,1);
  more=vec4(sw*2.+.5,red,plume)+dither;}`;

const SHARP = `${HEAD}${ROOMS_GLSL}
out vec4 frag;
// petals: xy, half length, turn; then height above the water, how far drowned, how side-on it is
vec3 petals(vec3 c,vec2 p,float there){
  if(there<=0.)return c;
  for(int i=0;i<${PETALS};i++){vec4 k=uPetal[i];vec3 f=uFall[i];if(k.z<=0.)continue;
    float s=k.z*(1.+f.x*1.3-.25*f.y);vec2 d=p-k.xy;if(dot(d,d)>s*s*7.)continue;
    float co=cos(k.w),si=sin(k.w),soft=.07+f.x*.45+f.y*.3;mat2 m=mat2(co,-si,si,co);
    for(int j=0;j<2;j++){
      vec2 q=m*(d-(j==0?vec2(.012,.02)*(1.+f.x*2.5):vec2(0)))/s;q.x/=max(.22,f.z);
      q.x+=.16*q.y*q.y;
      float wide=.74*sqrt(max(0.,1.-q.y*q.y))*(.72-.34*q.y),notch=.12*exp(-q.x*q.x*30.);
      float in_=fall(-soft,soft,max(abs(q.x)-wide,-q.y-1.+notch))*step(abs(q.y),1.3);
      if(j==0){c*=1.-.5*in_*(1.-f.y);continue;}
      float vein=.93+.07*sin(q.x/(1.15-q.y*.5)*26.),lit=.6+.4*smoothstep(-.8,.7,-q.y+q.x*.5);
      vec3 t=mix(vec3(.8,.79,.74),vec3(.62,.3,.3),smoothstep(-.1,1.,q.y))*vein*lit*(.75+.25*f.z);
      t=mix(t,vec3(.2,.012,.022),smoothstep(0.,.7,f.y));
      c=mix(c,t,in_*(1.-.55*f.x)*(1.-smoothstep(.45,1.,f.y))*there);}}
  return c;}

vec3 surface(vec3 c,vec2 p,float a,vec4 m){
  float dive=uDive,zoom=1.+dive*dive*2.4;
  vec2 rp=ripples(p),g=rp+(m.xy-.5)*.5;
  // she is always there, a long way down; and when the name has sunk far enough, she comes up for it
  float near_=smoothstep(.22,.8,uSink)*smoothstep(.6,1.,uOpen),tall=mix(.74,.9,near_)*min(1.,.5+a*.75),drift=.05*sin(uTime*.19);
  vec2 wq=(p+g*(.09-.04*near_))/zoom-vec2(.012*sin(uTime*.23)-uPoint.x*.02,.05-.03*near_+.01*sin(uTime*.31));
  if(dive<.9){vec4 wm=woman(wq,tall*uWomanAr,drift,3.2-2.4*near_+dive*3.);
    c=mix(c,wm.rgb/max(wm.a,.01)*vec3(.5,.64,.62),wm.a*(.07+.5*near_)*smoothstep(.5,1.,uOpen)*fall(.35,.9,dive));}
  // the name, going down
  float nm=0.,lod=max(0.,uSink*3.-.3)+dive*2.5,far=exp2(lod)*.9/uRes.y;
  vec2 q=(p+g*(.035+.065*uSink))/zoom/(1.-uSink*.16);q.y+=.075-uSink*.02;
  vec2 tq=q/vec2(a,1)+.5;
  if(lod<.05)nm=texture(uName,tq).a;
  else for(int i=0;i<6;i++){float an=float(i)*1.047+.3;nm+=textureLod(uName,tq+vec2(cos(an)/a,sin(an))*far,lod).a/6.;}
  c=mix(c,mix(vec3(.93,.95,.9),vec3(.16,.3,.3),smoothstep(0.,1.,uSink)),nm*(1.-uSink*.3)*fall(.25,.75,dive)*smoothstep(.16,.5,uOpen));
  c=mix(c,vec3(.36,.012,.03),m.z*(1.-.45*nm));
  c=mix(c,vec3(.42,.008,.026),m.w*(1.-.3*nm));
  c+=vec3(.6,.75,.75)*pow(max(0.,dot(normalize(vec3(-g*1.4,1.)),normalize(vec3(.25,.5,.9)))-.86),2.)*3.;
  // the roses: you pass them on the way in, and they grow, blur and slide out of sight
  float size=mix(1.,.72,fall(.6,1.2,a));
  for(int i=0;i<3;i++){float f=float(i),come=1.-smoothstep(.26+f*.07,.8+f*.1,uOpen);
    float wd=(i==0?.54:i==1?.5:.32)*size*(1.+dive*1.1)*(1.+.025*sin(uTime*.5+f*2.1)),turn=(i==0?-.5:i==1?2.4:.9)+.09*sin(uTime*.21+f*2.)+(dive*.35+come*.9)*(i==1?-1.:1.)+uRose[i].z;
    vec2 r=uAt[i]*(1.+dive*1.7+come*1.5)+.018*vec2(sin(uTime*.27+f),cos(uTime*.22+f*3.))+uRose[i].xy;
    vec2 away=abs(p-r);if(max(away.x,away.y)>wd*.62+.05)continue;
    c*=1.-.75*cutRose(i,p-r-vec2(.015,.026),wd,turn,4.).a;
    float rw=i==0?uRoseW.x:i==1?uRoseW.y:uRoseW.z;
    float px=max(0.,log2(rw/(wd*uRes.y))-.4);
    vec4 s=cutRose(i,p-r,wd,turn,px+dive*2.6);
    c=c*(1.-s.a)+rose(s);}
  c=petals(c,p/(1.+dive*1.7),fall(.3,.8,dive));
  // the first drop, on its way down
  if(uOpen<.13){float h=1.-uOpen/.13,R=.007+.06*h*h;c=mix(c,vec3(.5,.01,.03),fall(R*(1.-h*.8),R*1.25,length(p-vec2(0,-.02)))*(1.-.6*h));}
  // quieter where the words are, and under the menu
  c*=mix(.16,1.,smoothstep(-.5,-.33,p.y+.07*dive));
  return c*(1.-.72*smoothstep(.1,.42,p.y)*fall(.25,.75,abs(p.x)/max(a*.62,.5)));}

vec3 below(vec3 c,vec2 p,float a,vec4 m){
  // whatever touches the water down here bends the room as well
  vec2 g=ripples(p);m.xy+=g*1.6;
  c=mix(rooms(c,p,a,m),c,uRise*.8);
  c+=vec3(.42,.56,.53)*max(0.,dot(g,vec2(.45,-.9)))*.3;
  float lit=light(),glow=exp(-dot(p-uPoint,p-uPoint)*9.);
  // air: it goes up, whatever you do
  for(int i=0;i<2;i++){float f=float(i),s=4.2+f*3.6;
    vec2 q=p*s+vec2(f*5.3+.22*sin(uTime*.7+p.y*4.+f),uTravel*s*(1.08+.24*f)+uTime*(.2+.13*f)),id=floor(q);
    float h=hash(id+f*3.+11.);if(h<.93-.5*uRise)continue;
    float R=.03+.055*fract(h*71.);
    vec2 v=(fract(q)-.3-.4*vec2(hash(id+1.7),hash(id+8.3)))*vec2(1.+.4*uRush,1./(1.+1.5*uRush));
    float rim=fall(0.,.012+.25*R,abs(length(v)-R)),shine=fall(0.,R*.45,length(v+R*vec2(.35,.4)));
    c+=vec3(.55,.72,.69)*(rim*.45+shine*.8)*(.12+.3*lit+.45*glow+.25*uRise)*(1.-.6*uUp);}
  // silt: it hangs where it is, sinking slowly, so it streams past as you go down
  for(int i=0;i<3;i++){float f=float(i),s=7.+f*6.;
    vec2 m=p*s+vec2(f*3.7+.3*sin(uTime*.1+f),uTravel*s*(.75-f*.2)-uTime*.05*(f+1.)),id=floor(m);
    float r=hash(id+f+3.3);if(r<.66)continue;
    vec2 o=vec2(hash(id+f),hash(id+f+7.1))*.7+.15;
    float tw=.6+.4*sin(uTime*(.4+r)+r*40.);
    c+=vec3(.5,.66,.62)*fall(.01,.05+.05*r,length((fract(m)-o)*vec2(1.+.4*uRush,1./(1.+1.6*uRush))))*tw*(.1+.22*lit+.5*glow)*(1.-.6*uUp);}
  // the roses, from underneath and a long way down; and in the middle of them, whoever it was
  if(uUp>0.){vec2 v=(p-vec2(0,-.25))/min(1.,.45+a*.6)+(m.xy-.5)*.02;
    vec4 wm=woman(v-vec2(.006*sin(uTime*.3),.012),.27*uWomanAr,.2+.07*sin(uTime*.17),2.4);
    c=mix(c,vec3(.008,.022,.024)+.05*wm.rgb,smoothstep(.05,.75,wm.a)*.93*uUp);
    for(int i=0;i<5;i++){float f=float(i),an=f*1.257+.5+uTime*.012;vec2 r=vec2(cos(an),sin(an)*.9)*(.18+.025*sin(f*5.));
      float wd=.115+.03*sin(f*3.);if(length(v-r)>wd*.62)continue;
      int ri=i-(i/3)*3;
      float rw=ri==0?uRoseW.x:ri==1?uRoseW.y:uRoseW.z;
      vec4 s=cutRose(ri,v-r,wd,an+f,max(0.,log2(rw/(wd*uRes.y))));
      c=mix(c,rose(s)/max(s.a,.01)*.62+vec3(.03,.0,.008),s.a*.92*uUp);}
    // what they let go of comes all the way down to you
    c=petals(c,p,uUp*.9);}
  return c;}

void main(){
  float a=uRes.x/uRes.y;vec2 at=gl_FragCoord.xy/uRes,uv=vec2(at.x,1.-at.y);
  vec2 p=(uv-.5)*vec2(a,1);
  float under=smoothstep(.35,1.,uDive);
  vec3 base=texture(uSoft,at).rgb,c=vec3(0);base*=base;
  vec4 m=texture(uMore,at);
  // the small picture already holds both waters in the right proportion
  if(under<1.)c+=surface(base,p,a,m)*(1.-under);
  if(under>0.)c+=below(base,p,a,m)*under;
  // your hand in it: a little moonlight, and a ring that comes after. Over something you can press, it opens and reddens
  if(uHand.x>0.){float d=length(p-uPoint),R=.016+.015*uHand.y;
    c+=(vec3(.03,.045,.048)*exp(-d*d*70.)+mix(vec3(.3,.37,.36),vec3(.46,.07,.1),uHand.y)*fall(0.,.0011+1.2/uRes.y,abs(d-R)))*uHand.x;}
  c*=clamp(1.-.85*pow(length((uv-.5)*vec2(.9,1.)),2.2),0.,1.);
  // 16 mm: the grain changes with the frame, 24 times a second, and sits in the greys more than in the black
  c+=(hash(gl_FragCoord.xy+floor(fract(uTime)*24.)*3.79)-.5)*(.024+.05*sqrt(max(0.,dot(c,vec3(.33)))));
  frag=vec4(c,1);}`;

type Art = { roses: [string, string, string]; woman: string; moving: string; moon: string };
const UNITS = ['uRoses', 'uRoses2', 'uRoses3', 'uWoman', 'uMoon', 'uName', 'uSoft', 'uMore', 'uRoomA', 'uRoomB'] as const;
const U_WOMAN = 3, U_NAME = 5, U_SOFT = 6, U_MORE = 7, U_ROOMS: [number, number] = [8, 9];
const NAMES = ['uRes', 'uPoint', 'uTime', 'uSink', 'uDive', 'uDepth', 'uUp', 'uTravel', 'uOpen', 'uRush', 'uAt', 'uRose', 'uPetal', 'uFall', 'uDrop', 'uRoseAr', 'uRoseW', 'uWomanAr', 'uMoving', 'uHand', 'uWarm', 'uRise', 'uBusy', 'uHas', 'uDolly', 'uShift', 'uKind'] as const;

export async function mountWater(canvas: HTMLCanvasElement, name: HTMLElement, art: Art) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const soft = gl && compile(gl, VS, SOFT), sharp = gl && compile(gl, VS, SHARP);
  if (!gl || !soft || !sharp) return;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const textures = UNITS.map(() => gl.createTexture());
  const passes = [soft, sharp].map((prog) => {
    gl.useProgram(prog);
    UNITS.forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog, n), i));
    return { prog, at: Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof NAMES)[number], WebGLUniformLocation | null> };
  });
  const small = gl.createFramebuffer();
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
  const [loaded] = await Promise.all([
    Promise.all([art.roses[0], art.roses[1], art.roses[2], art.woman, art.moon].map(async (src, i) => {
      const im = await image(src);
      put(i, im);
      return im;
    })),
    document.fonts.load('italic 80px Fell'),
  ]);
  const roseImgs = [loaded[0]!, loaded[1]!, loaded[2]!];
  const womanImg = loaded[3]!;
  const roseAr: [number, number, number] = [
    roseImgs[0].naturalWidth / roseImgs[0].naturalHeight,
    roseImgs[1].naturalWidth / roseImgs[1].naturalHeight,
    roseImgs[2].naturalWidth / roseImgs[2].naturalHeight,
  ];
  const roseW: [number, number, number] = [
    roseImgs[0].naturalWidth,
    roseImgs[1].naturalWidth,
    roseImgs[2].naturalWidth,
  ];
  const womanAr = womanImg.naturalWidth / womanImg.naturalHeight;

  // She moves, once the film has come; until then, and wherever it isn't allowed to play, the still will do.
  const film = document.createElement('video');
  let filmed = -1;
  function roll() {
    if (still || held || film.src || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    film.muted = film.loop = film.playsInline = true;
    film.preload = 'auto';
    film.src = art.moving;
  }
  function nextFrame() {
    const seen = !still && (dive < 0.9 || up > 0);
    if (seen === film.paused && film.src) seen ? film.play().catch(() => {}) : film.pause();
    if (!seen || film.readyState < 2 || film.paused || film.currentTime === filmed) return;
    filmed = film.currentTime;
    put(U_WOMAN, film);
  }

  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (a: number, b: number, v: number) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));
  let W = 0, H = 0, scale = 1, still = prefersReducedMotion(), held = holding();
  const word = name.textContent!.trim();
  let softW = 0, softH = 0, softScale = 1;
  function resizeSoft() {
    const k = Math.min(1, Math.sqrt(4.2e5 / (W * H))) * softScale;
    softW = Math.round(W * k);
    softH = Math.round(H * k);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, small);
    for (const [n, i] of [U_SOFT, U_MORE].entries()) {
      gl!.activeTexture(gl!.TEXTURE0 + i);
      gl!.bindTexture(gl!.TEXTURE_2D, textures[i]!);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, softW, softH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0 + n, gl!.TEXTURE_2D, textures[i]!, 0);
    }
    gl!.drawBuffers([gl!.COLOR_ATTACHMENT0, gl!.COLOR_ATTACHMENT1]);
  }
  function size() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    const k = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(8.3e6 / (W * H))) * scale;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    resizeSoft();
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = canvas.width;
    c.height = canvas.height;
    g.textAlign = 'center';
    g.font = 'italic 100px Fell';
    const px = Math.min(c.height * 0.3, (c.width * 0.58 * 100) / g.measureText(word).width);
    g.font = `italic ${px}px Fell`;
    g.fillText(word, c.width / 2, c.height / 2 + px * 0.24);
    put(U_NAME, c);
    // where the roses lie: spread out on a wide screen, closer in on a tall one
    const a = W / H, tall = 1 - smooth(0.6, 1.2, a);
    rests.set([-a * 0.37, -0.25 - 0.03 * tall, a * 0.385, 0.2 - 0.13 * tall, a * 0.3, -0.42]);
    reach = 0.26 * (1 - 0.28 * tall);
    scrolled();
  }

  const drops = new Float32Array(DROPS * 4).fill(-99);
  let nextDrop = 0;
  let touched = -99; // when the water was last touched: still water is cheaper to draw
  const drop = (x: number, y: number, power: number) => {
    drops.set([x, y, (touched = time), power], nextDrop * 4);
    nextDrop = (nextDrop + 1) % DROPS;
    for (let i = 0; i < 3; i++) {
      const dx = rests[i * 2]! - x, dy = rests[i * 2 + 1]! - y, d = Math.hypot(dx, dy) + 0.05;
      speed[i * 3]! += (dx / d) * power * 0.02 * Math.exp(-d * 2);
      speed[i * 3 + 1]! += (dy / d) * power * 0.02 * Math.exp(-d * 2);
    }
    if (dive < 0.8) drip(power, (x / (W / H)) * 2);
  };

  // The roses give when something moves through the water near them, and come back slowly.
  const rests = new Float32Array(6), roses = new Float32Array(9), speed = new Float32Array(9);
  let reach = 0.3;
  function push(x: number, y: number, dx: number, dy: number) {
    for (let i = 0; i < 3; i++) {
      const rx = x - rests[i * 2]! - roses[i * 3]!, ry = y - rests[i * 2 + 1]! - roses[i * 3 + 1]!;
      const k = Math.max(0, 1 - Math.hypot(rx, ry) / (reach * 1.25));
      speed[i * 3]! += dx * k * 1.5;
      speed[i * 3 + 1]! += dy * k * 1.5;
      speed[i * 3 + 2]! += (rx * dy - ry * dx) * k * -14;
    }
    for (const p of petals) {
      if (p.high > 0 || !p.size) continue;
      const k = Math.max(0, 1 - Math.hypot(x - p.x, y - p.y) / 0.2);
      p.vx += dx * k * 1.8;
      p.vy += dy * k * 1.8;
      p.spin += (dx - dy) * k * 9;
    }
  }

  // Petals: they come down from above you, land, float for a while, then go the way of the name.
  const petals = Array.from({ length: PETALS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 0, turn: 0, spin: 0, high: 0, age: 0, stay: 0, down: 0 }));
  const petalAt = new Float32Array(PETALS * 4), petalFall = new Float32Array(PETALS * 3);
  let nextPetal = 0.6;
  function shed(x: number, y: number, high = 1, vx = 0, vy = 0) {
    const p = petals.find((q) => !q.size);
    if (!p) return;
    const r = Math.random;
    Object.assign(p, { x, y, vx, vy, high, down: 0, age: 0, size: 0.024 + r() * 0.014, turn: r() * 6.3, spin: (r() - 0.5) * 2.4, stay: 9 + r() * 8 });
  }
  // At the bottom you see them from underneath: small against the light, then larger as they reach you.
  let below = false, nextLate = 0;
  function sinkPetals(dt: number) {
    const near = Math.min(1, 0.45 + (W / H) * 0.6);
    if ((nextLate -= dt) < 0) {
      const p = petals.find((q) => !q.size), an = Math.random() * 6.3, r = 0.03 + Math.random() * 0.12;
      if (p) Object.assign(p, { x: Math.cos(an) * r, y: Math.sin(an) * r, age: 0, size: 0.006, turn: an, spin: (Math.random() - 0.5) * 1.6, stay: 8 + Math.random() * 3 });
      nextLate = 0.9 + Math.random() * 0.9;
    }
    for (const [i, p] of petals.entries()) {
      if (!p.size) continue;
      p.age += dt;
      const t = p.age / p.stay, wide = 1 + t * t * 5;
      p.turn += p.spin * dt;
      if (t >= 1) p.size = 0;
      petalAt.set([p.x * wide * near + Math.sin(p.age * 0.9 + i) * 0.02 * wide, -0.25 + p.y * wide * near + t * t * 0.18, p.size && (0.007 + 0.036 * t * t), p.turn], i * 4);
      petalFall.set([0, Math.max(0.16, (t - 0.55) * 2.2), 0.35 + 0.65 * Math.abs(Math.cos(p.age * 1.1 + i))], i * 3);
    }
  }
  function clearPetals() {
    for (const p of petals) p.size = 0;
    petalAt.fill(0);
  }
  function fallPetals(dt: number) {
    for (const [i, p] of petals.entries()) {
      if (!p.size) continue;
      p.age += dt;
      const flying = p.high > 0;
      if (flying) {
        p.high -= dt * 0.36;
        p.x += (p.vx + Math.sin(p.age * 2.6 + i) * 0.07) * dt;
        p.y += (p.vy + Math.cos(p.age * 2.1 + i) * 0.05) * dt;
        if (p.high <= 0) {
          p.high = 0;
          p.stay += p.age;
          drop(p.x, p.y, 0.4);
        }
      } else {
        p.x += (p.vx + Math.sin(time * 0.2 + i) * 0.006) * dt;
        p.y += (p.vy + 0.006) * dt;
        const drag = Math.exp(-dt * 1.3);
        p.vx *= drag;
        p.vy *= drag;
        p.spin *= drag;
        if (p.age > p.stay && (p.down += dt / 5) >= 1) p.size = 0;
      }
      p.turn += (p.spin + 0.05) * dt;
      petalAt.set([p.x, p.y, p.size, p.turn], i * 4);
      petalFall.set([p.high, p.down, flying ? 0.35 + 0.65 * Math.abs(Math.cos(p.age * 2.4 + i)) : 1], i * 3);
    }
  }
  function settle(dt: number) {
    for (let i = 0; i < 9; i++) {
      speed[i]! += (-roses[i]! * 2.2 - speed[i]! * 1.3) * dt;
      roses[i]! += speed[i]! * dt;
    }
  }

  let time = 0, last = 0, raf = 0, sink = 0.95, stray = 7;
  let rush = 0, was = 0, rising = 0;
  let open = 0, hurry = 1, struck = false;
  let dive = 0, depth = 0, up = 0, travel = 0;
  let px = 0, py = 0, gx = 0, gy = 0, sx = 9, sy = 9, ox = 9, oy = 9;
  // your hand: whether there is one (a mouse), and whether it is over something that can be pressed
  let hand = 0, handTo = 0, over = 0, overTo = 0;
  let rise = 0, riseTo = 0; // swimming back up
  let calm = 0, beat = 0; // the tape: how loud it usually is, and when the water last jumped
  const warm = new Float32Array(3);
  const foot = document.querySelector<HTMLElement>('footer');
  const rooms = mountRooms(gl, U_ROOMS, () => (still || held) && paint());
  function scrolled() {
    if (!H) return;
    travel = scrollY / H;
    dive = clamp(scrollY / (innerHeight * 0.95));
    depth = howDeep();
    up = foot ? clamp((innerHeight - foot.getBoundingClientRect().top) / (innerHeight * 0.75)) : 0;
    up *= up;
    rooms.scrolled();
    if (held) turnOver();
    if (still || held) paint();
  }

  function paint() {
    if (!W || !H) return;
    const room = rooms.bind(still, still || held);
    for (const [i, { prog, at }] of passes.entries()) {
      const w = i ? canvas.width : softW, h = i ? canvas.height : softH;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, i ? null : small);
      // the first pass must not be able to read what it is writing
      for (const n of [U_SOFT, U_MORE]) {
        gl!.activeTexture(gl!.TEXTURE0 + n);
        gl!.bindTexture(gl!.TEXTURE_2D, i ? textures[n]! : null);
      }
      gl!.viewport(0, 0, w, h);
      gl!.useProgram(prog);
      gl!.uniform2f(at.uRes, w, h);
      gl!.uniform2f(at.uPoint, px, py);
      gl!.uniform1f(at.uTime, time);
      gl!.uniform1f(at.uSink, sink);
      gl!.uniform1f(at.uDive, dive);
      gl!.uniform1f(at.uDepth, depth);
      gl!.uniform1f(at.uUp, up);
      gl!.uniform1f(at.uTravel, travel);
      gl!.uniform1f(at.uOpen, open);
      gl!.uniform1f(at.uRush, rush);
      gl!.uniform1f(at.uRise, rise);
      gl!.uniform1f(at.uBusy, time - touched < 5 ? 1 : 0);
      gl!.uniform3fv(at.uWarm, warm);
      gl!.uniform2f(at.uHand, still || held ? 0 : hand, over);
      gl!.uniform2fv(at.uAt, rests);
      gl!.uniform3fv(at.uRose, roses);
      gl!.uniform4fv(at.uPetal, petalAt);
      gl!.uniform3fv(at.uFall, petalFall);
      gl!.uniform4fv(at.uDrop, drops);
      gl!.uniform3f(at.uRoseAr, roseAr[0], roseAr[1], roseAr[2]);
      gl!.uniform3f(at.uRoseW, roseW[0], roseW[1], roseW[2]);
      gl!.uniform1f(at.uWomanAr, womanAr);
      gl!.uniform1f(at.uMoving, filmed < 0 ? 0 : 1);
      gl!.uniform2fv(at.uHas, room.has);
      gl!.uniform2fv(at.uDolly, room.dolly);
      gl!.uniform1f(at.uShift, room.shift);
      gl!.uniform1i(at.uKind, room.kind);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }
  }

  /** Somewhere on the screen, in the water's own coordinates. */
  const touchAt = (x: number, y: number, power: number) => drop((x / W - 0.5) * (W / H), y / H - 0.5, power);
  // The tape is playing: when a low note swells, the water around it does too.
  function dance(now: number) {
    const loud = trackLevel();
    if (!loud) return;
    if (loud > calm * 1.08 && now - beat > 210) {
      beat = now;
      const r = document.querySelector('.is-playing .thing__art')?.getBoundingClientRect();
      if (r && r.bottom > 0 && r.top < innerHeight) touchAt(r.left + r.width / 2, r.top + r.height / 2, 0.3 + Math.min(0.6, (loud - calm) * 4));
    }
    calm += (loud - calm) * 0.04;
  }

  // If the machine can't keep up, give up what is seen least first: the soft picture, then pixels
  // beyond the ordinary screen's, and only then real sharpness. A stumble while loading doesn't count.
  let slow = 0, counted = 0, strikes = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (gap < 250 && time > 1.5) {
      slow += gap;
      if (++counted === 40) {
        strikes = slow / counted > 27 ? strikes + 1 : 0;
        slow = counted = 0;
        if (strikes === 2) {
          strikes = 0;
          const least = Math.max(0.7, 1 / Math.min(devicePixelRatio || 1, 2.5));
          if (softScale > 0.6) {
            softScale *= 0.7;
            resizeSoft();
          } else if (scale > least || scale > 0.7) {
            scale = scale > least ? Math.max(least, scale * 0.8) : 0.7;
            size();
          }
        }
      }
    }
    const dt = Math.min(0.1, gap / 1000);
    time += dt;
    if (dive < 0.95) {
      if (open < 1) {
        open = Math.min(1, open + (dt / 4.4) * hurry);
        sink = 0.95 - 0.91 * smooth(0.16, 0.85, open);
        if (!struck && open >= 0.13) {
          struck = true;
          drop(0, -0.02, 1.5);
        }
      } else if (rising > 0) {
        rising -= dt;
        sink = Math.max(0.03, sink - dt * 0.62);
      } else sink = Math.min(0.84, sink + dt / 15);
      settle(dt);
      fallPetals(dt);
      if (open > 0.5 && (nextPetal -= dt) < 0) {
        nextPetal = 1.6 + Math.random() * 2.6;
        shed((Math.random() - 0.5) * (W / H) * 0.85, Math.random() * 0.62 - 0.42);
      }
      if (time > stray) {
        stray = time + 3.5 + Math.random() * 3;
        drop((Math.random() - 0.5) * (W / H) * 0.8, (Math.random() - 0.5) * 0.7, 0.45);
      }
    }
    // gone before it had finished opening: have it open by the time they come back
    if (dive >= 0.95 && open < 1) {
      open = 1;
      sink = 0.84;
      struck = true;
    }
    turnOver();
    if (below) sinkPetals(dt);
    rush += (Math.min(1.6, Math.abs(travel - was) / Math.max(dt, 0.008) / 2.2) - rush) * Math.min(1, dt * 7);
    was = travel;
    const k = 1 - Math.exp(-dt * 5);
    px += (gx - px) * k;
    py += (gy - py) * k;
    hand += (handTo - hand) * k;
    over += (overTo - over) * Math.min(1, dt * 9);
    rise += (riseTo - rise) * Math.min(1, dt * (riseTo ? 3 : 1.4));
    if (dive < 0.95)
      for (let i = 0; i < 3; i++) {
        const close = gx || gy ? Math.max(0, 1 - Math.hypot(px - rests[i * 2]!, py - rests[i * 2 + 1]!) / 0.46) : 0;
        warm[i]! += (0.13 * close + 0.024 * Math.sin(time * 0.5 + i * 2.1) - warm[i]!) * (1 - Math.exp(-dt * 1.2));
      }
    dance(now);
    nextFrame();
    paint();
  }
  /** The petals at the surface and the ones at the bottom are not the same petals. */
  function turnOver() {
    if (up > 0.02 === below) return;
    below = !below;
    clearPetals();
  }
  function run() {
    cancelAnimationFrame(raf);
    raf = 0;
    film.pause(); // nextFrame() starts it again
    if (still) {
      open = 1;
      sink = 0.08;
      time = 6;
      paint();
    } else if (held) {
      // where it was, but with the name up where it can be read
      open = 1;
      struck = true;
      sink = 0.08;
      rush = 0;
      time = Math.max(6, time);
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
    handTo = e.pointerType === 'mouse' ? 1 : 0;
    if (still || held) return;
    if (dive > 0.8) {
      if (e.type === 'pointerdown') drop(gx, gy, 0.6);
      return;
    }
    const jump = Math.hypot(gx - ox, gy - oy);
    if (e.type === 'pointermove' && jump < 0.3) push(gx, gy, gx - ox, gy - oy);
    ox = gx;
    oy = gy;
    if (e.type === 'pointerdown') {
      hurry = 3;
      for (let i = 0; i < 3; i++) {
        if (Math.hypot(gx - rests[i * 2]!, gy - rests[i * 2 + 1]!) > reach) continue;
        speed[i * 3 + 2]! += (Math.random() < 0.5 ? -1 : 1) * 0.35;
        for (let n = 0; n < 3; n++) {
          const an = Math.random() * 6.3;
          shed(gx, gy, 0.35 + n * 0.12, Math.cos(an) * 0.13, Math.sin(an) * 0.13);
        }
      }
    }
    if (e.type === 'pointerdown' || Math.hypot(gx - sx, gy - sy) > 0.07) {
      sx = gx;
      sy = gy;
      drop(gx, gy, e.type === 'pointerdown' ? 1 : 0.65);
      sink = Math.max(0, sink - 0.1);
    }
  };
  addEventListener('pointermove', touch, { passive: true });
  addEventListener('pointerdown', touch, { passive: true });
  addEventListener('scroll', scrolled, { passive: true });
  document.addEventListener('pointerover', (e) => (overTo = (e.target as Element).closest?.('a, button, label, .thing__art') ? 1 : 0), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => (handTo = 0));
  // something on the page touched the water
  document.addEventListener('water:touch', (e) => {
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    if (W && !still && !held) touchAt(x, y, 0.75);
  });
  document.addEventListener('water:rise', (e) => (riseTo = (e as CustomEvent<boolean>).detail ? 1 : 0));
  // you come up for air, and so does the name
  document.addEventListener('water:surface', () => {
    if (still || held) return;
    sink = 0.84;
    rising = 1.5;
    drop(0, -0.02, 1.5);
    setTimeout(() => drop((W / H) * 0.22, 0.12, 0.7), 260);
    setTimeout(() => drop((W / H) * -0.24, -0.14, 0.7), 430);
  });
  document.addEventListener('visibilitychange', run);
  onMotionChange(() => {
    still = prefersReducedMotion();
    run();
  });
  onHoldChange(() => {
    held = holding();
    was = travel;
    run();
    if (time > 2.5) roll();
  });
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('has-water'));
  if (scrollY > innerHeight * 0.3) (open = 1), (sink = 0.08), (struck = true);
  size();
  new ResizeObserver(size).observe(canvas);
  new ResizeObserver(() => (measureDepth(), rooms.measure(), scrolled())).observe(document.body);
  run();
  document.documentElement.classList.add('has-water');
  setTimeout(roll, 2500);
}
