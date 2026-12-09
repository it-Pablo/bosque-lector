/** Zona 3 · Contar en el claro (GAME_DESIGN.md §5.1): rounds, layout and voice keys. */

export type Kind = 'manzana' | 'bellota' | 'flor' | 'vaquita';
export type Tone = 'rojo' | 'verde' | 'amarilla' | 'rosa' | 'base';

export type Round =
  /** count the things and tap the number */
  | { mode: 'contar'; kind: Kind; n: number; options: number[]; intro: string[] }
  /** put exactly n things in the basket, then press the green button */
  | { mode: 'juntar'; kind: Kind; n: number; pile: number; intro: string[] }
  /** two baskets: tap the one with more */
  | { mode: 'comparar'; kind: Kind; counts: [number, number]; intro: string[] }
  /** a + b with two tones, tap the total */
  | { mode: 'sumar'; kind: Kind; a: number; b: number; tones: [Tone, Tone]; options: number[]; intro: string[] };

export const ROUNDS_PER_LEVEL = 4;

// ------------------------------------------------------------------ layout (logical 640×480)
/** play mat (count & sum rounds) */
export const MAT = { x: 256, y: 12, w: 368, h: 282 };
/** number buttons under the mat */
export const NUM = { cy: 346, r: 36, xs: [340, 440, 540] };
/** juntar: the pile (5×3 cells) and the basket with its 5×2 places */
export const PILE = { x: 256, y: 10, w: 368, h: 216, cols: 5, rows: 3 };
export const BASKET = { x: 292, y: 240, w: 232, h: 100 };
export const READY = { cx: 580, cy: 292, r: 36 };
/** comparar: two baskets, one above the other (5×2 places each) */
export const CMP = [
  { x: 256, y: 12, w: 368, h: 136 },
  { x: 256, y: 158, w: 368, h: 136 },
];
/** sumar: two groups with a big plus between them (2×3 places each) */
export const SUM = [
  { x: 256, y: 12, w: 160, h: 282 },
  { x: 464, y: 12, w: 160, h: 282 },
];

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Grid cells of a rectangle (row-major). */
export function cells(r: Cell, cols: number, rows: number, pad = 0): Cell[] {
  const w = (r.w - pad * 2) / cols;
  const h = (r.h - pad * 2) / rows;
  const out: Cell[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push({ x: r.x + pad + i * w, y: r.y + pad + j * h, w, h });
  return out;
}

/** Centre of the k-th place inside the basket (5 per row, 2 rows). */
export function basketSlot(k: number): { x: number; y: number } {
  const col = k % 5;
  const row = Math.floor(k / 5);
  return { x: BASKET.x + 30 + col * 43, y: BASKET.y + 30 + row * 40 };
}

// ------------------------------------------------------------------ helpers
const rnd = (a: number, b: number): number => a + Math.floor(Math.random() * (b - a + 1));
export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const pickKind = (from: Kind[], not?: Kind): Kind => shuffle(from.filter((k) => k !== not))[0];

/** 3 different options containing the answer, ascending, inside 1..max. */
function options(n: number, max: number): number[] {
  const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x >= 1 && x <= max));
  return [n, near[0], near[1]].sort((a, b) => a - b);
}

const ALL: Kind[] = ['manzana', 'bellota', 'flor', 'vaquita'];
const GATHER: Kind[] = ['manzana', 'bellota'];

function contar(lo: number, hi: number, not?: Kind): Round {
  const kind = pickKind(ALL, not);
  const n = rnd(lo, hi);
  return { mode: 'contar', kind, n, options: options(n, hi), intro: [`con_q_${kind}`] };
}

function juntar(lo: number, hi: number): Round {
  const kind = pickKind(GATHER);
  const n = rnd(lo, hi);
  return { mode: 'juntar', kind, n, pile: Math.min(15, n + 3), intro: [`con_j_${kind}_${n}`, 'con_j_listo'] };
}

function comparar(): Round {
  const kind = pickKind(ALL);
  const a = rnd(3, 9);
  let b = rnd(3, 9);
  while (Math.abs(a - b) < 2) b = rnd(3, 9);
  return { mode: 'comparar', kind, counts: [a, b], intro: [`con_cmp_${kind}`] };
}

/** Fixed sums (the voice line names the numbers and tones). */
const SUMS: { kind: Kind; a: number; b: number; tones: [Tone, Tone] }[] = [
  { kind: 'manzana', a: 3, b: 2, tones: ['rojo', 'verde'] },
  { kind: 'manzana', a: 2, b: 4, tones: ['rojo', 'verde'] },
  { kind: 'manzana', a: 4, b: 3, tones: ['rojo', 'verde'] },
  { kind: 'flor', a: 2, b: 3, tones: ['amarilla', 'rosa'] },
  { kind: 'flor', a: 4, b: 4, tones: ['amarilla', 'rosa'] },
  { kind: 'flor', a: 1, b: 5, tones: ['amarilla', 'rosa'] },
  { kind: 'vaquita', a: 3, b: 2, tones: ['base', 'base'] },
  { kind: 'vaquita', a: 1, b: 3, tones: ['base', 'base'] },
  { kind: 'vaquita', a: 5, b: 3, tones: ['base', 'base'] },
];
export const sumVoice = (kind: Kind, a: number, b: number): string => `con_s_${kind}_${a}_${b}`;

/** 4 different sums: one of each kind, plus one more from the rest of the pool. */
function sumas(): Round[] {
  const picked = (['manzana', 'flor', 'vaquita'] as Kind[]).map((k) => shuffle(SUMS.filter((x) => x.kind === k))[0]);
  picked.push(shuffle(SUMS.filter((x) => !picked.includes(x)))[0]);
  return picked.map((s) => ({ mode: 'sumar', ...s, options: options(s.a + s.b, 10), intro: [sumVoice(s.kind, s.a, s.b)] }));
}

export function makeRounds(level: number): Round[] {
  if (level === 1) {
    const first = contar(2, 5);
    const gather = juntar(2, 5);
    let gather2 = juntar(2, 5);
    for (let i = 0; i < 20 && gather2.intro[0] === gather.intro[0]; i++) gather2 = juntar(2, 5);
    return [first, gather, contar(1, 5, first.kind), gather2];
  }
  if (level === 2) {
    const first = contar(6, 10);
    return [first, comparar(), juntar(6, 10), contar(6, 10, first.kind)];
  }
  return shuffle(sumas());
}
