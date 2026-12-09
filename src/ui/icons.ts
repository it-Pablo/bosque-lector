/** Activity icons, badges (album stickers) and small UI pictograms, all vector, in logical coords. */
import { roundRect, shape, star, text } from './draw';
import { ACTIVITIES, zoneOf, type ActivityId } from '../data/activities';

/** Draws the pictogram of an activity centred at (cx, cy), fitting a size x size box. */
export function activityIcon(ctx: CanvasRenderingContext2D, id: ActivityId, cx: number, cy: number, size: number, alpha = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (id) {
    case 'z1_memotest': {
      // two cards: one face down (waves), one face up (circle)
      ctx.save();
      ctx.rotate(-0.18);
      roundRect(ctx, -44, -34, 46, 62, 8);
      ctx.fillStyle = '#2f9be0';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.beginPath();
      for (const y of [-16, 0, 14]) {
        ctx.moveTo(-36, y);
        ctx.quadraticCurveTo(-28, y - 6, -21, y);
        ctx.quadraticCurveTo(-14, y + 6, -6, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.16);
      roundRect(ctx, -2, -36, 46, 62, 8);
      ctx.fillStyle = '#fff6e0';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#8a5a33';
      ctx.stroke();
      shape(ctx, 'circulo', 'rojo', 21, -5, 28);
      ctx.restore();
      break;
    }
    case 'z1_momentos': {
      // half sun / half moon
      ctx.beginPath();
      ctx.arc(0, 0, 30, Math.PI / 2, -Math.PI / 2);
      ctx.fillStyle = '#ffc928';
      ctx.fill();
      ctx.strokeStyle = '#ffc928';
      ctx.lineWidth = 6;
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i + 0.5) * (Math.PI / 5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
        ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, Math.PI / 2);
      ctx.fillStyle = '#25336b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, -2, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#f4f1c9';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16, -6, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#25336b';
      ctx.fill();
      star(ctx, 34, 22, 7, 3, '#f4f1c9');
      break;
    }
    case 'z2_alacena': {
      ctx.fillStyle = '#b77a45';
      ctx.fillRect(-44, 26, 88, 8);
      [
        [-30, 18, '#ef3b3b'],
        [-6, 30, '#ffd23f'],
        [20, 44, '#2fb84f'],
      ].forEach(([x, h, c]) => {
        roundRect(ctx, (x as number) - 10, 26 - (h as number), 20, h as number, 5);
        ctx.fillStyle = c as string;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,.4)';
        ctx.stroke();
      });
      break;
    }
    case 'z2_historia': {
      ctx.fillStyle = '#2f7be8';
      roundRect(ctx, -42, -28, 40, 56, 5);
      ctx.fill();
      ctx.fillStyle = '#ef3b3b';
      roundRect(ctx, 2, -28, 40, 56, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (const y of [-14, -2, 10]) {
        ctx.fillRect(-34, y, 24, 4);
        ctx.fillRect(10, y, 24, 4);
      }
      break;
    }
    case 'z3_conteo': {
      text(ctx, '1 2 3', 0, -14, 30, '#fff', 'center', '#1d7f76');
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-26 + i * 26, 22, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd23f';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#b8860b';
        ctx.stroke();
      }
      break;
    }
    case 'z3_estaciones': {
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(-5, 4, 10, 36);
      ctx.beginPath();
      ctx.arc(0, -8, 30, Math.PI / 2, (3 * Math.PI) / 2);
      ctx.fillStyle = '#4fb365';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -8, 30, -Math.PI / 2, Math.PI / 2);
      ctx.fillStyle = '#f0902f';
      ctx.fill();
      break;
    }
    case 'z4_cuadricula': {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          roundRect(ctx, -40 + i * 24, -40 + j * 24, 20, 20, 4);
          ctx.fillStyle = i === 1 && j === 1 ? '#ffd23f' : 'rgba(255,255,255,.35)';
          ctx.fill();
        }
      ctx.beginPath();
      ctx.arc(14, 14, 16, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#3b2e2a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(26, 26);
      ctx.lineTo(42, 42);
      ctx.stroke();
      break;
    }
    case 'z4_pintura': {
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 32, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f2c38b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(18, 14, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ['#ef3b3b', '#2fb84f', '#2f7be8', '#ffd23f'].forEach((c, i) => {
        ctx.beginPath();
        ctx.arc(-24 + i * 14, -10 + (i % 2) * 14, 7, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });
      break;
    }
  }
  ctx.restore();
}

/** Four-point "creative" sparkle used on the secondary-game buttons. */
export function sparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.32;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/**
 * Album badge for (activity, level): a rosette in the zone colour with the activity icon and 1–3 stars.
 * Not earned: grey silhouette.
 */
export function badge(ctx: CanvasRenderingContext2D, id: ActivityId, level: number, cx: number, cy: number, r: number, earned: boolean): void {
  const z = zoneOf(id);
  ctx.save();
  ctx.translate(cx, cy);
  if (earned) {
    // ribbons
    ctx.fillStyle = z.color;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.15, r * 0.6);
      ctx.lineTo(s * r * 0.62, r * 1.3);
      ctx.lineTo(s * r * 0.36, r * 1.18);
      ctx.lineTo(s * r * 0.22, r * 1.42);
      ctx.lineTo(s * r * -0.15, r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    // scalloped rosette
    ctx.beginPath();
    const n = 14;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i * Math.PI) / n;
      const rad = i % 2 === 0 ? r : r * 0.9;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.06);
    ctx.strokeStyle = '#c99410';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.fillStyle = z.color;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.06);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    activityIcon(ctx, id, 0, -r * 0.1, r * 1.0);
    for (let i = 0; i < level; i++) star(ctx, (i - (level - 1) / 2) * r * 0.36, r * 0.5, r * 0.17, r * 0.075, '#fff59d');
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fill();
    ctx.setLineDash([r * 0.18, r * 0.14]);
    ctx.lineWidth = Math.max(2, r * 0.06);
    ctx.strokeStyle = 'rgba(90,70,60,.45)';
    ctx.stroke();
    ctx.setLineDash([]);
    activityIcon(ctx, id, 0, -r * 0.1, r * 1.0, 0.22);
    for (let i = 0; i < level; i++) star(ctx, (i - (level - 1) / 2) * r * 0.36, r * 0.5, r * 0.17, r * 0.075, 'rgba(90,70,60,.3)');
  }
  ctx.restore();
}

/** Small closed book (album button on the map). */
export function albumIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  roundRect(ctx, -34, -40, 68, 80, 8);
  ctx.fillStyle = '#c4452f';
  ctx.fill();
  ctx.fillStyle = '#8a2e1f';
  ctx.fillRect(-34, -40, 12, 80);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 20 : 9;
    ctx.lineTo(6 + Math.cos(a) * rad, -2 + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.restore();
}

export const activityName = (id: ActivityId): string => ACTIVITIES[id].name;
