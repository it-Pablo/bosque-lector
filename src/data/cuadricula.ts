/** Zona 4 · El objeto escondido (GAME_DESIGN.md §6.1): grids, hiders, clues and layout. */

export type Generic = 'arbusto' | 'piedra' | 'caja';
export type Landmark = 'maceta_azul' | 'maceta_roja' | 'maceta_amarilla' | 'tronco' | 'hongo';
export type Hider = Generic | Landmark;
export type Target = 'pelota' | 'llave' | 'linterna';

export const ROW_NAMES = ['A', 'B', 'C', 'D'];
export const ROUNDS_PER_LEVEL = 4;

export interface Pos {
  r: number;
  c: number;
}

export type Clue =
  | { kind: 'fila'; r: number }
  | { kind: 'columna'; c: number }
  | { kind: 'nofila'; r: number }
  | { kind: 'nocolumna'; c: number }
  | { kind: 'esquina' }
  | { kind: 'cerca'; lm: Landmark; at: Pos }
  | { kind: 'lado'; lm: Landmark; at: Pos }
  | { kind: 'debajo'; lm: Landmark; at: Pos }
  | { kind: 'arriba'; lm: Landmark; at: Pos }
  /** last resort: row and column together */
  | { kind: 'casilla'; r: number; c: number };

export interface Round {
  rows: number;
  cols: number;
  hiders: Hider[][];
  target: Target;
  at: Pos;
  /** the single clue given when the round starts */
  start: Clue;
  /** every true clue about this round, grouped by priority (earlier tiers are preferred) */
  tiers: Clue[][];
}

// ------------------------------------------------------------------ layout (logical 640×480)
/** board area to the right of Lola */
export const AREA = { x: 244, y: 8, w: 388, h: 388 };
export const HEAD = 64;
export const CELL = 78;

export function gridOrigin(rows: number, cols: number): { x: number; y: number } {
  const w = HEAD + cols * CELL;
  const h = HEAD + rows * CELL;
  return { x: AREA.x + Math.round((AREA.w - w) / 2), y: AREA.y + Math.round((AREA.h - h) / 2) };
}

// ------------------------------------------------------------------ clues
const rnd = (n: number): number => Math.floor(Math.random() * n);
function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

const LANDMARKS: Landmark[] = ['maceta_azul', 'maceta_roja', 'maceta_amarilla', 'tronco', 'hongo'];
const GENERIC: Generic[] = ['arbusto', 'piedra', 'caja'];

export const clueVoice = (k: Clue): string[] => {
  switch (k.kind) {
    case 'fila':
      return [`cua_fila_${ROW_NAMES[k.r]}`];
    case 'columna':
      return [`cua_col_${k.c + 1}`];
    case 'nofila':
      return [`cua_nofila_${ROW_NAMES[k.r]}`];
    case 'nocolumna':
      return [`cua_nocol_${k.c + 1}`];
    case 'esquina':
      return ['cua_esquina'];
    case 'cerca':
    case 'lado':
    case 'debajo':
    case 'arriba':
      return [`cua_${k.kind}_${k.lm}`];
    case 'casilla':
      return [`cua_fila_${ROW_NAMES[k.r]}`, `cua_col_${k.c + 1}`];
  }
};

/** Would the object fit this clue if it were hidden at p? */
export function holds(k: Clue, p: Pos, rows: number, cols: number): boolean {
  switch (k.kind) {
    case 'fila':
      return p.r === k.r;
    case 'columna':
      return p.c === k.c;
    case 'nofila':
      return p.r !== k.r;
    case 'nocolumna':
      return p.c !== k.c;
    case 'esquina':
      return (p.r === 0 || p.r === rows - 1) && (p.c === 0 || p.c === cols - 1);
    case 'cerca':
      return Math.max(Math.abs(p.r - k.at.r), Math.abs(p.c - k.at.c)) === 1;
    case 'lado':
      return p.r === k.at.r && Math.abs(p.c - k.at.c) === 1;
    case 'debajo':
      return p.c === k.at.c && p.r === k.at.r + 1;
    case 'arriba':
      return p.c === k.at.c && p.r === k.at.r - 1;
    case 'casilla':
      return p.r === k.r && p.c === k.c;
  }
}

const same = (a: Clue, b: Clue): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The next clue after a miss: one true clue, not given yet, that rules out at least one cell still possible
 * (unopened and fitting every clue so far). It comes from the earliest tier that has one; within the tier,
 * the gentlest that still removes two or more cells, so the child narrows the search step by step.
 * When only the answer is left possible, the row and column are said together.
 */
export function nextClue(round: Round, given: Clue[], opened: Pos[]): Clue {
  const { rows, cols } = round;
  const isOpen = (p: Pos): boolean => opened.some((o) => o.r === p.r && o.c === p.c);
  const possible: Pos[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { r, c };
      if (!isOpen(p) && given.every((k) => holds(k, p, rows, cols))) possible.push(p);
    }
  }
  const casilla: Clue = { kind: 'casilla', r: round.at.r, c: round.at.c };
  if (possible.length > 1) {
    for (const tier of round.tiers) {
      const opts = tier
        .filter((k) => !given.some((g) => same(g, k)))
        .map((k) => ({ k, left: possible.filter((p) => holds(k, p, rows, cols)).length }))
        .filter((o) => o.left < possible.length);
      if (!opts.length) continue;
      const strong = opts.filter((o) => possible.length - o.left >= 2);
      const pool = strong.length ? strong : opts;
      const most = Math.max(...pool.map((o) => o.left));
      return shuffle(pool.filter((o) => o.left === most))[0].k;
    }
  }
  return casilla;
}

// ------------------------------------------------------------------ generation
function makeRound(level: number, target: Target): Round {
  const rows = level === 3 ? 4 : 3;
  const cols = level === 1 ? 3 : 4;
  const hiders: Hider[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => GENERIC[rnd(GENERIC.length)]));
  const at: Pos = { r: rnd(rows), c: rnd(cols) };
  const lms = shuffle(LANDMARKS);
  const free = (p: Pos): boolean => !(p.r === at.r && p.c === at.c) && GENERIC.includes(hiders[p.r][p.c] as Generic);
  const place = (lm: Landmark, options: Pos[]): Pos | null => {
    const p = shuffle(options.filter(free))[0];
    if (!p) return null;
    hiders[p.r][p.c] = lm;
    return p;
  };
  const inside = (p: Pos): boolean => p.r >= 0 && p.r < rows && p.c >= 0 && p.c < cols;
  const cellsAll: Pos[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cellsAll.push({ r, c });
  const fila: Clue = { kind: 'fila', r: at.r };
  const columna: Clue = { kind: 'columna', c: at.c };

  let start: Clue;
  let tiers: Clue[][];
  if (level === 1) {
    // direct coordinates: row first, then the column
    start = fila;
    tiers = [[columna]];
    place(lms[0], cellsAll); // one landmark just for variety
  } else if (level === 2) {
    // proximity first, then row / column
    const lm = lms.shift()!;
    const p = place(lm, cellsAll.filter((q) => Math.max(Math.abs(q.r - at.r), Math.abs(q.c - at.c)) === 1))!;
    start = { kind: 'cerca', lm, at: p };
    tiers = [[fila, columna]];
    for (const d of lms.slice(0, 2)) place(d, cellsAll);
  } else {
    // deduction: wide exclusions first, then relations to landmarks, coordinates only at the end
    const relations: Clue[] = [];
    const side = place(lms.shift()!, [{ r: at.r, c: at.c - 1 }, { r: at.r, c: at.c + 1 }].filter(inside));
    if (side) relations.push({ kind: 'lado', lm: hiders[side.r][side.c] as Landmark, at: side });
    const vert = place(lms.shift()!, [{ r: at.r - 1, c: at.c }, { r: at.r + 1, c: at.c }].filter(inside));
    if (vert) {
      const lm = hiders[vert.r][vert.c] as Landmark;
      relations.push(vert.r < at.r ? { kind: 'debajo', lm, at: vert } : { kind: 'arriba', lm, at: vert });
      relations.push({ kind: 'cerca', lm, at: vert });
    }
    place(lms.shift()!, cellsAll); // a distractor
    const exclusions: Clue[] = [];
    for (let c = 0; c < cols; c++) if (c !== at.c) exclusions.push({ kind: 'nocolumna', c });
    for (let r = 0; r < rows; r++) if (r !== at.r) exclusions.push({ kind: 'nofila', r });
    const corner = (at.r === 0 || at.r === rows - 1) && (at.c === 0 || at.c === cols - 1);
    // the opening clue: "in a corner" when it is, otherwise "not in column / row X"
    start = corner && Math.random() < 0.7 ? { kind: 'esquina' } : shuffle(exclusions)[0];
    // after a miss: relations to landmarks (near → beside → above/below), then more exclusions, then row / column
    tiers = [relations, [...exclusions, ...(corner ? [{ kind: 'esquina' } as Clue] : [])], [fila, columna]];
  }
  return { rows, cols, hiders, target, at, start, tiers };
}

export function makeRounds(level: number): Round[] {
  // the three objects, plus one of them again (never twice in a row), each on a new garden
  const order = shuffle<Target>(['pelota', 'llave', 'linterna']);
  order.push(shuffle(order.slice(0, 2))[0]);
  return order.map((t) => makeRound(level, t));
}
