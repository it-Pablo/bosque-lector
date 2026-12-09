/** Shared vector drawing helpers (all coordinates in the logical 640x480 space). */

export const FONT = '"Trebuchet MS", "Segoe UI", "Arial Rounded MT Bold", system-ui, sans-serif';

export const PALETTE = {
  green: '#36b37e',
  greenDark: '#1f8a5c',
  orange: '#ff9f1c',
  purple: '#7b4fbf',
  cream: '#fff6e0',
  ink: '#2b2140',
  wood: '#b77a45',
  woodDark: '#7b4f2c',
};

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Spanish-aware upper case (ñ → Ñ, á → Á). */
export function upper(s: string): string {
  return s.toLocaleUpperCase('es');
}

/** Draws one line of text in capitals; shrinks the font to fit `maxW` if needed. */
export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  align: CanvasTextAlign = 'center',
  outline = PALETTE.ink,
  maxW = 620,
): void {
  // Children 5-6 learn to read in IMPRENTA MAYÚSCULA: every on-screen string is drawn in capitals.
  s = upper(s);
  ctx.font = `bold ${size}px ${FONT}`;
  const w = ctx.measureText(s).width;
  if (w > maxW) {
    size = Math.floor((size * maxW) / w);
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size / 6);
    ctx.strokeStyle = outline;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export type IconName = 'play' | 'back' | 'speaker' | 'plus' | 'map' | 'check' | 'people' | 'star';

export function icon(ctx: CanvasRenderingContext2D, name: IconName, cx: number, cy: number, s: number, color = '#fff'): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s / 100, s / 100);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (name) {
    case 'play':
      ctx.beginPath();
      ctx.moveTo(-22, -32);
      ctx.lineTo(36, 0);
      ctx.lineTo(-22, 32);
      ctx.closePath();
      ctx.fill();
      break;
    case 'back':
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(-24, 0);
      ctx.moveTo(-2, -26);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-2, 26);
      ctx.stroke();
      break;
    case 'speaker':
      ctx.beginPath();
      ctx.moveTo(-36, -12);
      ctx.lineTo(-18, -12);
      ctx.lineTo(4, -32);
      ctx.lineTo(4, 32);
      ctx.lineTo(-18, 12);
      ctx.lineTo(-36, 12);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(8, 0, 18, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 0, 32, -0.9, 0.9);
      ctx.stroke();
      break;
    case 'plus':
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(0, 30);
      ctx.moveTo(-30, 0);
      ctx.lineTo(30, 0);
      ctx.stroke();
      break;
    case 'check':
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(-28, 2);
      ctx.lineTo(-8, 24);
      ctx.lineTo(30, -24);
      ctx.stroke();
      break;
    case 'map':
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-36, -24);
      ctx.lineTo(-12, -32);
      ctx.lineTo(12, -24);
      ctx.lineTo(36, -32);
      ctx.lineTo(36, 26);
      ctx.lineTo(12, 34);
      ctx.lineTo(-12, 26);
      ctx.lineTo(-36, 34);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, -32);
      ctx.lineTo(-12, 26);
      ctx.moveTo(12, -24);
      ctx.lineTo(12, 34);
      ctx.stroke();
      break;
    case 'people':
      ctx.beginPath();
      ctx.arc(-14, -14, 14, 0, Math.PI * 2);
      ctx.arc(18, -10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-14, 22, 24, 18, 0, Math.PI, 0);
      ctx.ellipse(18, 22, 18, 14, 0, Math.PI, 0);
      ctx.fill();
      break;
    case 'star':
      star(ctx, 0, 0, 36, 16, color);
      break;
  }
  ctx.restore();
}

export function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Big round button: colored disc + white icon, with hover/press feedback. */
export function roundButton(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  ic: IconName,
  hover = false,
  press = 0,
): void {
  const s = 1 + (hover ? 0.06 : 0) - press * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath();
  ctx.arc(0, 5, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  icon(ctx, ic, 0, 0, r * 1.15);
  ctx.restore();
}

// ------------------------------------------------------------------ shapes for the P1D game
export const SHAPES = ['circulo', 'cuadrado', 'triangulo', 'rectangulo', 'rombo', 'ovalo'] as const;
export type ShapeId = (typeof SHAPES)[number];
export const COLORS = {
  rojo: '#ef3b3b',
  naranja: '#ff8c1a',
  amarillo: '#ffd23f',
  verde: '#2fb84f',
  azul: '#2f7be8',
  morado: '#9b4fd6',
} as const;
export type ColorId = keyof typeof COLORS;

export function shape(ctx: CanvasRenderingContext2D, id: ShapeId, color: ColorId, cx: number, cy: number, size: number): void {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  switch (id) {
    case 'circulo':
      ctx.arc(0, 0, s, 0, Math.PI * 2);
      break;
    case 'cuadrado':
      ctx.rect(-s * 0.9, -s * 0.9, s * 1.8, s * 1.8);
      break;
    case 'triangulo':
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 1.05, s * 0.85);
      ctx.lineTo(-s * 1.05, s * 0.85);
      ctx.closePath();
      break;
    case 'rectangulo':
      ctx.rect(-s * 1.25, -s * 0.6, s * 2.5, s * 1.2);
      break;
    case 'rombo':
      ctx.moveTo(0, -s * 1.05);
      ctx.lineTo(s * 0.8, 0);
      ctx.lineTo(0, s * 1.05);
      ctx.lineTo(-s * 0.8, 0);
      ctx.closePath();
      break;
    case 'ovalo':
      ctx.ellipse(0, 0, s * 1.2, s * 0.72, 0, 0, Math.PI * 2);
      break;
  }
  ctx.fillStyle = COLORS[color];
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.stroke();
  // soft highlight
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.3, -s * 0.45, s * 0.7, s * 0.35, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ confetti
export interface Confetto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  c: string;
}

export function makeConfetti(n: number, x: number, y: number): Confetto[] {
  const cols = Object.values(COLORS);
  return Array.from({ length: n }, () => ({
    x,
    y,
    vx: (Math.random() - 0.5) * 420,
    vy: -150 - Math.random() * 320,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 12,
    c: cols[Math.floor(Math.random() * cols.length)],
  }));
}

export function updateConfetti(list: Confetto[], dt: number): Confetto[] {
  for (const p of list) {
    p.vy += 600 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += p.vr * dt;
  }
  return list.filter((p) => p.y < 520);
}

export function drawConfetti(ctx: CanvasRenderingContext2D, list: Confetto[]): void {
  for (const p of list) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.fillStyle = p.c;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
}
