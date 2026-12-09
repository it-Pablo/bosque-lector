/** World structure (GAME_DESIGN.md §1): 4 zones, each with 1 main game (3 levels, badges) + 1 free secondary game. */

export type ActivityId =
  | 'z1_memotest'
  | 'z1_momentos'
  | 'z2_alacena'
  | 'z2_historia'
  | 'z3_conteo'
  | 'z3_estaciones'
  | 'z4_cuadricula'
  | 'z4_pintura';

export interface ActivityDef {
  id: ActivityId;
  zone: 1 | 2 | 3 | 4;
  kind: 'principal' | 'secundario';
  name: string;
  /** voice key with the activity name */
  voice: string;
  /** scene key when playable */
  scene?: string;
}

export interface ZoneDef {
  n: 1 | 2 | 3 | 4;
  name: string;
  voice: string;
  color: string;
  main: ActivityId;
  side: ActivityId;
  /** map layout (logical coords): main medallion, secondary button, zone label */
  mainAt: { x: number; y: number };
  sideAt: { x: number; y: number };
  labelAt: { x: number; y: number };
}

export const LEVELS = 3;

export const ACTIVITIES: Record<ActivityId, ActivityDef> = {
  z1_memotest: { id: 'z1_memotest', zone: 1, kind: 'principal', name: 'Memotest de figuras', voice: 'mem_name', scene: 'memotest' },
  z1_momentos: { id: 'z1_momentos', zone: 1, kind: 'secundario', name: 'Mañana, tarde y noche', voice: 'mtn_name', scene: 'momentos' },
  z2_alacena: { id: 'z2_alacena', zone: 2, kind: 'principal', name: 'Ordenar la alacena', voice: 'ala_name', scene: 'alacena' },
  z2_historia: { id: 'z2_historia', zone: 2, kind: 'secundario', name: '¿Cómo termina la historia?', voice: 'his_name', scene: 'historia' },
  z3_conteo: { id: 'z3_conteo', zone: 3, kind: 'principal', name: 'Contar en el claro', voice: 'con_name', scene: 'conteo' },
  z3_estaciones: { id: 'z3_estaciones', zone: 3, kind: 'secundario', name: 'Las estaciones', voice: 'est_name', scene: 'estaciones' },
  z4_cuadricula: { id: 'z4_cuadricula', zone: 4, kind: 'principal', name: 'El objeto escondido', voice: 'cua_name', scene: 'cuadricula' },
  z4_pintura: { id: 'z4_pintura', zone: 4, kind: 'secundario', name: 'Libro para pintar', voice: 'pin_name', scene: 'pintura' },
};

export const ZONES: ZoneDef[] = [
  { n: 1, name: 'El muelle', voice: 'zone_1', color: '#2f9be0', main: 'z1_memotest', side: 'z1_momentos', mainAt: { x: 100, y: 382 }, sideAt: { x: 206, y: 420 }, labelAt: { x: 110, y: 316 } },
  { n: 2, name: 'La cocina', voice: 'zone_2', color: '#e0582f', main: 'z2_alacena', side: 'z2_historia', mainAt: { x: 120, y: 178 }, sideAt: { x: 226, y: 126 }, labelAt: { x: 120, y: 252 } },
  { n: 3, name: 'El río', voice: 'zone_3', color: '#21b5a6', main: 'z3_conteo', side: 'z3_estaciones', mainAt: { x: 520, y: 178 }, sideAt: { x: 414, y: 126 }, labelAt: { x: 520, y: 252 } },
  { n: 4, name: 'La cueva', voice: 'zone_4', color: '#8a6fd1', main: 'z4_cuadricula', side: 'z4_pintura', mainAt: { x: 530, y: 382 }, sideAt: { x: 424, y: 420 }, labelAt: { x: 520, y: 316 } },
];

export const zoneOf = (id: ActivityId): ZoneDef => ZONES.find((z) => z.n === ACTIVITIES[id].zone)!;

/** Badge id stored in the player's album: "<activity>:<level>". */
export const badgeId = (id: ActivityId, level: number): string => `${id}:${level}`;

/** The 12 badges of the album (3 per zone). */
export const ALL_BADGES: string[] = ZONES.flatMap((z) => Array.from({ length: LEVELS }, (_, i) => badgeId(z.main, i + 1)));

/** Key in the player's `done` record once the full-album celebration has been shown. */
export const FINALE_DONE = 'album_completo';
