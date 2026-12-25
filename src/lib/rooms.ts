/**
 * The rooms the belongings are kept in. The water draws them itself, so they waver with it, and each
 * one takes over from the last in its own way: a fan opens, tiles turn, something burns through.
 *
 * Pictures are fetched one room ahead and let go two rooms behind, so there are never more than a few.
 */

/** Which way each room comes in, in the order of the belongings. The last is the water taking it all back. */
export const ROOMS_GLSL = `
uniform sampler2D uRoomA, uRoomB;
uniform vec2 uHas, uDolly;
uniform float uShift;
uniform int uKind;

vec3 plate(sampler2D t,vec2 p,float a,float d,vec4 m){
  // you keep walking: the picture comes closer for as long as you are in it
  vec2 v=(p-vec2(uPoint.x*-.012,-.015))/(1.12+.13*d)+(m.xy-.5)*.018;
  v/=vec2(16./9.,1.)*max(1.,a*9./16.);
  vec3 c=texture(t,v+.5).rgb;
  // whatever is lit in there isn't lit well
  float l=max(c.r,max(c.g,c.b));
  return c*(1.+.5*smoothstep(.45,.85,l)*(noise(vec2(uTime*5.,floor(v.x*5.)*7.))-.55));}

vec3 rooms(vec3 w,vec2 p,float a,vec4 m){
  if(uHas.x+uHas.y<=0.)return w;
  float k=uShift,s=step(.5,k),dark=0.;vec2 pa=p,pb=p;vec3 glow=vec3(0);vec4 over=vec4(0);
  if(k>0.&&k<1.){float mid=4.*k*(1.-k);
    if(uKind==0){ // out of the dark, from the middle
      s=smoothstep(0.,.3,k*1.95-.4-length(p/vec2(max(a,1.),1.))*.9-(fbm(p*4.+uTime*.05)-.5)*.6);}
    else if(uKind==1){ // a fan opens, edge by brass edge
      vec2 v=vec2(p.x,.66-p.y);float an=atan(v.x,v.y)/.2856+.5,id=floor(an),f=fract(an),r=length(v),t=k*2.3-abs(id)*.17;
      s=1.-smoothstep(t-.012,t+.002,f);
      float brass=fall(0.,.005,abs(f-t)*.2856*r)+.55*fall(0.,.0035,min(f,1.-f)*.2856*r)*s;
      brass+=.55*fall(0.,.003,abs(fract(r*5.)-.5)/5.)*s;
      glow=vec3(.62,.42,.17)*brass*mid;}
    else if(uKind==2){ // tile by tile
      vec2 q=p/.092,id=floor(q),f=abs(fract(q)-.5);
      float t=k*1.75-length(id*.092)*.5-hash(id+3.)*.5;
      s=step(.06,t);float turn=fall(0.,.09,abs(t-.06));
      pb+=(f.x-.25)*turn*.05;
      glow=vec3(.42,.47,.43)*(turn*.35+smoothstep(.46,.49,max(f.x,f.y))*fall(0.,.35,abs(t-.06))*.5);}
    else if(uKind==3){ // it burns through
      float d=k*1.5-.2-((fbm(p*2.6+4.)-.47)*1.6+.5)-.2*(fbm(p*13.)-.47);
      s=smoothstep(0.,.006,d);dark=smoothstep(-.17,-.012,d);
      // scorched brown first; then a thin edge that only glows in places
      float live=smoothstep(.35,.8,noise(p*9.+uTime*.7));
      glow=vec3(.1,.045,.015)*fall(0.,.1,-d)*(1.-s)*mid+(vec3(.95,.42,.13)*fall(0.,.007,abs(d))+vec3(.2,.035,.005)*fall(0.,.035,abs(d)))*(.12+live);}
    else if(uKind==4){ // canvas comes down from the pole, a stripe at a time
      vec2 v=p+vec2(0,.52);float an=atan(v.x,v.y)*5.+.5,f=fract(an),odd=mod(floor(an),2.),r=length(v),t=(k*1.45-odd*.45)*1.75;
      t+=.03*cos((f-.5)*6.28);s=1.-smoothstep(t-.004,t,r);
      dark=(1.-s)*.75*fall(0.,.16,r-t);glow=vec3(-.12)*s*fall(0.,.12,t-r);}
    else if(uKind==6){ // the paper lets go of the wall
      float n=(p.x+.007*noise(vec2(p.y*34.,1.))+.05*p.y)/.23+.3,id=floor(n),x=fract(n);
      float e=-.56+(k*1.6-hash(vec2(id,5.))*.5)*1.2+(.05*hash(vec2(id,8.))-.025)*(x-.5)*2.+.012*sin(x*3.14);
      s=1.-smoothstep(e-.002,e,p.y);
      // it rolls up on itself as it comes down, and the roll gets thicker
      float R=.03+.035*clamp(e+.5,0.,1.),curl=(p.y-e+R*.35)/R;
      if(curl>0.&&curl<1.){float turn=sqrt(max(0.,1.-pow(curl*2.-1.,2.)));
        over=vec4(vec3(.4,.36,.27)*(.1+.62*turn*(1.15-curl))*(.86+.14*noise(vec2(p.x*46.,curl*5.)))*(.8+.2*smoothstep(0.,.06,min(x,1.-x))),smoothstep(0.,.05,min(curl,1.-curl)));}
      dark=(1.-s)*.8*fall(0.,.12,p.y-e-R*.6);}
    else if(uKind==7){ // a tape that has been played too often
      // five changes a second at most: any faster is a strobe
      float tick=floor(uTime*5.),band=floor(p.y*22.+tick*.3),line=floor(p.y*uRes.y/3.);
      float slip=(hash(vec2(band,tick))-.5)*step(.55,hash(vec2(band,tick+9.)))*mid;
      pa.x+=slip*.22;pb.x-=slip*.16+.012*mid*(hash(vec2(line,tick))-.5);
      s=step(hash(vec2(floor(p.y*34.),3.))*.6+.4*(.5-p.y),k);
      float drop=step(.985,hash(vec2(line,tick)))*step(.4,noise(vec2(p.x*9.,line+tick)));
      glow=vec3(.2,.2,.22)*drop*mid+vec3(.09,.0,.07)*abs(slip)*3.+vec3(.05,.05,.06)*fall(0.,.05,abs(fract(p.y+.5-uTime*.13)-.5))*mid;}
    else if(uKind==8){ // and the river comes in
      float e=.64-k*1.36+.016*sin(p.x*8.+uTime*1.4)+.02*fbm(vec2(p.x*5.-uTime*.4,1.)),in_=smoothstep(e-.002,e+.002,p.y);
      s=in_*max(smoothstep(e-.12,e+.5,p.y),smoothstep(.7,1.,k));
      pa.x+=.014*in_*sin(p.y*38.+uTime*2.);dark=in_*.25;
      glow=vec3(.42,.54,.5)*fall(0.,.004,abs(p.y-e))*(.35+.65*noise(vec2(p.x*7.+uTime,0.)));}
    else if(uKind==9)s=k;}
  vec3 A=w,B=w;
  if(uKind==5&&k>0.&&k<1.){ // the thread is there before the room is
    B=mix(w,plate(uRoomB,p,a,uDolly.y,m),uHas.y);
    float th=1.05-k*1.5;s=smoothstep(th-.16,th,sqrt(dot(B,vec3(.3,.6,.1)))*1.35);
    s=max(s,smoothstep(.8,1.,k));
  }else if(s>0.)B=mix(w,plate(uRoomB,pb,a,uDolly.y,m),uHas.y);
  if(s<1.)A=mix(w,plate(uRoomA,pa,a,uDolly.x,m),uHas.x);
  vec3 c=mix(A*(1.-dark),B,s)+glow;
  // all of it is still under water
  c=mix(c,over.rgb,over.a);
  return max(c,0.)*.94+w*.3*max(uHas.x*(1.-s),uHas.y*s);}
`;

const smooth = (a: number, b: number, v: number) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));

export function mountRooms(gl: WebGL2RenderingContext, units: [number, number], changed: () => void) {
  const list = document.querySelector<HTMLElement>('[data-rooms]');
  const things = [...document.querySelectorAll<HTMLElement>('[data-thing]')];
  const urls: string[] = JSON.parse(list?.dataset.rooms ?? '[]');
  const kept = new Map<number, { texture?: WebGLTexture; since: number }>();
  let middles: number[] = [];
  const state = { has: [0, 0] as [number, number], dolly: [0, 0] as [number, number], shift: 0, kind: 0 };
  let here = -9;

  function measure() {
    middles = things.map((t) => {
      const r = t.getBoundingClientRect();
      return r.top + scrollY + r.height / 2;
    });
  }
  async function fetchRoom(n: number) {
    const room: { texture?: WebGLTexture; since: number } = { since: 0 };
    kept.set(n, room);
    try {
      const picture = await createImageBitmap(await (await fetch(urls[n]!)).blob());
      if (kept.get(n) !== room) return picture.close();
      const texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + units[0]);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, picture);
      picture.close();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      room.texture = texture;
      room.since = performance.now();
      changed();
    } catch {
      if (kept.get(n) === room) kept.delete(n); // the water stays where the room would have been
    }
  }
  /** Where you are: 3 is the middle of the fourth room, 3.5 halfway out of it. */
  function scrolled() {
    if (middles.length < 2) return;
    const at = scrollY + innerHeight / 2, gap = middles[1]! - middles[0]!;
    let n = middles.findIndex((m) => at < m) - 1;
    if (n === -2) n = middles.length - 1;
    const from = middles[n] ?? middles[0]! - gap, to = middles[n + 1] ?? from + gap;
    here = n + Math.max(0, Math.min(1, (at - from) / (to - from)));
    if (at < middles[0]! - gap) here = -9;
    if (here < -2) return;
    for (const near of [n, n + 1, n + 2]) if (urls[near] && !kept.has(near)) void fetchRoom(near);
    for (const [far, room] of kept)
      if (Math.abs(far - n) > 3) {
        if (room.texture) gl.deleteTexture(room.texture);
        kept.delete(far);
      }
  }
  /** Before each picture: which two rooms are open, and how far one has given way to the other. */
  function bind(still: boolean, atOnce: boolean) {
    const n = Math.floor(here), f = here - n;
    state.shift = smooth(0.2, 0.8, f);
    if (state.shift < 0.001) state.shift = 0;
    if (state.shift > 0.999) state.shift = 1;
    state.kind = still ? 9 : Math.min(8, n + 1);
    state.dolly = still ? [0, 0] : [f, f - 1];
    for (const i of [0, 1] as const) {
      const room = kept.get(n + i);
      state.has[i] = room?.texture ? (atOnce ? 1 : smooth(0, 700, performance.now() - room.since)) : 0;
      gl.activeTexture(gl.TEXTURE0 + units[i]);
      gl.bindTexture(gl.TEXTURE_2D, room?.texture ?? null);
    }
    return state;
  }
  return { measure, scrolled, bind };
}
