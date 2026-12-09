/** Zona 3 · Escenarios de las estaciones (GAME_DESIGN.md §5.2): seasons, their stickers and the layout. */

export type SeasonId = 'verano' | 'otono' | 'invierno' | 'primavera';

export type StickerId =
  | 'sol' | 'sombrilla' | 'pelota' | 'helado' | 'barco' | 'rana'
  | 'hoja' | 'hongo' | 'bellota' | 'paraguas' | 'nube' | 'ardilla'
  | 'muneco' | 'copo' | 'bufanda' | 'gorro' | 'chocolate' | 'conejo'
  | 'flor' | 'mariposa' | 'abeja' | 'arcoiris' | 'caracol' | 'pajaro';

export interface Season {
  id: SeasonId;
  color: string;
  /** shown in pages of PAGE_SIZE */
  stickers: StickerId[];
}

export const SEASONS: Season[] = [
  { id: 'verano', color: '#ff9f1c', stickers: ['sol', 'sombrilla', 'pelota', 'helado', 'barco', 'rana'] },
  { id: 'otono', color: '#d0662f', stickers: ['hoja', 'hongo', 'bellota', 'paraguas', 'nube', 'ardilla'] },
  { id: 'invierno', color: '#4f8fd6', stickers: ['muneco', 'copo', 'bufanda', 'gorro', 'chocolate', 'conejo'] },
  { id: 'primavera', color: '#4fb365', stickers: ['flor', 'mariposa', 'abeja', 'arcoiris', 'caracol', 'pajaro'] },
];

export const PAGE_SIZE = 3;
/** most stickers kept per landscape (the oldest one goes when a new one is added) */
export const MAX_PLACED = 24;

// ------------------------------------------------------------------ layout (logical 640×480)
export const LAND = { x: 10, y: 10, w: 496, h: 386 };
export const TRAY = { x: 516, y: 6, w: 118, h: 394 };
/** tray cells (3 per page) and the "more stickers" button under them */
export const TRAY_CELLS = [14, 120, 226].map((y) => ({ x: 524, y, w: 102, h: 100 }));
export const PAGE_BTN = { cx: 575, cy: 364, r: 30 };
/** season buttons and the clean button, bottom row */
export const SEASON_BTNS = { cy: 442, r: 30, xs: [320, 392, 464, 536] };
export const CLEAN_BTN = { cx: 606, cy: 442, r: 30 };
/** sticker size in the tray and on the landscape (touch area = this box, ≥ 64) */
export const TRAY_SIZE = 84;
export const PLACED_SIZE = 76;
