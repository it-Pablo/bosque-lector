import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, text, makeConfetti } from '../../ui/draw';
import { MainGameScene } from '../MainGameScene';
import type { ActivityId } from '../../data/activities';
import {
  CELL,
  HEAD,
  ROUNDS_PER_LEVEL,
  ROW_NAMES,
  clueVoice,
  gridOrigin,
  makeRounds,
  nextClue,
  type Clue,
  type Hider,
  type Pos,
  type Round,
  type Target,
} from '../../data/cuadricula';

type State = 'intro' | 'play' | 'busy';

interface CellView {
  r: number;
  c: number;
  hider: Hider;
  open: boolean;
  slide: { v: number };
  shake: { v: number };
  hit: Hit;
}

const ZONE = '#8a6fd1';

/**
 * Zona 4 · juego principal — El objeto escondido (GAME_DESIGN.md §6.1).
 * A garden grid with lettered rows and numbered columns; something is hidden behind one of the things.
 * Tapping a cell moves its thing aside. One clue at a time: each miss earns one new clue that narrows the search.
 * Nothing ever marks the answer: the child deduces it from the clues.
 */
export class CuadriculaScene extends MainGameScene {
  readonly activity: ActivityId = 'z4_cuadricula';
  private rounds: Round[] = [];
  private roundIx = 0;
  private cells: CellView[] = [];
  private labelHits: Hit[] = [];
  private state: State = 'intro';
  private token = 0;
  private clues: Clue[] = [];
  /** row/column briefly lit when its label is tapped */
  private labelGlow: { kind: 'r' | 'c'; i: number; v: number } | null = null;
  private found = { v: 0 };
  private praise = 0;
  private firstIntro = false;

  protected badgeVoice(level: number): string {
    return `cua_badge_${level}`;
  }
  protected idleHintVoice(): string {
    return 'cua_hint';
  }
  protected get waitingForPlayer(): boolean {
    return this.state === 'play';
  }
  private get round(): Round {
    return this.rounds[this.roundIx];
  }

  // ------------------------------------------------------------------ rounds
  protected startLevel(level: number, first: boolean): void {
    this.rounds = makeRounds(level);
    this.finishing = false;
    this.firstIntro = first || level === 1;
    this.startRound(0);
  }

  private startRound(ix: number): void {
    for (const v of this.cells) this.removeHit(v.hit);
    for (const h of this.labelHits) this.removeHit(h);
    this.labelHits = [];
    this.token++;
    this.roundIx = ix;
    this.labelGlow = null;
    this.found.v = 0;
    const r = this.round;
    this.clues = [r.start];
    const o = gridOrigin(r.rows, r.cols);
    this.cells = [];
    for (let row = 0; row < r.rows; row++) {
      for (let col = 0; col < r.cols; col++) {
        const x = o.x + HEAD + col * CELL;
        const y = o.y + HEAD + row * CELL;
        const v: CellView = {
          r: row,
          c: col,
          hider: r.hiders[row][col],
          open: false,
          slide: { v: 0 },
          shake: { v: 0 },
          hit: this.addHit({ x, y, w: CELL, h: CELL, onDown: () => this.tapCell(v) }),
        };
        this.cells.push(v);
      }
    }
    // the letters and numbers speak too (and light their row / column for a moment)
    for (let row = 0; row < r.rows; row++) {
      this.labelHits.push(this.addHit({ x: o.x, y: o.y + HEAD + row * CELL, w: HEAD, h: CELL, onDown: () => this.tapLabel('r', row) }));
    }
    for (let col = 0; col < r.cols; col++) {
      this.labelHits.push(this.addHit({ x: o.x + HEAD + col * CELL, y: o.y, w: CELL, h: HEAD, onDown: () => this.tapLabel('c', col) }));
    }
    audio.sfx('whoosh');
    this.state = 'intro';
    const tk = this.token;
    const intro = this.firstIntro && ix === 0 ? ['cua_intro'] : [];
    void this.say(...intro, `cua_busca_${r.target}`, ...this.clues.flatMap(clueVoice)).then(() => {
      if (tk === this.token && this.state === 'intro') this.state = 'play';
    });
    // the repeat button repeats the search and every clue so far
    this.lastVoice = [`cua_busca_${r.target}`, ...this.clues.flatMap(clueVoice)];
  }

  // ------------------------------------------------------------------ input
  private canAct(): boolean {
    if (this.finishing || this.leaving || this.state === 'busy') return false;
    if (this.state === 'intro') {
      audio.stopVoice();
      this.state = 'play';
    }
    return true;
  }

  private tapLabel(kind: 'r' | 'c', i: number): void {
    if (this.finishing || this.leaving) return;
    audio.sfx('click');
    this.noteAction();
    this.labelGlow = { kind, i, v: 1 };
    this.tweens.to(this.labelGlow, { v: 0 }, 1.2);
    void audio.say(kind === 'r' ? `cua_f_${ROW_NAMES[i]}` : `cua_c_${i + 1}`);
  }

  private tapCell(v: CellView): void {
    if (v.open) {
      audio.sfx('click');
      return;
    }
    if (!this.canAct()) return;
    v.open = true;
    this.tweens.to(v.slide, { v: 1 }, 0.4, ease.outBack);
    audio.sfx('open');
    const r = this.round;
    if (v.r === r.at.r && v.c === r.at.c) {
      this.success(v);
      return;
    }
    // empty: one new clue that rules out more cells (never a highlight of the answer)
    this.registerError();
    const opened: Pos[] = this.cells.filter((c) => c.open).map((c) => ({ r: c.r, c: c.c }));
    const clue = nextClue(r, this.clues, opened);
    if (!this.clues.some((k) => JSON.stringify(k) === JSON.stringify(clue))) this.clues.push(clue);
    void audio.say('cua_vacio', ...clueVoice(clue));
    this.lastVoice = [`cua_busca_${r.target}`, ...this.clues.flatMap(clueVoice)];
  }

  private success(v: CellView): void {
    this.registerSuccess();
    this.state = 'busy';
    this.found.v = 0;
    this.tweens.to(this.found, { v: 1 }, 0.6, ease.outBack);
    audio.sfx('match');
    this.lola.cheer(1.5);
    const cx = v.hit.x + CELL / 2;
    const cy = v.hit.y + CELL / 2;
    this.confetti.push(...makeConfetti(24, cx, cy));
    const tk = this.token;
    void this.say(`cua_bien_${(this.praise++ % 3) + 1}`, `cua_hallado_${this.round.target}`).then(() => {
      if (tk !== this.token || this.leaving) return;
      if (this.roundIx + 1 < ROUNDS_PER_LEVEL) this.after(400, () => this.startRound(this.roundIx + 1));
      else this.levelComplete('cua_level_done');
    });
  }

  /** no cell is ever lit here: after a long pause Lola goes over every clue again */
  protected showVisualHelp(): string[] {
    return ['cua_repaso', `cua_busca_${this.round.target}`, ...this.clues.flatMap(clueVoice)];
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_jardin', 0, 0, W, H);
    if (this.round) this.drawBoard(ctx);
    this.drawHud(ctx);
  }

  private drawBoard(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    const o = gridOrigin(r.rows, r.cols);
    const gw = r.cols * CELL;
    const gh = r.rows * CELL;
    // wooden frame + soil
    roundRect(ctx, o.x - 6, o.y - 6, HEAD + gw + 12, HEAD + gh + 12, 18);
    ctx.fillStyle = 'rgba(255,250,240,.92)';
    ctx.fill();
    roundRect(ctx, o.x + HEAD - 4, o.y + HEAD - 4, gw + 8, gh + 8, 10);
    ctx.fillStyle = '#7b4f2c';
    ctx.fill();
    // labels
    for (let i = 0; i < r.rows; i++) {
      const lg = this.labelGlow?.kind === 'r' && this.labelGlow.i === i ? this.labelGlow.v : 0;
      this.label(ctx, ROW_NAMES[i], o.x + HEAD / 2, o.y + HEAD + i * CELL + CELL / 2, lg, this.labelHits[i]);
    }
    for (let i = 0; i < r.cols; i++) {
      const lg = this.labelGlow?.kind === 'c' && this.labelGlow.i === i ? this.labelGlow.v : 0;
      this.label(ctx, String(i + 1), o.x + HEAD + i * CELL + CELL / 2, o.y + HEAD / 2, lg, this.labelHits[r.rows + i]);
    }
    // cells
    for (const v of this.cells) {
      const { x, y } = v.hit;
      ctx.fillStyle = (v.r + v.c) % 2 ? '#8fcf6a' : '#9ed877';
      ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      const lg = this.labelGlow && ((this.labelGlow.kind === 'r' && this.labelGlow.i === v.r) || (this.labelGlow.kind === 'c' && this.labelGlow.i === v.c)) ? this.labelGlow.v : 0;
      // only the row / column whose letter or number the child tapped glows for a moment
      if (lg > 0) {
        ctx.save();
        ctx.globalAlpha = lg * 0.6;
        ctx.fillStyle = '#fff59d';
        ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
        ctx.restore();
      }
      const cx = x + CELL / 2;
      const cy = y + CELL / 2;
      if (v.open) {
        // what was behind: the target, or a little patch of earth
        const isTarget = v.r === r.at.r && v.c === r.at.c;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 18, 22, 7, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(110,70,40,.35)';
        ctx.fill();
        if (isTarget) {
          const k = 0.6 + this.found.v * 0.5 + Math.sin(this.t * 6) * 0.04;
          if (this.found.v > 0) {
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.arc(cx, cy, 34 * this.found.v, 0, Math.PI * 2);
            ctx.fillStyle = '#fff59d';
            ctx.fill();
            ctx.restore();
          }
          drawTarget(ctx, r.target, cx, cy, 30 * k);
        }
      }
      // the hider slides aside (and shrinks a little) when opened
      const s = v.slide.v;
      const press = v.hit.press ?? 0;
      const hover = v.hit.hover && !v.open && this.state !== 'busy' ? 0.05 : 0;
      ctx.save();
      ctx.globalAlpha = 1 - s * 0.35;
      ctx.translate(cx + s * CELL * 0.34, cy + s * CELL * 0.22);
      const k = (1 - s * 0.45) * (1 + hover - press * 0.08);
      ctx.scale(k, k);
      drawHider(ctx, v.hider, 0, 0);
      ctx.restore();
    }
  }

  private label(ctx: CanvasRenderingContext2D, s: string, cx: number, cy: number, glow: number, hit?: Hit): void {
    const k = 1 + (hit?.hover ? 0.06 : 0) - (hit?.press ?? 0) * 0.1 + glow * 0.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fillStyle = glow > 0 ? '#fff59d' : '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = ZONE;
    ctx.stroke();
    text(ctx, s, 0, 2, 30, ZONE, 'center', '');
    ctx.restore();
  }
}

// ------------------------------------------------------------------ art (original vector, centred, fits ~70 px)
const INK = 'rgba(43,33,64,.8)';

function drawHider(ctx: CanvasRenderingContext2D, h: Hider, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  const blob = (pts: [number, number, number][], fill: string): void => {
    ctx.beginPath();
    for (const [x, y, r] of pts) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
  };
  switch (h) {
    case 'arbusto':
      blob(
        [
          [-16, 6, 18],
          [16, 6, 18],
          [0, -10, 20],
          [-4, 14, 18],
        ],
        '#3fa34d',
      );
      ctx.fillStyle = '#ef3b3b';
      for (const [x, y] of [
        [-14, -2],
        [10, -12],
        [16, 10],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'piedra':
      ctx.beginPath();
      ctx.moveTo(-30, 26);
      ctx.bezierCurveTo(-34, -6, -14, -24, 4, -22);
      ctx.bezierCurveTo(26, -20, 34, 4, 30, 26);
      ctx.closePath();
      ctx.fillStyle = '#a8a29a';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath();
      ctx.ellipse(-8, -8, 10, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'caja':
      ctx.fillStyle = '#d9a35e';
      ctx.fillRect(-28, -24, 56, 50);
      ctx.strokeRect(-28, -24, 56, 50);
      ctx.strokeStyle = 'rgba(123,79,44,.8)';
      ctx.beginPath();
      ctx.moveTo(-28, -24);
      ctx.lineTo(28, 26);
      ctx.moveTo(28, -24);
      ctx.lineTo(-28, 26);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.strokeRect(-28, -24, 56, 50);
      break;
    case 'maceta_azul':
    case 'maceta_roja':
    case 'maceta_amarilla': {
      const col = h === 'maceta_azul' ? '#2f7be8' : h === 'maceta_roja' ? '#ef3b3b' : '#ffd23f';
      // plant
      ctx.fillStyle = '#2f9a5a';
      for (const [x, y, rot] of [
        [-10, -18, -0.5],
        [10, -20, 0.5],
        [0, -28, 0],
      ]) {
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 15, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-22, -8);
      ctx.lineTo(22, -8);
      ctx.lineTo(16, 28);
      ctx.lineTo(-16, 28);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-25, -12, 50, 9);
      ctx.strokeRect(-25, -12, 50, 9);
      break;
    }
    case 'tronco':
      ctx.fillStyle = '#a0683a';
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(22, -12);
      ctx.lineTo(22, 20);
      ctx.lineTo(-26, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(22, 4, 10, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e8c38f';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(22, 4, 5, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(4, -4);
      ctx.moveTo(-20, 10);
      ctx.lineTo(0, 10);
      ctx.strokeStyle = 'rgba(90,58,32,.7)';
      ctx.stroke();
      break;
    case 'hongo':
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-11, 26);
      ctx.lineTo(11, 26);
      ctx.lineTo(9, 0);
      ctx.fillStyle = '#fff4dc';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, 4);
      ctx.bezierCurveTo(-30, -34, 30, -34, 30, 4);
      ctx.closePath();
      ctx.fillStyle = '#ef3b3b';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      for (const [x, y, r] of [
        [-12, -10, 5],
        [8, -18, 4.5],
        [18, -4, 4],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
  ctx.restore();
}

export function drawTarget(ctx: CanvasRenderingContext2D, t: Target, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r / 30, r / 30);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  switch (t) {
    case 'pelota': {
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ef3b3b';
      ctx.fillRect(-26, -9, 52, 18);
      ctx.fillStyle = '#2f7be8';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'llave': {
      ctx.fillStyle = '#ffc928';
      ctx.beginPath();
      ctx.arc(-14, 0, 13, 0, Math.PI * 2);
      ctx.moveTo(-14 + 5, 0);
      ctx.arc(-14, 0, 5, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.stroke();
      ctx.fillRect(-2, -4, 30, 8);
      ctx.strokeRect(-2, -4, 30, 8);
      ctx.fillRect(16, 4, 5, 9);
      ctx.strokeRect(16, 4, 5, 9);
      ctx.fillRect(24, 4, 4, 6);
      ctx.strokeRect(24, 4, 4, 6);
      break;
    }
    case 'linterna': {
      // light beam
      ctx.beginPath();
      ctx.moveTo(18, -8);
      ctx.lineTo(34, -20);
      ctx.lineTo(34, 20);
      ctx.lineTo(18, 8);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,236,120,.8)';
      ctx.fill();
      roundRect(ctx, -26, -9, 34, 18, 5);
      ctx.fillStyle = '#9b4fd6';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, -9);
      ctx.lineTo(18, -14);
      ctx.lineTo(18, 14);
      ctx.lineTo(8, 9);
      ctx.closePath();
      ctx.fillStyle = '#c9c2d8';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-14, -3, 8, 6);
      break;
    }
  }
  ctx.restore();
}
