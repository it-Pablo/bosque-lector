/**
 * ¿Cómo termina la historia? (GAME_DESIGN.md §4.2): short illustrated stories with 3 possible endings.
 * Frames are declarative (background + props + characters) in a 600×286 design space; the scene draws them.
 * Voice keys: his_<story>_1, his_<story>_2 (setup), his_<story>_op_<a|b|c> (the option), his_<story>_fin_<a|b|c> (reflection).
 */

export type Bg = 'aula' | 'plaza' | 'patio';
export type Species = 'oso' | 'gata' | 'zorro' | 'rana' | 'pinguino';
export type Mood = 'feliz' | 'triste' | 'enojado' | 'neutral' | 'sorprendido';
export type Pose = 'parado' | 'brazos' | 'hamaca' | 'caido' | 'empuja';

export interface Actor {
  who: Species;
  x: number;
  /** feet y (default FLOOR) */
  y?: number;
  mood: Mood;
  pose?: Pose;
  /** face left */
  flip?: boolean;
  /** height in design px (default 120) */
  size?: number;
}

export type Prop =
  | { kind: 'bloques'; x: number; n: number }
  | { kind: 'torre'; x: number; n: number; fallen?: boolean }
  | { kind: 'hamaca'; x: number }
  | { kind: 'pelota'; x: number; y: number }
  | { kind: 'corazon'; x: number; y: number }
  | { kind: 'globo'; x: number; y: number; text: string };

export interface Frame {
  bg: Bg;
  props: Prop[];
  actors: Actor[];
  /** x centre used when the frame is shown cropped on a card */
  focus: number;
}

export interface Ending {
  id: 'a' | 'b' | 'c';
  frame: Frame;
}

export interface Story {
  id: 'bloques' | 'hamaca' | 'nuevo';
  setup: [Frame, Frame];
  endings: Ending[];
}

export const STAGE = { w: 600, h: 286 };
export const FLOOR = 262;
/** feet y of a character sitting on the swing seat */
export const SEAT_Y = 214;

export const STORIES: Story[] = [
  {
    // compartir los bloques en el aula
    id: 'bloques',
    setup: [
      {
        bg: 'aula',
        focus: 290,
        props: [
          { kind: 'torre', x: 300, n: 7 },
          { kind: 'bloques', x: 390, n: 6 },
        ],
        actors: [{ who: 'oso', x: 220, mood: 'feliz', pose: 'brazos' }],
      },
      {
        bg: 'aula',
        focus: 360,
        props: [
          { kind: 'torre', x: 290, n: 7 },
          { kind: 'bloques', x: 360, n: 6 },
        ],
        actors: [
          { who: 'oso', x: 210, mood: 'neutral' },
          { who: 'gata', x: 470, mood: 'triste', flip: true },
        ],
      },
    ],
    endings: [
      {
        id: 'a', // Oso comparte
        frame: {
          bg: 'aula',
          focus: 310,
          props: [
            { kind: 'torre', x: 310, n: 8 },
            { kind: 'corazon', x: 310, y: 22 },
          ],
          actors: [
            { who: 'oso', x: 220, mood: 'feliz', pose: 'brazos' },
            { who: 'gata', x: 400, mood: 'feliz', pose: 'brazos', flip: true },
          ],
        },
      },
      {
        id: 'b', // Oso no presta ninguno
        frame: {
          bg: 'aula',
          focus: 305,
          props: [
            { kind: 'torre', x: 255, n: 7 },
            { kind: 'bloques', x: 315, n: 6 },
          ],
          actors: [
            { who: 'oso', x: 196, mood: 'neutral' },
            { who: 'gata', x: 412, mood: 'triste', flip: true, size: 110 },
          ],
        },
      },
      {
        id: 'c', // Gata se los saca sin pedir
        frame: {
          bg: 'aula',
          focus: 320,
          props: [{ kind: 'torre', x: 320, n: 7, fallen: true }],
          actors: [
            { who: 'oso', x: 210, mood: 'enojado' },
            { who: 'gata', x: 430, mood: 'enojado', flip: true },
          ],
        },
      },
    ],
  },
  {
    // esperar el turno en la hamaca
    id: 'hamaca',
    setup: [
      {
        bg: 'plaza',
        focus: 300,
        props: [{ kind: 'hamaca', x: 300 }],
        actors: [{ who: 'rana', x: 300, y: SEAT_Y, mood: 'feliz', pose: 'hamaca' }],
      },
      {
        bg: 'plaza',
        focus: 350,
        props: [{ kind: 'hamaca', x: 260 }],
        actors: [
          { who: 'rana', x: 260, y: SEAT_Y, mood: 'feliz', pose: 'hamaca' },
          { who: 'zorro', x: 460, mood: 'neutral', flip: true },
        ],
      },
    ],
    endings: [
      {
        id: 'a', // Zorro espera su turno
        frame: {
          bg: 'plaza',
          focus: 340,
          props: [{ kind: 'hamaca', x: 260 }],
          actors: [
            { who: 'zorro', x: 260, y: SEAT_Y, mood: 'feliz', pose: 'hamaca' },
            { who: 'rana', x: 440, mood: 'feliz', pose: 'brazos', flip: true },
          ],
        },
      },
      {
        id: 'b', // Zorro empuja a Rana
        frame: {
          bg: 'plaza',
          focus: 320,
          props: [{ kind: 'hamaca', x: 260 }],
          actors: [
            { who: 'zorro', x: 260, y: SEAT_Y, mood: 'triste', pose: 'hamaca' },
            { who: 'rana', x: 420, mood: 'triste', pose: 'caido', flip: true },
          ],
        },
      },
      {
        id: 'c', // Zorro pide con palabras amables
        frame: {
          bg: 'plaza',
          focus: 270,
          props: [
            { kind: 'hamaca', x: 300 },
            { kind: 'corazon', x: 240, y: 30 },
          ],
          actors: [
            { who: 'zorro', x: 300, y: SEAT_Y, mood: 'feliz', pose: 'hamaca' },
            { who: 'rana', x: 175, mood: 'feliz', pose: 'empuja' },
          ],
        },
      },
    ],
  },
  {
    // incluir a un compañero nuevo en el patio
    id: 'nuevo',
    setup: [
      {
        bg: 'patio',
        focus: 300,
        props: [{ kind: 'pelota', x: 300, y: 120 }],
        actors: [
          { who: 'gata', x: 190, mood: 'feliz', pose: 'brazos' },
          { who: 'oso', x: 300, mood: 'feliz' },
          { who: 'rana', x: 410, mood: 'feliz', pose: 'brazos', flip: true },
        ],
      },
      {
        bg: 'patio',
        focus: 400,
        props: [{ kind: 'pelota', x: 230, y: 120 }],
        actors: [
          { who: 'gata', x: 130, mood: 'feliz', pose: 'brazos' },
          { who: 'oso', x: 230, mood: 'feliz' },
          { who: 'rana', x: 330, mood: 'feliz', pose: 'brazos', flip: true },
          { who: 'pinguino', x: 510, mood: 'triste', flip: true, size: 104 },
        ],
      },
    ],
    endings: [
      {
        id: 'a', // lo invitan a jugar
        frame: {
          bg: 'patio',
          focus: 305,
          props: [
            { kind: 'pelota', x: 305, y: 104 },
            { kind: 'corazon', x: 395, y: 36 },
          ],
          actors: [
            { who: 'gata', x: 190, mood: 'feliz' },
            { who: 'oso', x: 268, mood: 'feliz' },
            { who: 'pinguino', x: 346, mood: 'feliz', pose: 'brazos', size: 108 },
            { who: 'rana', x: 428, mood: 'feliz', flip: true },
          ],
        },
      },
      {
        id: 'b', // siguen jugando sin mirarlo
        frame: {
          bg: 'patio',
          focus: 430,
          props: [{ kind: 'pelota', x: 200, y: 120 }],
          actors: [
            { who: 'gata', x: 110, mood: 'feliz', pose: 'brazos' },
            { who: 'oso', x: 200, mood: 'feliz' },
            { who: 'rana', x: 290, mood: 'feliz', pose: 'brazos', flip: true },
            { who: 'pinguino', x: 520, mood: 'triste', flip: true, size: 104 },
          ],
        },
      },
      {
        id: 'c', // Rana se acerca y le pregunta su nombre
        frame: {
          bg: 'patio',
          focus: 430,
          props: [
            { kind: 'pelota', x: 180, y: 140 },
            { kind: 'globo', x: 395, y: 52, text: '¿Cómo te llamás?' },
          ],
          actors: [
            { who: 'gata', x: 120, mood: 'feliz', size: 100 },
            { who: 'oso', x: 220, mood: 'feliz', size: 100 },
            { who: 'rana', x: 380, mood: 'feliz' },
            { who: 'pinguino', x: 490, mood: 'feliz', flip: true, size: 108 },
          ],
        },
      },
    ],
  },
];
