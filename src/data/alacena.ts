/** Ordenar la alacena (GAME_DESIGN.md §4.1): classification and seriation rounds, 4 rounds per level (each criterion twice, new items each time). */
import type { ColorId } from '../ui/draw';
import { shuffle } from './memotest';

export type ItemKind = 'frasco' | 'caja' | 'fruta' | 'caramelos' | 'canasto';

export interface Item {
  kind: ItemKind;
  tone: ColorId;
  /** drawn size in px (the hit area is always ITEM.w × ITEM.h) */
  w: number;
  h: number;
  /** candies in the jar / apples in the basket */
  count?: number;
  /** classification: index of the shelf it belongs to */
  group?: number;
  /** seriation: index of the slot it belongs to (0 = left) */
  rank?: number;
  /** voice spoken when the item is picked up */
  pick?: string;
}

export type Criterion = 'color' | 'tamano' | 'alto' | 'ancho' | 'cantidad' | 'canasto';

/** Shelf label for a classification round: a colour swatch or a small/big silhouette. */
export type GroupLabel = { tone: ColorId } | { size: 'chico' | 'grande' };

export interface Round {
  criterion: Criterion;
  mode: 'clasificar' | 'seriar';
  items: Item[];
  groups: GroupLabel[];
  /** instruction voice */
  intro: string;
  /** 1st-error hint voice */
  casi: string;
}

export const ROUNDS_PER_LEVEL = 4;

/** Layout (logical coords). The cupboard sits right of Lola; the counter (tray) runs below it. */
export const ITEM = { w: 72, h: 88 };
export const CUP = { x: 252, y: 8, w: 376, h: 290 };
/** classification: two compartments (shelves) with a label zone on the left and 4 slots each */
export const SHELVES = [
  { y: 16, h: 136 },
  { y: 158, h: 136 },
];
export const LABEL_X = 288;
export const shelfSlot = (shelf: number, j: number): { x: number; y: number } => ({
  x: 324 + j * 74,
  y: SHELVES[shelf].y + SHELVES[shelf].h - ITEM.h - 4,
});
/** seriation: one shelf whose board is at SERIE_Y, n slots centred on the cupboard */
export const SERIE_Y = 238;
export function serieSlots(n: number): { x: number; y: number; w: number; h: number }[] {
  const gap = n >= 5 ? 2 : 12;
  const total = n * ITEM.w + (n - 1) * gap;
  const x0 = CUP.x + CUP.w / 2 - total / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (ITEM.w + gap), y: SERIE_Y - ITEM.h, w: ITEM.w, h: ITEM.h }));
}
export const TRAY_Y = 306;
export function trayHomes(n: number): { x: number; y: number }[] {
  const gap = n >= 5 ? 3 : 14;
  const total = n * ITEM.w + (n - 1) * gap;
  const x0 = CUP.x + CUP.w / 2 - total / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (ITEM.w + gap), y: TRAY_Y }));
}

const CLASS_TONES: ColorId[] = ['rojo', 'amarillo', 'verde'];
const SERIE_TONES: ColorId[] = ['rojo', 'naranja', 'amarillo', 'verde', 'azul', 'morado'];
const BASE: Record<'frasco' | 'caja' | 'fruta', { w: number; h: number }> = {
  frasco: { w: 46, h: 62 },
  caja: { w: 58, h: 46 },
  fruta: { w: 46, h: 46 },
};

/** Shuffle so that the tray order is never already the solution. */
function shuffleUnsorted(items: Item[]): Item[] {
  let out = shuffle(items);
  for (let i = 0; i < 10 && out.every((it, j) => it.rank === j); i++) out = shuffle(items);
  return out;
}

function roundColor(): Round {
  const tones = shuffle(CLASS_TONES).slice(0, 2);
  const items: Item[] = [];
  tones.forEach((tone, group) => {
    for (const kind of shuffle(['frasco', 'caja', 'fruta'] as const).slice(0, 2)) {
      items.push({ kind, tone, ...BASE[kind], group, pick: `color_${tone}` });
    }
  });
  return { criterion: 'color', mode: 'clasificar', items: shuffle(items), groups: tones.map((tone) => ({ tone })), intro: 'ala_r_color', casi: 'ala_casi_color' };
}

function roundSize(): Round {
  const tones = shuffle(SERIE_TONES);
  const items: Item[] = [0, 1, 2, 3].map((i) => {
    const big = i >= 2;
    const kind = i % 2 === 0 ? 'frasco' : 'caja';
    const k = big ? 1.25 : 0.62;
    return { kind, tone: tones[i], w: BASE[kind].w * k, h: BASE[kind].h * k, group: big ? 1 : 0, pick: big ? 'ala_grande' : 'ala_chico' };
  });
  return { criterion: 'tamano', mode: 'clasificar', items: shuffle(items), groups: [{ size: 'chico' }, { size: 'grande' }], intro: 'ala_r_tamano', casi: 'ala_casi_tamano' };
}

function roundTall(): Round {
  const tones = shuffle(SERIE_TONES);
  const items: Item[] = [34, 50, 66, 82].map((h, rank) => ({ kind: 'frasco', tone: tones[rank], w: 44, h, rank }));
  return { criterion: 'alto', mode: 'seriar', items: shuffleUnsorted(items), groups: [], intro: 'ala_r_alto', casi: 'ala_casi_alto' };
}

function roundWide(): Round {
  const tones = shuffle(SERIE_TONES);
  const items: Item[] = [20, 31, 42, 54, 68].map((w, rank) => ({ kind: 'caja', tone: tones[rank], w, h: 44, rank }));
  return { criterion: 'ancho', mode: 'seriar', items: shuffleUnsorted(items), groups: [], intro: 'ala_r_ancho', casi: 'ala_casi_ancho' };
}

function roundCount(): Round {
  const items: Item[] = [1, 2, 3, 4].map((count) => ({ kind: 'caramelos', tone: 'azul', w: 56, h: 72, count, rank: count - 1, pick: `ala_car_${count}` }));
  return { criterion: 'cantidad', mode: 'seriar', items: shuffleUnsorted(items), groups: [], intro: 'ala_r_cantidad', casi: 'ala_casi_contar' };
}

/** Two attributes at odds: the basket with MORE apples is the SMALLER one, so size can't be trusted. */
function roundBaskets(): Round {
  const items: Item[] = [1, 2, 3, 4, 5].map((count) => ({
    kind: 'canasto',
    tone: 'rojo',
    w: 70 - (count - 1) * 6,
    h: 30,
    count,
    rank: count - 1,
    pick: `ala_man_${count}`,
  }));
  return { criterion: 'canasto', mode: 'seriar', items: shuffleUnsorted(items), groups: [], intro: 'ala_r_canasto', casi: 'ala_casi_canasto' };
}

export function makeRounds(level: number): Round[] {
  // each criterion comes back with new colours, kinds and order
  if (level === 1) return [roundColor(), roundSize(), roundColor(), roundSize()];
  if (level === 2) return [roundTall(), roundWide(), roundTall(), roundWide()];
  return [roundCount(), roundBaskets(), roundCount(), roundBaskets()];
}
