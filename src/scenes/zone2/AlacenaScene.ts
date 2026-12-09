import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, COLORS, makeConfetti } from '../../ui/draw';
import { MainGameScene } from '../MainGameScene';
import type { ActivityId } from '../../data/activities';
import {
  CUP,
  ITEM,
  LABEL_X,
  ROUNDS_PER_LEVEL,
  SERIE_Y,
  SHELVES,
  makeRounds,
  serieSlots,
  shelfSlot,
  trayHomes,
  type Item,
  type Round,
} from '../../data/alacena';

type State = 'intro' | 'play' | 'busy';

interface ItemView {
  it: Item;
  home: { x: number; y: number };
  pos: { x: number; y: number };
  placed: boolean;
  moving: boolean;
  pop: { s: number };
  shake: { v: number };
  hit: Hit;
}

interface Target {
  /** shelf index (clasificar) or slot index (seriar) */
  i: number;
  hit: Hit;
  /** seriar: item sitting in the slot */
  filled: ItemView | null;
  glow: { v: number };
}

const DRAG_THRESHOLD = 10;

/**
 * Zona 2 · juego principal — Ordenar la alacena (GAME_DESIGN.md §4.1).
 * L1 classify (colour, small/big) · L2 order by height / width · L3 order by quantity (and quantity vs. size).
 * Items are dragged, or tapped and then their place is tapped (same as Mañana, tarde y noche).
 */
export class AlacenaScene extends MainGameScene {
  readonly activity: ActivityId = 'z2_alacena';
  private rounds: Round[] = [];
  private roundIx = 0;
  private items: ItemView[] = [];
  private targets: Target[] = [];
  private state: State = 'intro';
  private selected: ItemView | null = null;
  private dragging = false;
  private downAt = { x: 0, y: 0 };
  private token = 0;
  private help: { item: ItemView; target: Target } | null = null;
  private praise = 0;

  protected badgeVoice(level: number): string {
    return `ala_badge_${level}`;
  }
  protected idleHintVoice(): string {
    return 'ala_hint';
  }
  protected get waitingForPlayer(): boolean {
    return this.state === 'play' && !this.dragging;
  }
  private get round(): Round {
    return this.rounds[this.roundIx];
  }

  // ------------------------------------------------------------------ rounds
  protected startLevel(level: number): void {
    this.rounds = makeRounds(level);
    this.finishing = false;
    this.startRound(0);
  }

  private startRound(ix: number): void {
    for (const v of this.items) this.removeHit(v.hit);
    for (const t of this.targets) this.removeHit(t.hit);
    this.token++;
    this.roundIx = ix;
    this.selected = null;
    this.dragging = false;
    this.help = null;
    const r = this.round;
    // targets first, so the items (added after) are on top
    if (r.mode === 'clasificar') {
      this.targets = SHELVES.map((s, i) => {
        const t: Target = { i, filled: null, glow: { v: 0 }, hit: this.addHit({ x: CUP.x + 4, y: s.y, w: CUP.w - 8, h: s.h, onDown: () => this.tapTarget(t) }) };
        return t;
      });
    } else {
      this.targets = serieSlots(r.items.length).map((rc, i) => {
        const t: Target = { i, filled: null, glow: { v: 0 }, hit: this.addHit({ ...rc, onDown: () => this.tapTarget(t) }) };
        return t;
      });
    }
    const homes = trayHomes(r.items.length);
    this.items = r.items.map((it, i) => {
      const home = homes[i];
      const v: ItemView = {
        it,
        home,
        pos: { ...home },
        placed: false,
        moving: false,
        pop: { s: 0 },
        shake: { v: 0 },
        hit: this.addHit({ x: home.x, y: home.y, w: ITEM.w, h: ITEM.h, onDown: () => this.grab(v) }),
      };
      this.tweens.after(i * 0.07, () => this.tweens.to(v.pop, { s: 1 }, 0.4, ease.outBack));
      return v;
    });
    audio.sfx('whoosh');
    this.state = 'intro';
    const tk = this.token;
    void this.say(r.intro).then(() => {
      if (tk === this.token && this.state === 'intro') this.state = 'play';
    });
  }

  // ------------------------------------------------------------------ input
  pointerDown(x: number, y: number): void {
    this.downAt = { x, y };
    super.pointerDown(x, y);
  }

  pointerMove(x: number, y: number): boolean {
    const s = this.selected;
    if (s && this.dragging && Math.hypot(x - this.downAt.x, y - this.downAt.y) > DRAG_THRESHOLD) {
      s.pos.x = x - ITEM.w / 2;
      s.pos.y = y - ITEM.h / 2;
    }
    return super.pointerMove(x, y) || !!this.selected;
  }

  pointerUp(x: number, y: number): void {
    const s = this.selected;
    if (!s || !this.dragging) return;
    this.dragging = false;
    if (Math.hypot(x - this.downAt.x, y - this.downAt.y) <= DRAG_THRESHOLD) return; // a tap: stays lifted
    const t = this.targets.find((tg) => this.inside(tg.hit, x, y));
    if (t) this.drop(s, t);
    else this.sendHome(s);
  }

  onBackgroundDown(): void {
    if (this.selected && !this.dragging) this.sendHome(this.selected);
  }

  private canAct(): boolean {
    if (this.finishing || this.leaving || this.state === 'busy') return false;
    if (this.state === 'intro') {
      audio.stopVoice(); // touching the board skips the instruction
      this.state = 'play';
    }
    return true;
  }

  private grab(v: ItemView): void {
    if (v.placed) {
      // a tap on a placed item while another is lifted counts as tapping its place
      const t = this.targets.find((tg) => tg.filled === v || (this.round.mode === 'clasificar' && tg.i === v.it.group));
      if (this.selected && !this.dragging && t) this.tapTarget(t);
      return;
    }
    if (v.moving || !this.canAct()) return;
    this.noteAction();
    if (this.selected && this.selected !== v) this.sendHome(this.selected);
    this.selected = v;
    this.dragging = true;
    this.items = [...this.items.filter((x) => x !== v), v];
    this.removeHit(v.hit);
    this.hits.push(v.hit);
    audio.sfx('pop');
    if (v.it.pick) void audio.say(v.it.pick);
  }

  private tapTarget(t: Target): void {
    if (!this.canAct()) return;
    const s = this.selected;
    if (s && !this.dragging) {
      this.drop(s, t);
      return;
    }
    // nothing lifted: the place just glows (and the instruction is a tap away on the repeat button)
    audio.sfx('click');
    t.glow.v = 1;
    this.tweens.to(t.glow, { v: 0 }, 0.5);
  }

  // ------------------------------------------------------------------ placing
  private correctTarget(v: ItemView): Target {
    return this.round.mode === 'clasificar' ? this.targets[v.it.group!] : this.targets[v.it.rank!];
  }

  private drop(v: ItemView, t: Target): void {
    this.selected = null;
    this.dragging = false;
    if (this.round.mode === 'seriar' && t.filled) {
      // that place is already done: just float back, no error
      this.sendHome(v);
      return;
    }
    if (this.correctTarget(v) !== t) {
      this.wrong(v);
      return;
    }
    this.registerSuccess();
    this.help = null;
    v.placed = true;
    let to: { x: number; y: number };
    if (this.round.mode === 'clasificar') {
      const n = this.items.filter((x) => x.placed && x.it.group === t.i).length - 1;
      to = shelfSlot(t.i, n);
    } else {
      t.filled = v;
      to = { x: t.hit.x, y: t.hit.y };
    }
    v.moving = true;
    this.tweens.to(v.pos, to, 0.3, ease.outBack, () => (v.moving = false));
    audio.sfx('sparkle');
    this.lola.cheer(1);
    this.confetti.push(...makeConfetti(10, to.x + ITEM.w / 2, to.y + ITEM.h / 2));
    t.glow.v = 1;
    this.tweens.to(t.glow, { v: 0 }, 0.7);
    if (!this.items.every((x) => x.placed)) {
      void this.say(`ala_bien_${(this.praise++ % 3) + 1}`);
      return;
    }
    // round solved
    this.state = 'busy';
    const tk = this.token;
    if (this.roundIx + 1 < ROUNDS_PER_LEVEL) {
      void this.say('ala_round_done').then(() => {
        if (tk === this.token && !this.leaving) this.after(300, () => this.startRound(this.roundIx + 1));
      });
    } else this.levelComplete('ala_level_done');
  }

  private wrong(v: ItemView): void {
    audio.sfx('nomatch');
    v.shake.v = 1;
    this.tweens.to(v.shake, { v: 0 }, 0.5);
    this.sendHome(v);
    if (this.registerError() === 1) {
      void this.say(this.round.casi);
    } else {
      this.helpWith(v);
      void this.say('ayuda_visual');
    }
  }

  /** Visual help: the item and its right place pulse until the next correct move. */
  private helpWith(v: ItemView): void {
    this.help = { item: v, target: this.correctTarget(v) };
  }

  protected showVisualHelp(): string {
    const open = this.items.filter((x) => !x.placed);
    if (!open.length) return 'ala_hint';
    // seriation: the leftmost missing place; classification: any item
    const v = this.round.mode === 'seriar' ? open.reduce((a, b) => (a.it.rank! < b.it.rank! ? a : b)) : open[0];
    this.helpWith(v);
    return 'ayuda_visual';
  }

  private sendHome(v: ItemView): void {
    if (this.selected === v) this.selected = null;
    v.moving = true;
    this.tweens.to(v.pos, v.home, 0.4, ease.outQuad, () => (v.moving = false));
  }

  // ------------------------------------------------------------------ loop
  update(dt: number): void {
    super.update(dt);
    for (const v of this.items) {
      v.hit.x = v.pos.x;
      v.hit.y = v.pos.y;
    }
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_cocina', 0, 0, W, H);
    this.drawCupboard(ctx);
    for (const v of this.items) this.drawItemView(ctx, v);
    this.drawHud(ctx);
  }

  private pulse(): number {
    return 0.45 + Math.sin(this.t * 8) * 0.35;
  }

  private drawCupboard(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    // frame
    roundRect(ctx, CUP.x - 4, CUP.y - 4, CUP.w + 8, CUP.h + 8, 16);
    ctx.fillStyle = '#7b4f2c';
    ctx.fill();
    roundRect(ctx, CUP.x + 4, CUP.y + 4, CUP.w - 8, CUP.h - 8, 10);
    ctx.fillStyle = '#f7e3c4';
    ctx.fill();
    const lifted = !!this.selected;
    if (!r) return;
    if (r.mode === 'clasificar') {
      SHELVES.forEach((s, i) => {
        const t = this.targets[i];
        const hot = (lifted && t.hit.hover) || t.glow.v > 0 || this.help?.target === t;
        if (hot) {
          ctx.save();
          ctx.globalAlpha = this.help?.target === t ? this.pulse() : Math.max(0.35, t.glow.v * 0.5);
          roundRect(ctx, CUP.x + 6, s.y, CUP.w - 12, s.h - 4, 8);
          ctx.fillStyle = '#fff59d';
          ctx.fill();
          ctx.restore();
        }
        this.shelfBoard(ctx, CUP.x + 4, s.y + s.h - 4, CUP.w - 8);
        // label zone
        roundRect(ctx, LABEL_X - 28, s.y + 20, 56, s.h - 40, 12);
        ctx.fillStyle = '#fffdf6';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#c9a77c';
        ctx.stroke();
        const g = r.groups[i];
        const cy = s.y + s.h / 2 - 4;
        if ('tone' in g) {
          ctx.beginPath();
          ctx.arc(LABEL_X, cy, 20, 0, Math.PI * 2);
          ctx.fillStyle = COLORS[g.tone];
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0,0,0,.4)';
          ctx.stroke();
        } else {
          const k = g.size === 'chico' ? 0.45 : 0.95;
          drawItem(ctx, { kind: 'frasco', tone: 'morado', w: 40 * k, h: 56 * k }, LABEL_X, cy + 28 * k, 0, '#b8b0c8');
        }
        // dashed guide slots
        if (lifted) {
          ctx.save();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = 'rgba(123,79,44,.35)';
          ctx.lineWidth = 2;
          for (let j = 0; j < 4; j++) {
            const p = shelfSlot(i, j);
            roundRect(ctx, p.x + 4, p.y + 4, ITEM.w - 8, ITEM.h - 8, 10);
            ctx.stroke();
          }
          ctx.restore();
        }
      });
      return;
    }
    // seriation: a decorative top shelf, then the working shelf with slots and the direction cue
    this.shelfBoard(ctx, CUP.x + 4, 112, CUP.w - 8);
    drawDecor(ctx);
    for (const t of this.targets) {
      const { x, y, w, h } = t.hit;
      const hot = (lifted && t.hit.hover && !t.filled) || t.glow.v > 0 || this.help?.target === t;
      if (hot) {
        ctx.save();
        ctx.globalAlpha = this.help?.target === t ? this.pulse() : Math.max(0.4, t.glow.v * 0.6);
        roundRect(ctx, x, y, w, h, 10);
        ctx.fillStyle = '#fff59d';
        ctx.fill();
        ctx.restore();
      }
      if (!t.filled) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 10);
        ctx.strokeStyle = 'rgba(123,79,44,.45)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }
    this.shelfBoard(ctx, CUP.x + 4, SERIE_Y, CUP.w - 8);
    // direction cue: a wedge that grows from left (less) to right (more)
    const first = this.targets[0].hit;
    const last = this.targets[this.targets.length - 1].hit;
    const x0 = first.x + 10;
    const x1 = last.x + last.w - 10;
    const yc = SERIE_Y + 34;
    ctx.beginPath();
    ctx.moveTo(x0, yc);
    ctx.lineTo(x1 - 16, yc - 14);
    ctx.lineTo(x1 - 16, yc - 22);
    ctx.lineTo(x1, yc);
    ctx.lineTo(x1 - 16, yc + 22);
    ctx.lineTo(x1 - 16, yc + 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(224,88,47,.75)';
    ctx.fill();
  }

  private shelfBoard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    ctx.fillStyle = '#b9824d';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(x, y + 10, w, 4);
  }

  private drawItemView(ctx: CanvasRenderingContext2D, v: ItemView): void {
    const lifted = v === this.selected;
    const helped = this.help?.item === v;
    const hover = v.hit.hover && !v.placed && this.state !== 'busy';
    const k = v.pop.s * (1 + (lifted ? 0.1 : 0) + (hover ? 0.05 : 0) - (v.hit.press ?? 0) * 0.08);
    const dx = Math.sin(this.t * 60) * 6 * v.shake.v;
    const bob = lifted && !this.dragging ? Math.sin(this.t * 6) * 3 : 0;
    const cx = v.pos.x + ITEM.w / 2 + dx;
    const by = v.pos.y + ITEM.h - 4 + bob;
    if (helped || lifted) {
      ctx.save();
      ctx.globalAlpha = helped ? this.pulse() : 0.55;
      roundRect(ctx, v.pos.x + dx, v.pos.y + bob, ITEM.w, ITEM.h, 12);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      if (helped) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffc928';
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(k, k);
    drawItem(ctx, v.it, 0, 0, this.t);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ item art (original vector, anchored at bottom-centre)
const INK = 'rgba(43,33,64,.7)';

export function drawItem(ctx: CanvasRenderingContext2D, it: Item, cx: number, by: number, _t: number, flat?: string): void {
  const { w, h } = it;
  const col = flat ?? COLORS[it.tone];
  ctx.save();
  ctx.translate(cx, by);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // floor shadow
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.55, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,.15)';
  ctx.fill();
  switch (it.kind) {
    case 'frasco': {
      const lid = Math.max(6, h * 0.16);
      roundRect(ctx, -w / 2, -h + lid - 2, w, h - lid + 2, Math.min(10, w * 0.25));
      ctx.fillStyle = flat ? col : 'rgba(220,240,255,.85)';
      ctx.fill();
      if (!flat) {
        // jam / content
        roundRect(ctx, -w / 2 + 3, -h * 0.68, w - 6, h * 0.68 - 3, Math.min(8, w * 0.2));
        ctx.fillStyle = col;
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        roundRect(ctx, -w * 0.28, -h * 0.5, w * 0.56, h * 0.22, 4);
        ctx.fill();
      }
      roundRect(ctx, -w / 2, -h + lid - 2, w, h - lid + 2, Math.min(10, w * 0.25));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      roundRect(ctx, -w / 2 - 2, -h, w + 4, lid, 3);
      ctx.fillStyle = flat ? col : shade(col);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'caja': {
      ctx.fillStyle = col;
      ctx.fillRect(-w / 2, -h, w, h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-w / 2, -h, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(-w / 2, -h * 0.62, w, h * 0.2);
      ctx.fillStyle = shade(col);
      ctx.fillRect(-w / 2, -h, w, Math.max(5, h * 0.14));
      ctx.strokeRect(-w / 2, -h, w, Math.max(5, h * 0.14));
      break;
    }
    case 'fruta': {
      const r = w / 2;
      if (it.tone === 'amarillo') {
        // banana
        ctx.beginPath();
        ctx.moveTo(-r, -r * 1.2);
        ctx.quadraticCurveTo(-r * 0.6, -2, r * 0.9, -r * 0.3);
        ctx.quadraticCurveTo(r * 0.2, -r * 0.7, -r * 0.6, -r * 1.4);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        // apple (red) or pear (green)
        // outline first (thick), then fill on top: a single silhouette even for the two-part pear
        const body = (): void => {
          ctx.beginPath();
          if (it.tone === 'verde') {
            ctx.ellipse(0, -r * 0.75, r * 0.85, r * 0.75, 0, 0, Math.PI * 2);
            ctx.moveTo(r * 0.5, -r * 1.5);
            ctx.ellipse(0, -r * 1.5, r * 0.5, r * 0.5, 0, 0, Math.PI * 2);
          } else ctx.arc(0, -r, r * 0.95, 0, Math.PI * 2);
        };
        body();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.stroke();
        body();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#7b4f2c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const top = it.tone === 'verde' ? -r * 2 : -r * 1.9;
        ctx.moveTo(0, top + 2);
        ctx.lineTo(2, top - 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(8, top - 4, 7, 3.5, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#2fb84f';
        ctx.fill();
      }
      break;
    }
    case 'caramelos': {
      // transparent jar: the candies are what matters
      const lid = 9;
      roundRect(ctx, -w / 2, -h + lid - 2, w, h - lid + 2, 10);
      ctx.fillStyle = 'rgba(225,245,255,.7)';
      ctx.fill();
      const cols = ['#ef3b3b', '#2fb84f', '#ff8c1a', '#9b4fd6', '#2f7be8'];
      const pos = [
        [-12, -12],
        [12, -12],
        [0, -30],
        [-12, -48],
        [12, -48],
      ];
      for (let i = 0; i < (it.count ?? 0); i++) {
        ctx.beginPath();
        ctx.arc(pos[i][0], pos[i][1], 9, 0, Math.PI * 2);
        ctx.fillStyle = cols[i];
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(pos[i][0] - 3, pos[i][1] - 3, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fill();
      }
      roundRect(ctx, -w / 2, -h + lid - 2, w, h - lid + 2, 10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      roundRect(ctx, -w / 2 - 2, -h, w + 4, lid, 3);
      ctx.fillStyle = '#2f7be8';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'canasto': {
      // apples piled on top of a basket; more apples = smaller basket
      const n = it.count ?? 0;
      const rows = n <= 2 ? [n] : n === 3 ? [2, 1] : n === 4 ? [3, 1] : [3, 2];
      const ar = 9;
      rows.forEach((cnt, row) => {
        for (let j = 0; j < cnt; j++) {
          const ax = (j - (cnt - 1) / 2) * ar * 1.9;
          const ay = -h - ar * 0.4 - row * ar * 1.6;
          ctx.beginPath();
          ctx.arc(ax, ay, ar, 0, Math.PI * 2);
          ctx.fillStyle = COLORS.rojo;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ax, ay - ar + 1);
          ctx.lineTo(ax + 1, ay - ar - 4);
          ctx.strokeStyle = '#7b4f2c';
          ctx.stroke();
        }
      });
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h);
      ctx.lineTo(w / 2, -h);
      ctx.lineTo(w / 2 - 6, 0);
      ctx.lineTo(-w / 2 + 6, 0);
      ctx.closePath();
      ctx.fillStyle = '#d39a52';
      ctx.fill();
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      for (const yy of [-h * 0.66, -h * 0.33]) {
        ctx.moveTo(-w / 2 + 3, yy);
        ctx.lineTo(w / 2 - 3, yy);
      }
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c * 0.72);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Plates and a teapot on the top shelf of the seriation rounds (decoration only). */
function drawDecor(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  for (const [x, c] of [
    [300, '#7fd0fb'],
    [326, '#ffd23f'],
    [352, '#ef6b4a'],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, 80, 10, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.stroke();
  }
  // teapot
  ctx.beginPath();
  ctx.ellipse(450, 90, 30, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#36b37e';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(478, 86);
  ctx.quadraticCurveTo(496, 80, 500, 66);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(422, 90, 10, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(450, 66, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#1f8a5c';
  ctx.fill();
  // cups
  for (const x of [548, 590]) {
    roundRect(ctx, x - 14, 84, 28, 26, 6);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 16, 96, 6, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();
}
