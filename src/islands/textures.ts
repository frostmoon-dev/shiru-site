import { CanvasTexture, SRGBColorSpace, RepeatWrapping } from 'three';

// The cover emblem: a keyhole (circle + flared slot), with a thin gold ring around it.
function keyholePath(cx: number, cy: number, r: number) {
  const p = new Path2D();
  p.arc(cx, cy, r, 0, Math.PI * 2);
  p.moveTo(cx - r * 0.42, cy + r * 0.6);
  p.lineTo(cx - r * 0.95, cy + r * 3.1);
  p.lineTo(cx + r * 0.95, cy + r * 3.1);
  p.lineTo(cx + r * 0.42, cy + r * 0.6);
  p.closePath();
  return p;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function speckle(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, color: string, max: number) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = Math.random() * max;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  ctx.globalAlpha = 1;
}

function drawEmblem(ctx: CanvasRenderingContext2D, fill: string, stroke: string) {
  // ring
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 340, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(256, 340, 122, 0, Math.PI * 2);
  ctx.stroke();
  // keyhole
  ctx.fillStyle = fill;
  ctx.fill(keyholePath(256, 308, 30)); // optically centred in the ring
  // a hairline rule above and below, like a title page
  ctx.fillStyle = stroke;
  ctx.fillRect(176, 140, 160, 1.5);
  ctx.fillRect(176, 540, 160, 1.5);
  ctx.beginPath();
  ctx.arc(256, 140.75, 3, 0, Math.PI * 2);
  ctx.moveTo(259, 540.75);
  ctx.arc(256, 540.75, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function leatherTexture() {
  const [c, ctx] = canvas(512, 704);
  // matte Japanese ai-zome indigo-teal bookcloth with fine woven linen texture
  ctx.fillStyle = '#163746';
  ctx.fillRect(0, 0, 512, 704);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '30,78,98' : '12,32,44'},${(Math.random() * 0.14).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, Math.random() * 704, 35 + Math.random() * 90, 22 + Math.random() * 65, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const edge = ctx.createRadialGradient(256, 352, 220, 256, 352, 470);
  edge.addColorStop(0, 'rgba(242,241,235,0.03)');
  edge.addColorStop(1, 'rgba(10,24,34,0.36)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 512, 704);
  speckle(ctx, 512, 704, 7200, '#0d2330', 0.28);
  speckle(ctx, 512, 704, 2400, '#cfd8d9', 0.06);
  // quiet archival silver-linen foil double frame & keyhole emblem
  ctx.strokeStyle = 'rgba(232,236,233,0.78)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(34, 34, 444, 636);
  ctx.strokeStyle = 'rgba(232,236,233,0.36)';
  ctx.lineWidth = 1;
  ctx.strokeRect(44, 44, 424, 616);
  drawEmblem(ctx, 'rgba(242,241,235,0.88)', 'rgba(232,236,233,0.68)');
  speckle(ctx, 512, 704, 1200, '#163746', 0.42);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function embossTexture() {
  const [c, ctx] = canvas(512, 704);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 704);
  ctx.filter = 'blur(2px)';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, 444, 636);
  drawEmblem(ctx, '#fff', '#fff');
  ctx.filter = 'none';
  speckle(ctx, 512, 704, 6000, '#777', 0.4);
  return new CanvasTexture(c);
}

export function paperTexture() {
  const [c, ctx] = canvas(512, 704);
  const g = ctx.createRadialGradient(256, 352, 80, 256, 352, 460);
  g.addColorStop(0, '#faf9f5');
  g.addColorStop(1, '#eae8e0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 704);
  speckle(ctx, 512, 704, 2800, '#58707d', 0.06);
  ctx.strokeStyle = 'rgba(18,35,48,0.09)';
  for (let y = 120; y < 640; y += 28) {
    ctx.beginPath();
    ctx.moveTo(60, y);
    ctx.lineTo(452, y);
    ctx.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  return t;
}
