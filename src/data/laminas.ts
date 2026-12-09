/**
 * Zona 4 · Libro para pintar (GAME_DESIGN.md §6.2): original line drawings made of closed vector regions.
 * Each region is a closed Path2D, painted in order with a thick black outline; the bucket fills the topmost
 * region under the finger (isPointInPath), so fills are always crisp and never leak.
 * Design space: PAGE.w × PAGE.h.
 */

export const PAGE = { x: 12, y: 10, w: 458, h: 386 };

export interface Region {
  path: Path2D;
  /** starting colour (white unless it is a detail like the pupils) */
  base?: string;
  /** made of several overlapping shapes: only the outer silhouette gets an outline */
  union?: boolean;
}

export interface Lamina {
  id: 'lola' | 'cabana' | 'zorro' | 'muelle' | 'arbol';
  regions: Region[];
  /** extra outlines drawn on top (not fillable): whiskers, mouths… */
  lines?: Path2D;
}

// ------------------------------------------------------------------ shape helpers
const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0): Path2D => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
};
const circle = (x: number, y: number, r: number): Path2D => ellipse(x, y, r, r);
const rect = (x: number, y: number, w: number, h: number, r = 0): Path2D => {
  const p = new Path2D();
  if (r) p.roundRect(x, y, w, h, r);
  else p.rect(x, y, w, h);
  return p;
};
const poly = (...pts: number[]): Path2D => {
  const p = new Path2D();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  p.closePath();
  return p;
};
/** several circles as ONE region (clouds, tree crowns) */
const puffs = (...c: [number, number, number][]): Path2D => {
  const p = new Path2D();
  for (const [x, y, r] of c) {
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, Math.PI * 2);
  }
  return p;
};
const R = (path: Path2D, base?: string): Region => ({ path, base });
const U = (path: Path2D): Region => ({ path, union: true });
/** mushroom cap: a dome sitting on y */
const dome = (x: number, y: number, w: number, h: number): Path2D => {
  const p = new Path2D();
  p.moveTo(x - w / 2, y);
  p.bezierCurveTo(x - w / 2, y - h * 1.3, x + w / 2, y - h * 1.3, x + w / 2, y);
  p.closePath();
  return p;
};
const BG = (): Region => R(rect(0, 0, PAGE.w, PAGE.h));
const BLACK = '#2b2140';

// ------------------------------------------------------------------ drawings
function lola(): Lamina {
  const lines = new Path2D();
  // feathers on the belly
  for (const [x, y] of [
    [212, 250],
    [246, 250],
    [229, 276],
    [212, 302],
    [246, 302],
  ]) {
    lines.moveTo(x - 9, y - 4);
    lines.quadraticCurveTo(x, y + 6, x + 9, y - 4);
  }
  return {
    id: 'lola',
    regions: [
      BG(),
      R(rect(40, 336, 380, 26, 13)), // branch
      R(poly(150, 110, 168, 40, 202, 92)), // ear tufts
      R(poly(308, 110, 290, 40, 256, 92)),
      R(ellipse(229, 205, 112, 138)), // body
      R(ellipse(124, 225, 32, 82, 0.2)), // wings
      R(ellipse(334, 225, 32, 82, -0.2)),
      R(ellipse(229, 272, 66, 70)), // belly
      R(circle(188, 160, 38)), // eyes
      R(circle(270, 160, 38)),
      R(circle(188, 164, 15), BLACK),
      R(circle(270, 164, 15), BLACK),
      R(poly(214, 192, 244, 192, 229, 220)), // beak
      R(ellipse(196, 340, 20, 11)), // feet
      R(ellipse(262, 340, 20, 11)),
      R(ellipse(229, 64, 12, 24, 0.3)), // leaf
    ],
    lines,
  };
}

function cabana(): Lamina {
  const lines = new Path2D();
  // window bars and roof tiles
  for (const x of [163, 295]) {
    lines.moveTo(x, 200);
    lines.lineTo(x, 246);
  }
  lines.moveTo(140, 223);
  lines.lineTo(186, 223);
  lines.moveTo(272, 223);
  lines.lineTo(318, 223);
  return {
    id: 'cabana',
    regions: [
      BG(),
      U(puffs([340, 70, 26], [370, 60, 30], [400, 72, 24])), // cloud
      R(circle(70, 66, 36)), // sun
      R(rect(0, 300, PAGE.w, PAGE.h - 300)), // grass
      R(rect(290, 92, 30, 70)), // chimney
      R(rect(118, 170, 222, 140)), // wall
      R(poly(96, 178, 229, 76, 362, 178)), // roof
      R(rect(204, 228, 52, 82, 6)), // door
      R(circle(244, 272, 5), BLACK),
      R(rect(140, 200, 46, 46)), // windows
      R(rect(272, 200, 46, 46)),
      R(rect(395, 220, 18, 90)), // tree
      U(puffs([404, 196, 34], [384, 220, 22], [424, 222, 22])),
      R(poly(150, 386, 200, 310, 258, 310, 310, 386)), // path
    ],
    lines,
  };
}

function zorro(): Lamina {
  const lines = new Path2D();
  // whiskers and mouth
  for (const s of [-1, 1]) {
    lines.moveTo(229 + s * 40, 262);
    lines.lineTo(229 + s * 92, 250);
    lines.moveTo(229 + s * 40, 272);
    lines.lineTo(229 + s * 92, 276);
  }
  lines.moveTo(229, 258);
  lines.lineTo(229, 274);
  lines.moveTo(212, 282);
  lines.quadraticCurveTo(229, 294, 246, 282);
  return {
    id: 'zorro',
    regions: [
      BG(),
      R(ellipse(229, 390, 130, 70)), // shoulders
      R(poly(110, 170, 120, 40, 210, 120)), // ears
      R(poly(348, 170, 338, 40, 248, 120)),
      R(poly(132, 140, 134, 76, 182, 122)), // inner ears
      R(poly(326, 140, 324, 76, 276, 122)),
      R(ellipse(229, 210, 125, 105)), // head
      R(ellipse(176, 268, 56, 40, 0.3)), // cheeks
      R(ellipse(282, 268, 56, 40, -0.3)),
      R(circle(186, 196, 16)), // eyes
      R(circle(272, 196, 16)),
      R(circle(189, 198, 7), BLACK),
      R(circle(275, 198, 7), BLACK),
      R(ellipse(229, 250, 17, 12), BLACK), // nose
      R(poly(196, 352, 229, 334, 262, 352, 262, 376, 229, 362, 196, 376)), // bow tie
    ],
    lines,
  };
}

function muelle(): Lamina {
  const lines = new Path2D();
  // waves
  for (const [x, y] of [
    [60, 300],
    [300, 270],
    [380, 330],
    [160, 350],
  ]) {
    lines.moveTo(x, y);
    lines.quadraticCurveTo(x + 14, y - 8, x + 28, y);
    lines.quadraticCurveTo(x + 42, y + 8, x + 56, y);
  }
  // mast
  lines.moveTo(330, 120);
  lines.lineTo(330, 236);
  return {
    id: 'muelle',
    regions: [
      BG(),
      R(circle(400, 60, 34)), // sun
      U(puffs([90, 70, 24], [120, 58, 30], [152, 72, 22])), // cloud
      R(rect(0, 230, PAGE.w, PAGE.h - 230)), // water
      R(rect(30, 238, 26, 90)), // posts
      R(rect(150, 238, 26, 90)),
      R(rect(0, 212, 230, 30, 4)), // deck
      R(poly(262, 240, 400, 240, 380, 274, 282, 274)), // boat hull
      R(poly(336, 126, 336, 232, 400, 232)), // sail
      R(poly(324, 140, 324, 232, 276, 232)),
      R(ellipse(150, 310, 34, 18)), // fish
      R(poly(182, 310, 206, 294, 206, 326)),
      R(circle(136, 306, 4), BLACK),
    ],
    lines,
  };
}

function arbol(): Lamina {
  const lines = new Path2D();
  // bark
  lines.moveTo(214, 250);
  lines.lineTo(220, 300);
  lines.moveTo(242, 270);
  lines.lineTo(238, 320);
  return {
    id: 'arbol',
    regions: [
      BG(),
      U(puffs([360, 64, 22], [388, 54, 28], [416, 66, 20])), // cloud
      R(ellipse(229, 400, 300, 100)), // hill
      R(poly(206, 350, 214, 200, 244, 200, 252, 350)), // trunk
      U(puffs([229, 140, 74], [160, 180, 50], [298, 180, 50], [229, 200, 52])), // crown
      R(circle(190, 140, 14)), // apples
      R(circle(262, 120, 14)),
      R(circle(290, 196, 14)),
      R(circle(176, 208, 14)),
      R(rect(80, 330, 20, 30, 4)), // mushroom
      R(dome(90, 336, 64, 34)),
      R(rect(360, 336, 16, 24, 4)),
      R(dome(368, 340, 52, 28)),
      U(puffs([150, 352, 9], [162, 344, 9], [162, 360, 9], [174, 352, 9])), // little flowers
      R(circle(162, 352, 6)),
      U(puffs([290, 354, 9], [302, 346, 9], [302, 362, 9], [314, 354, 9])),
      R(circle(302, 354, 6)),
    ],
    lines,
  };
}

export const LAMINAS: Lamina[] = [lola(), cabana(), zorro(), muelle(), arbol()];

/** Palette: 10 big buttons (2 columns × 5 rows). */
export const PAINTS = [
  { id: 'rojo', c: '#ef3b3b' },
  { id: 'naranja', c: '#ff8c1a' },
  { id: 'amarillo', c: '#ffd23f' },
  { id: 'verde', c: '#2fb84f' },
  { id: 'celeste', c: '#7fd0fb' },
  { id: 'azul', c: '#2f5fd0' },
  { id: 'violeta', c: '#9b4fd6' },
  { id: 'rosa', c: '#ff8fbd' },
  { id: 'marron', c: '#8a5a33' },
  { id: 'blanco', c: '#ffffff' },
] as const;

export const PALETTE_AT = { x: 484, y: 10, size: 68, gap: 8 };
export const NAV = { prev: { cx: 330, cy: 442 }, next: { cx: 420, cy: 442 }, clear: { cx: 600, cy: 442 }, r: 30 };
