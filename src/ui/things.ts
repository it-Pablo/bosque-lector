/** Small original forest things (apple, acorn, flower, ladybug), vector, centred at (cx, cy), fitting radius r. */
import type { Kind, Tone } from '../data/conteo';

const INK = 'rgba(43,33,64,.75)';

const TONES: Record<Kind, Partial<Record<Tone, string>>> = {
  manzana: { rojo: '#ef3b3b', verde: '#7cc43a', base: '#ef3b3b' },
  bellota: { base: '#c98a3e' },
  flor: { amarilla: '#ffd23f', rosa: '#ff7aa8', base: '#ff9f1c' },
  vaquita: { base: '#e8322f' },
};

export function drawThing(ctx: CanvasRenderingContext2D, kind: Kind, tone: Tone, cx: number, cy: number, r: number): void {
  const col = TONES[kind][tone] ?? TONES[kind].base ?? '#ef3b3b';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.strokeStyle = INK;
  switch (kind) {
    case 'manzana': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.bezierCurveTo(r * 0.5, -r * 1.05, r * 1.15, -r * 0.55, r * 0.9, r * 0.2);
      ctx.bezierCurveTo(r * 0.7, r * 0.95, r * 0.2, r * 1.0, 0, r * 0.82);
      ctx.bezierCurveTo(-r * 0.2, r * 1.0, -r * 0.7, r * 0.95, -r * 0.9, r * 0.2);
      ctx.bezierCurveTo(-r * 1.15, -r * 0.55, -r * 0.5, -r * 1.05, 0, -r * 0.62);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * 0.4, -r * 0.2, r * 0.16, r * 0.28, 0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fill();
      ctx.strokeStyle = '#7b4f2c';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(r * 0.08, -r * 1.0);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.34, -r * 0.92, r * 0.28, r * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2fb84f';
      ctx.fill();
      break;
    }
    case 'bellota': {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.62, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.2);
      ctx.quadraticCurveTo(0, -r * 1.05, r * 0.8, -r * 0.2);
      ctx.quadraticCurveTo(0, -r * 0.02, -r * 0.8, -r * 0.2);
      ctx.fillStyle = '#7b4f2c';
      ctx.fill();
      ctx.stroke();
      // cap texture
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      for (const [x, y] of [
        [-0.4, -0.35],
        [0, -0.5],
        [0.4, -0.35],
      ]) {
        ctx.beginPath();
        ctx.arc(x * r, y * r, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3a20';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(r * 0.1, -r * 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, r * 0.2, r * 0.1, r * 0.26, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.fill();
      break;
    }
    case 'flor': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.42, r * 0.3, a, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = tone === 'amarilla' ? '#ff8c1a' : '#ffd23f';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'vaquita': {
      // head
      ctx.beginPath();
      ctx.arc(0, -r * 0.62, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#2b2140';
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * r * 0.13, -r * 0.7, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      // antennae
      ctx.strokeStyle = '#2b2140';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.12, -r * 0.88);
        ctx.quadraticCurveTo(s * r * 0.25, -r * 1.1, s * r * 0.4, -r * 1.05);
        ctx.stroke();
      }
      // shell
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.78, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(0, r * 0.78);
      ctx.strokeStyle = '#2b2140';
      ctx.stroke();
      ctx.fillStyle = '#2b2140';
      for (const [x, y, s] of [
        [-0.4, -0.2, 0.14],
        [0.4, -0.2, 0.14],
        [-0.42, 0.34, 0.12],
        [0.42, 0.34, 0.12],
        [-0.16, 0.06, 0.1],
        [0.16, 0.06, 0.1],
      ]) {
        ctx.beginPath();
        ctx.arc(x * r, y * r, s * r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}
