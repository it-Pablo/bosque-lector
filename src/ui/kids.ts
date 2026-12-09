/** Original vector characters for the story scenes: little animals with a mood-driven face and a few poses. */
import type { Actor, Mood, Species } from '../data/historias';
import { FLOOR } from '../data/historias';

interface Look {
  fur: string;
  shirt: string;
}

const LOOK: Record<Species, Look> = {
  oso: { fur: '#a86d3f', shirt: '#2f7be8' },
  gata: { fur: '#f0a04b', shirt: '#9b4fd6' },
  zorro: { fur: '#ff8a3d', shirt: '#36b37e' },
  rana: { fur: '#6cc04a', shirt: '#ffd23f' },
  pinguino: { fur: '#2b3a55', shirt: '#2b3a55' },
};

const INK = '#2b1d1d';

export function drawKid(ctx: CanvasRenderingContext2D, a: Actor): void {
  const S = a.size ?? 120;
  const feet = a.y ?? FLOOR;
  const pose = a.pose ?? 'parado';
  const look = LOOK[a.who];
  const seated = pose === 'hamaca' || pose === 'caido';
  ctx.save();
  ctx.translate(a.x, feet);
  if (a.flip) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = 0.21 * S;
  const bw = 0.4 * S;
  // seated poses: the body sits on y = 0 (seat or ground) and the legs go forward
  const dy = seated ? 0.2 * S : 0;
  const bodyTop = -0.62 * S + dy;
  const bodyBot = -0.2 * S + dy;
  // legs
  ctx.strokeStyle = a.who === 'pinguino' ? '#ff9f1c' : look.fur;
  ctx.lineWidth = 0.11 * S;
  ctx.beginPath();
  if (seated) {
    for (const lx of [-0.08 * S, 0.08 * S]) {
      ctx.moveTo(lx, -0.06 * S);
      ctx.lineTo(lx + 0.3 * S, -0.02 * S + (lx > 0 ? 0.02 * S : 0));
    }
  } else {
    for (const lx of [-0.1 * S, 0.1 * S]) {
      ctx.moveTo(lx, bodyBot);
      ctx.lineTo(lx, -0.03 * S);
    }
  }
  ctx.stroke();
  // shoes
  ctx.fillStyle = a.who === 'pinguino' ? '#ff9f1c' : '#5a3a1f';
  for (const lx of seated ? [0.22 * S + 0.08 * S, 0.22 * S - 0.08 * S] : [-0.1 * S, 0.1 * S]) {
    ctx.beginPath();
    ctx.ellipse(lx + (seated ? 0 : 0.03 * S), seated ? -0.02 * S : -0.03 * S, 0.08 * S, 0.045 * S, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // arms (behind the body for the far side is not worth it at this size)
  const sy = bodyTop + 0.07 * S;
  const arm = (sx: number, ex: number, ey: number): void => {
    ctx.strokeStyle = a.who === 'pinguino' ? look.fur : look.shirt;
    ctx.lineWidth = 0.085 * S;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 0.05 * S, 0, Math.PI * 2);
    ctx.fillStyle = look.fur;
    ctx.fill();
  };
  for (const side of [-1, 1]) {
    const sx = (side * bw) / 2;
    switch (pose) {
      case 'brazos':
        arm(sx, side * (bw / 2 + 0.15 * S), bodyTop - 0.2 * S);
        break;
      case 'hamaca':
        // hands on the ropes, at shoulder height (not over the face)
        arm(sx, side * (bw / 2 + 0.05 * S), bodyTop + 0.02 * S);
        break;
      case 'empuja':
        arm(sx, bw / 2 + 0.28 * S, sy + (side < 0 ? 0.02 * S : -0.04 * S));
        break;
      case 'caido':
        arm(sx, side * (bw / 2 + 0.14 * S), bodyBot + 0.04 * S);
        break;
      default:
        arm(sx, side * (bw / 2 + 0.07 * S), bodyTop + 0.3 * S);
    }
  }
  // body
  roundRectPath(ctx, -bw / 2, bodyTop, bw, bodyBot - bodyTop, 0.12 * S);
  ctx.fillStyle = look.shirt;
  ctx.fill();
  if (a.who === 'pinguino') {
    ctx.beginPath();
    ctx.ellipse(0, (bodyTop + bodyBot) / 2 + 0.02 * S, bw * 0.34, (bodyBot - bodyTop) * 0.44, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    // scarf
    ctx.fillStyle = '#ef3b3b';
    ctx.fillRect(-bw / 2, bodyTop, bw, 0.06 * S);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(-bw / 2 + 0.04 * S, bodyTop + 0.14 * S, bw - 0.08 * S, 0.04 * S);
  }
  // head
  const hy = bodyTop - r * 0.82;
  ctx.save();
  ctx.translate(0, hy);
  drawHead(ctx, a.who, a.mood, r, look);
  ctx.restore();
  ctx.restore();
}

function drawHead(ctx: CanvasRenderingContext2D, who: Species, mood: Mood, r: number, look: Look): void {
  const fur = look.fur;
  // ears
  if (who === 'oso') {
    for (const s of [-1, 1]) {
      circle(ctx, s * 0.75 * r, -0.75 * r, 0.36 * r, fur);
      circle(ctx, s * 0.75 * r, -0.75 * r, 0.18 * r, '#e0a77a');
    }
  } else if (who === 'gata' || who === 'zorro') {
    const tall = who === 'zorro' ? 1.45 : 1.15;
    for (const s of [-1, 1]) {
      tri(ctx, s * 0.88 * r, -0.3 * r, s * 0.8 * r, -tall * r, s * 0.18 * r, -0.85 * r, fur);
      tri(ctx, s * 0.72 * r, -0.45 * r, s * 0.72 * r, -(tall - 0.3) * r, s * 0.38 * r, -0.8 * r, who === 'zorro' ? '#3b2a20' : '#ffb7c5');
    }
  } else if (who === 'rana') {
    for (const s of [-1, 1]) circle(ctx, s * 0.5 * r, -0.78 * r, 0.4 * r, fur);
  }
  // head
  circle(ctx, 0, 0, r, fur);
  if (who === 'zorro') {
    ctx.beginPath();
    ctx.ellipse(0, 0.38 * r, 0.78 * r, 0.5 * r, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3e6';
    ctx.fill();
  } else if (who === 'pinguino') {
    ctx.beginPath();
    ctx.ellipse(0, 0.12 * r, 0.76 * r, 0.72 * r, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (who === 'oso') {
    ctx.beginPath();
    ctx.ellipse(0, 0.38 * r, 0.45 * r, 0.32 * r, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e9b98d';
    ctx.fill();
  } else if (who === 'gata') {
    ctx.beginPath();
    ctx.ellipse(0, 0.38 * r, 0.42 * r, 0.26 * r, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3e6';
    ctx.fill();
  }
  // eyes
  const eyes: [number, number, number][] =
    who === 'rana'
      ? [
          [-0.5 * r, -0.8 * r, 0.2 * r],
          [0.5 * r, -0.8 * r, 0.2 * r],
        ]
      : [
          [-0.36 * r, -0.08 * r, 0.12 * r],
          [0.36 * r, -0.08 * r, 0.12 * r],
        ];
  for (const [ex, ey, er] of eyes) {
    if (who === 'rana') circle(ctx, ex, ey, er * 1.35, '#ffffff');
    circle(ctx, ex, ey, er, INK);
    circle(ctx, ex + er * 0.3, ey - er * 0.35, er * 0.35, '#ffffff');
  }
  // nose / beak
  if (who === 'pinguino') tri(ctx, -0.16 * r, 0.16 * r, 0.16 * r, 0.16 * r, 0, 0.42 * r, '#ff9f1c');
  else if (who === 'gata') tri(ctx, -0.09 * r, 0.24 * r, 0.09 * r, 0.24 * r, 0, 0.34 * r, '#e8607a');
  else if (who !== 'rana') {
    ctx.beginPath();
    ctx.ellipse(0, 0.26 * r, 0.13 * r, 0.09 * r, 0, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  if (who === 'gata') {
    ctx.strokeStyle = 'rgba(43,29,29,.55)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 0.3 * r, 0.36 * r);
      ctx.lineTo(s * 0.85 * r, 0.28 * r);
      ctx.moveTo(s * 0.3 * r, 0.44 * r);
      ctx.lineTo(s * 0.85 * r, 0.5 * r);
    }
    ctx.stroke();
  }
  // mouth + brows by mood
  const my = who === 'pinguino' ? 0.62 * r : who === 'rana' ? 0.25 * r : 0.55 * r;
  const mw = who === 'rana' ? 0.42 * r : 0.26 * r;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  const browY = who === 'rana' ? -1.15 * r : -0.36 * r;
  const browX = who === 'rana' ? 0.5 * r : 0.36 * r;
  switch (mood) {
    case 'feliz':
      ctx.beginPath();
      ctx.arc(0, my - mw * 0.6, mw, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      for (const s of [-1, 1]) circle(ctx, s * 0.62 * r, 0.28 * r, 0.13 * r, 'rgba(255,120,140,.45)');
      break;
    case 'triste':
      ctx.beginPath();
      ctx.arc(0, my + mw * 0.75, mw * 0.85, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * (browX - 0.18 * r), browY - 0.08 * r);
        ctx.lineTo(s * (browX + 0.16 * r), browY + 0.06 * r);
      }
      ctx.stroke();
      // tear
      ctx.beginPath();
      ctx.moveTo(browX + 0.05 * r, 0.05 * r);
      ctx.quadraticCurveTo(browX + 0.18 * r, 0.3 * r, browX + 0.05 * r, 0.34 * r);
      ctx.quadraticCurveTo(browX - 0.08 * r, 0.3 * r, browX + 0.05 * r, 0.05 * r);
      ctx.fillStyle = '#5ab8f5';
      ctx.fill();
      break;
    case 'enojado':
      ctx.beginPath();
      ctx.arc(0, my + mw * 0.7, mw * 0.7, 1.25 * Math.PI, 1.75 * Math.PI);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * (browX - 0.18 * r), browY + 0.1 * r);
        ctx.lineTo(s * (browX + 0.18 * r), browY - 0.1 * r);
      }
      ctx.stroke();
      break;
    case 'sorprendido':
      ctx.beginPath();
      ctx.ellipse(0, my, mw * 0.35, mw * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      break;
    default:
      ctx.beginPath();
      ctx.moveTo(-mw * 0.55, my);
      ctx.lineTo(mw * 0.55, my);
      ctx.stroke();
  }
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function tri(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, fill: string): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
