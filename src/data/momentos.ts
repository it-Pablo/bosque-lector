/** Mañana, tarde y noche (GAME_DESIGN.md §3.2): daily routines and the moments of the day they fit. */

export type MomentId = 'manana' | 'tarde' | 'noche';
export const MOMENTS: MomentId[] = ['manana', 'tarde', 'noche'];
export const MOMENT_LABEL: Record<MomentId, string> = { manana: 'Mañana', tarde: 'Tarde', noche: 'Noche' };

export type RoutineId =
  | 'despertarse'
  | 'desayunar'
  | 'colegio'
  | 'plaza'
  | 'pileta'
  | 'merendar'
  | 'banarse'
  | 'cenar'
  | 'pijama'
  | 'estrellas'
  | 'dormir'
  | 'dientes';

export interface Routine {
  id: RoutineId;
  label: string;
  fits: MomentId[];
}

/**
 * Several routines fit more than one moment on purpose (siesta, school shifts, brushing teeth...):
 * the game is reflective, not right/wrong. Voice keys: act_<id>, ok_<id>_<moment>, no_<id>.
 */
export const ROUTINES: Routine[] = [
  { id: 'despertarse', label: 'Despertarse', fits: ['manana'] },
  { id: 'desayunar', label: 'Desayunar', fits: ['manana'] },
  { id: 'colegio', label: 'Ir al colegio', fits: ['manana', 'tarde'] },
  { id: 'plaza', label: 'Plaza', fits: ['manana', 'tarde'] },
  { id: 'pileta', label: 'Pileta', fits: ['manana', 'tarde'] },
  { id: 'merendar', label: 'Merendar', fits: ['tarde'] },
  { id: 'banarse', label: 'Bañarse', fits: ['manana', 'tarde', 'noche'] },
  { id: 'cenar', label: 'Cenar', fits: ['noche'] },
  { id: 'pijama', label: 'Pijama', fits: ['noche'] },
  { id: 'estrellas', label: 'Estrellas', fits: ['noche'] },
  { id: 'dormir', label: 'Dormir', fits: ['tarde', 'noche'] },
  { id: 'dientes', label: 'Dientes', fits: ['manana', 'tarde', 'noche'] },
];

/** A day is played in batches ("tandas") of BATCH cards; DAY_BATCHES batches per day (9 of the 12 routines). */
export const BATCH = 3;
export const DAY_BATCHES = 3;

/** Layout (logical coords): three tall panels on the left, a vertical tray of 3 big cards on the right. */
export const PANEL = { y: 6, w: 164, h: 390, xs: [6, 176, 346] };
export const CARD = { w: 100, h: 116 };
export const TRAY = { x: 528, ys: [12, 141, 270], box: { x: 520, y: 6, w: 116, h: 390 } };
/** Scale of a card once placed in a panel: 66×77 px, above the 64 px minimum. */
export const PLACED_SCALE = 0.66;
/** Top-left of slot j (0..7) inside panel p: 2 columns × 4 rows under the panel title. */
export const slotPos = (p: number, j: number): { x: number; y: number } => ({
  x: PANEL.xs[p] + 12 + (j % 2) * (CARD.w * PLACED_SCALE + 8),
  y: PANEL.y + 48 + Math.floor(j / 2) * (CARD.h * PLACED_SCALE + 6),
});
