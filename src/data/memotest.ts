import { SHAPES, COLORS, type ShapeId, type ColorId } from '../ui/draw';

/** Memotest de figuras (GAME_DESIGN.md §3.1): board generation per level and error classification. */

export interface Figure {
  shape: ShapeId;
  color: ColorId;
}
/** One card: 1 figure (levels 1–2) or 2 stacked figures, top then bottom (level 3). */
export type Card = Figure[];

export const LEVEL_GRID: Record<number, { cols: number; rows: number }> = {
  1: { cols: 3, rows: 2 },
  2: { cols: 4, rows: 2 },
  3: { cols: 4, rows: 3 },
};

/** Board area and card size in logical coords. */
export const BOARD = { x: 248, y: 12, w: 384, h: 380, cardW: 88, cardH: 118, gapX: 10, gapY: 12 };

/** Timings (ms). */
export const T = { flip: 280, afterMatch: 450, holdMismatch: 900 };

const COLOR_IDS = Object.keys(COLORS) as ColorId[];

export function shuffle<X>(a: X[]): X[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

const fkey = (f: Figure): string => `${f.shape}_${f.color}`;
export const cardKey = (c: Card): string => c.map(fkey).join('|');

function pairs(level: number): Card[] {
  if (level === 1) {
    // basic shapes: one colour for the whole board, only the shape changes
    const color = shuffle(COLOR_IDS)[0];
    return shuffle([...SHAPES])
      .slice(0, 3)
      .map((shape) => [{ shape, color }]);
  }
  if (level === 2) {
    // shape + colour: 2 shapes x 2 colours -> every card has a look-alike by shape and one by colour
    const [s1, s2] = shuffle([...SHAPES]);
    const [c1, c2] = shuffle(COLOR_IDS);
    return [
      [{ shape: s1, color: c1 }],
      [{ shape: s1, color: c2 }],
      [{ shape: s2, color: c1 }],
      [{ shape: s2, color: c2 }],
    ];
  }
  // level 3: two figures per card; mirrored pairs (a/b vs b/a) and cards sharing one figure
  const s = shuffle([...SHAPES]);
  const c = shuffle(COLOR_IDS);
  const [a, b, x, d] = [0, 1, 2, 3].map((i) => ({ shape: s[i], color: c[i] }));
  return [
    [a, b],
    [b, a],
    [x, d],
    [d, x],
    [a, x],
    [b, d],
  ];
}

/** Cards of the board in grid order (row-major). */
export function makeBoard(level: number): Card[] {
  const p = pairs(level);
  return shuffle([...p, ...p]);
}

/** Card rectangles for a level, centred in the board area. */
export function cardRects(level: number): { x: number; y: number; w: number; h: number }[] {
  const { cols, rows } = LEVEL_GRID[level];
  const { x, y, w, h, cardW, cardH, gapX, gapY } = BOARD;
  const gw = cols * cardW + (cols - 1) * gapX;
  const gh = rows * cardH + (rows - 1) * gapY;
  const x0 = x + (w - gw) / 2;
  const y0 = y + (h - gh) / 2;
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: x0 + c * (cardW + gapX), y: y0 + r * (cardH + gapY), w: cardW, h: cardH });
  return out;
}

/** Voice keys that name a card ("triángulo" on level 1, "círculo rojo", "cuadrado azul y rombo verde"). */
export function voiceFor(card: Card, level: number): string[] {
  if (level === 1) return [`forma_${card[0].shape}`];
  const out: string[] = [];
  card.forEach((f, i) => {
    if (i > 0) out.push('y');
    out.push(`shape_${f.shape}_${f.color}`);
  });
  return out;
}

/** First-error hint for a mismatched pair (the "casi" step of the scaffolding). */
export function mismatchVoice(a: Card, b: Card): string {
  if (a.length === 1) {
    const [fa, fb] = [a[0], b[0]];
    if (fa.shape === fb.shape && fa.color !== fb.color) return 'mem_casi_forma';
    if (fa.color === fb.color && fa.shape !== fb.shape) return 'mem_casi_color';
    return 'mem_nomatch';
  }
  const sameSet = [...a.map(fkey)].sort().join() === [...b.map(fkey)].sort().join();
  if (sameSet) return 'mem_casi_lugar';
  if (a.some((f, i) => fkey(f) === fkey(b[i]))) return 'mem_casi_una';
  return 'mem_nomatch';
}
