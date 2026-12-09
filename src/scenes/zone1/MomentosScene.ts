import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, star, text, PALETTE, makeConfetti, updateConfetti, drawConfetti, type Confetto } from '../../ui/draw';
import { Lola } from '../../ui/Lola';
import { SideGameScene } from '../SideGameScene';
import { BATCH, CARD, DAY_BATCHES, MOMENTS, MOMENT_LABEL, PANEL, PLACED_SCALE, ROUTINES, slotPos, TRAY, type MomentId, type Routine, type RoutineId } from '../../data/momentos';
import type { ActivityId } from '../../data/activities';
import { shuffle } from '../../data/memotest';

interface Sticker {
  r: Routine;
  home: { x: number; y: number };
  pos: { x: number; y: number };
  placed: MomentId | null;
  moving: boolean;
  pop: { s: number };
  /** 1 in the tray, PLACED_SCALE inside a panel */
  size: { k: number };
  hit: Hit;
}

const IDLE_HINT_MS = 20000;
const DRAG_THRESHOLD = 10;

/**
 * Zona 1 · juego secundario — Mañana, tarde y noche (GAME_DESIGN.md §3.2).
 * Free, reflective play: no score, no badges. Drag a routine (or tap it, then tap a panel) to a moment of the day.
 */
export class MomentosScene extends SideGameScene {
  readonly activity: ActivityId = 'z1_momentos';
  private stickers: Sticker[] = [];
  private panels: { m: MomentId; hit: Hit; glow: { v: number } }[] = [];
  private selected: Sticker | null = null;
  private dragging = false;
  private downAt = { x: 0, y: 0 };
  private lola = new Lola(566, 398, 66);
  private again!: Hit;
  private againPulse = 0;
  private complete = false;
  private idleFor = 0;
  private confetti: Confetto[] = [];
  /** the routines of today, in the order they are dealt (DAY_BATCHES × BATCH) */
  private day: Routine[] = [];
  private batch = 0;
  private dayToken = 0;

  enter(): void {
    this.addSharedButtons();
    MOMENTS.forEach((m, p) => {
      const glow = { v: 0 };
      const hit = this.addHit({ x: PANEL.xs[p], y: PANEL.y, w: PANEL.w, h: PANEL.h, onDown: () => this.tapPanel(m) });
      this.panels.push({ m, hit, glow });
    });
    this.again = this.addHit({ x: 330 - 34, y: 442 - 34, w: 68, h: 68, round: true, onDown: () => this.newDay(true) });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 80, onDown: () => this.repeat() });
    this.newDay(false);
  }

  // ------------------------------------------------------------------ setup
  private newDay(byPlayer: boolean): void {
    for (const s of this.stickers) this.removeHit(s.hit);
    this.selected = null;
    this.dragging = false;
    this.complete = false;
    this.idleFor = 0;
    this.dayToken++;
    this.stickers = [];
    this.day = shuffle(ROUTINES).slice(0, BATCH * DAY_BATCHES);
    this.batch = 0;
    this.dealBatch();
    if (byPlayer) audio.sfx('whoosh');
    void this.say(byPlayer ? 'mtn_intro_short' : 'mtn_intro');
  }

  /** Put the next BATCH routines of the day in the tray (cards already placed stay in their panels). */
  private dealBatch(): void {
    const batch = this.day.slice(this.batch * BATCH, (this.batch + 1) * BATCH);
    batch.forEach((r, i) => {
      const home = { x: TRAY.x, y: TRAY.ys[i] };
      const s: Sticker = {
        r,
        home,
        pos: { ...home },
        placed: null,
        moving: false,
        pop: { s: 0 },
        size: { k: 1 },
        hit: this.addHit({ x: home.x, y: home.y, w: CARD.w, h: CARD.h, onDown: () => this.grab(s) }),
      };
      this.stickers.push(s);
      this.tweens.after(i * 0.08, () => this.tweens.to(s.pop, { s: 1 }, 0.4, ease.outBack));
    });
  }

  // ------------------------------------------------------------------ input
  pointerDown(x: number, y: number): void {
    this.downAt = { x, y };
    super.pointerDown(x, y);
  }

  pointerMove(x: number, y: number): boolean {
    const s = this.selected;
    if (s && this.dragging) {
      if (Math.hypot(x - this.downAt.x, y - this.downAt.y) > DRAG_THRESHOLD) {
        s.pos.x = x - CARD.w / 2;
        s.pos.y = y - CARD.h / 2;
      }
    }
    const hot = super.pointerMove(x, y);
    return hot || !!this.selected;
  }

  pointerUp(x: number, y: number): void {
    const s = this.selected;
    if (!s || !this.dragging) return;
    this.dragging = false;
    const moved = Math.hypot(x - this.downAt.x, y - this.downAt.y) > DRAG_THRESHOLD;
    if (!moved) return; // a tap: the sticker stays lifted; the next tap on a panel places it
    const p = this.panelAt(x, y);
    if (p) this.drop(s, p);
    else this.sendHome(s);
  }

  onBackgroundDown(): void {
    // tapping outside puts a lifted sticker back in the tray
    if (this.selected && !this.dragging) this.sendHome(this.selected);
  }

  private panelAt(x: number, y: number): MomentId | null {
    for (const p of this.panels) if (x >= p.hit.x && x <= p.hit.x + p.hit.w && y >= p.hit.y && y <= p.hit.y + p.hit.h) return p.m;
    return null;
  }

  private grab(s: Sticker): void {
    this.idleFor = 0;
    if (s.moving) return;
    if (s.placed && this.selected && !this.dragging) {
      // tapping a sticker already in a panel counts as tapping that panel
      this.drop(this.selected, s.placed);
      return;
    }
    if (s.placed) {
      // placed stickers just tell what they are
      audio.sfx('click');
      void audio.say(`act_${s.r.id}`);
      return;
    }
    if (this.selected && this.selected !== s) this.sendHome(this.selected);
    this.selected = s;
    this.dragging = true;
    // bring to front (drawn last, hit-tested first)
    this.stickers = [...this.stickers.filter((x) => x !== s), s];
    this.removeHit(s.hit);
    this.hits.push(s.hit);
    audio.sfx('pop');
    void audio.say(`act_${s.r.id}`);
  }

  private tapPanel(m: MomentId): void {
    this.idleFor = 0;
    const s = this.selected;
    if (s && !this.dragging) {
      this.drop(s, m);
      return;
    }
    audio.sfx('click');
    const p = this.panels.find((x) => x.m === m)!;
    p.glow.v = 1;
    this.tweens.to(p.glow, { v: 0 }, 0.6);
    void audio.say(`mtn_${m}`);
  }

  // ------------------------------------------------------------------ placing
  private drop(s: Sticker, m: MomentId): void {
    this.selected = null;
    this.dragging = false;
    const p = MOMENTS.indexOf(m);
    if (!s.r.fits.includes(m)) {
      // no error sound, no counter: Lola reflects and the sticker floats back to the tray
      this.sendHome(s);
      void this.say(`no_${s.r.id}`);
      return;
    }
    const slot = this.stickers.filter((x) => x.placed === m).length;
    s.placed = m;
    const to = slotPos(p, slot);
    s.moving = true;
    this.tweens.to(s.pos, { x: to.x, y: to.y }, 0.35, ease.outBack, () => (s.moving = false));
    this.tweens.to(s.size, { k: PLACED_SCALE }, 0.35, ease.outQuad);
    audio.sfx('sparkle');
    this.lola.cheer(1.2);
    this.confetti.push(...makeConfetti(10, to.x + CARD.w / 2, to.y + CARD.h / 2));
    const panel = this.panels[p];
    panel.glow.v = 1;
    this.tweens.to(panel.glow, { v: 0 }, 0.8);
    const okLine = this.say(`ok_${s.r.id}_${m}`);
    if (!this.stickers.every((x) => x.placed)) return;
    const token = this.dayToken;
    if (this.batch + 1 < DAY_BATCHES) {
      // the tray is empty: three new cards come in
      this.batch++;
      void okLine.then(() => {
        if (this.leaving || token !== this.dayToken) return;
        audio.sfx('whoosh');
        this.dealBatch();
        void this.say('mtn_tanda');
      });
      return;
    }
    this.complete = true;
    void okLine.then(() => {
      if (this.leaving || token !== this.dayToken) return;
      audio.sfx('tada');
      this.lola.cheer(3);
      this.confetti.push(...makeConfetti(80, W / 2, 150));
      void this.say('mtn_done', 'mtn_again');
    });
  }

  private sendHome(s: Sticker): void {
    if (this.selected === s) this.selected = null;
    s.moving = true;
    this.tweens.to(s.pos, { x: s.home.x, y: s.home.y }, 0.45, ease.outQuad, () => (s.moving = false));
    this.tweens.to(s.size, { k: 1 }, 0.3, ease.outQuad);
  }

  // ------------------------------------------------------------------ loop
  update(dt: number): void {
    this.lola.update(dt);
    this.confetti = updateConfetti(this.confetti, dt);
    for (const s of this.stickers) {
      s.hit.x = s.pos.x;
      s.hit.y = s.pos.y;
      s.hit.w = CARD.w * s.size.k;
      s.hit.h = CARD.h * s.size.k;
    }
    this.againPulse = this.complete ? Math.sin(this.t * 5) * 0.08 : 0;
    if (!this.complete && !audio.speaking && !this.dragging) {
      this.idleFor += dt * 1000;
      if (this.idleFor > IDLE_HINT_MS) {
        this.idleFor = 0;
        void this.say('mtn_hint');
      }
    }
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    MOMENTS.forEach((m, i) => this.drawPanel(ctx, m, i));
    // tray
    const box = TRAY.box;
    roundRect(ctx, box.x, box.y, box.w, box.h, 16);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fill();
    for (const ty of TRAY.ys) {
      roundRect(ctx, TRAY.x + 4, ty + 4, CARD.w - 8, CARD.h - 8, 12);
      ctx.strokeStyle = 'rgba(123,79,44,.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const s of this.stickers) this.drawSticker(ctx, s);
    // bottom bar: exit, repeat, "otro día" (sun), Lola
    this.drawSharedButtons(ctx);
    const a = this.again;
    const k = 1 + (a.hover ? 0.06 : 0) - (a.press ?? 0) * 0.12 + this.againPulse;
    ctx.save();
    ctx.translate(330, 442);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 4, 30, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.green;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    drawSun(ctx, 0, 0, 11, '#ffe14a');
    ctx.restore();
    this.lola.draw(ctx, this.t);
    drawConfetti(ctx, this.confetti);
  }

  private drawPanel(ctx: CanvasRenderingContext2D, m: MomentId, i: number): void {
    const x = PANEL.xs[i];
    const { y, w, h } = PANEL;
    const panel = this.panels[i];
    const target = !!this.selected;
    ctx.save();
    roundRect(ctx, x, y, w, h, 20);
    ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (m === 'manana') {
      g.addColorStop(0, '#ffd9e8');
      g.addColorStop(1, '#ffeeb0');
    } else if (m === 'tarde') {
      g.addColorStop(0, '#6cc8ff');
      g.addColorStop(1, '#c9ecff');
    } else {
      g.addColorStop(0, '#1b2559');
      g.addColorStop(1, '#3a3f8f');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // scenery
    if (m === 'manana') {
      drawSun(ctx, x + w - 34, y + h - 18, 24, '#ffb43a');
      ctx.fillStyle = '#9ad97a';
      ctx.fillRect(x, y + h - 14, w, 14);
    } else if (m === 'tarde') {
      drawSun(ctx, x + w - 28, y + 26, 14, '#ffd23f');
      ctx.fillStyle = '#7cc96a';
      ctx.fillRect(x, y + h - 14, w, 14);
    } else {
      ctx.beginPath();
      ctx.arc(x + w - 28, y + 26, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#f4f1c9';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + w - 22, y + 21, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#1d285e';
      ctx.fill();
      for (const [sx, sy] of [
        [14, 60],
        [80, 44],
        [150, 120],
        [40, 370],
        [140, 330],
        [84, 210],
      ])
        star(ctx, x + sx, y + sy, 5 + Math.sin(this.t * 3 + sx) * 1.2, 2.2, '#fff7b0');
      ctx.fillStyle = '#2c5a3c';
      ctx.fillRect(x, y + h - 14, w, 14);
    }
    ctx.restore();
    // frame + title
    roundRect(ctx, x, y, w, h, 20);
    ctx.lineWidth = target ? 6 : 4;
    ctx.strokeStyle = panel.hit.hover && target ? PALETTE.orange : target ? '#fff59d' : '#fff';
    ctx.stroke();
    if (panel.glow.v > 0) {
      ctx.save();
      ctx.globalAlpha = panel.glow.v * 0.35;
      roundRect(ctx, x, y, w, h, 20);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.restore();
    }
    text(ctx, MOMENT_LABEL[m], x + 62, y + 28, 24, '#fff', 'center', m === 'noche' ? '#0c1238' : '#7b4f2c');
  }

  private drawSticker(ctx: CanvasRenderingContext2D, s: Sticker): void {
    const lifted = s === this.selected;
    const k = s.size.k * s.pop.s * (1 + (lifted ? 0.1 : 0) + (s.hit.hover && !s.placed ? 0.05 : 0) - (s.hit.press ?? 0) * 0.08);
    const cx = s.pos.x + (CARD.w * s.size.k) / 2;
    const cy = s.pos.y + (CARD.h * s.size.k) / 2 + (lifted && !this.dragging ? Math.sin(this.t * 6) * 3 : 0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    roundRect(ctx, -CARD.w / 2 + 2, -CARD.h / 2 + (lifted ? 8 : 4), CARD.w, CARD.h, 12);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fill();
    roundRect(ctx, -CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 12);
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.lineWidth = lifted ? 5 : 3;
    ctx.strokeStyle = lifted ? PALETTE.orange : '#c9a77c';
    ctx.stroke();
    drawRoutine(ctx, s.r.id, 0, -12, 1.35);
    text(ctx, s.r.label, 0, CARD.h / 2 - 15, s.r.label.length > 9 ? 13 : 16, PALETTE.ink, 'center', '');
    ctx.restore();
  }
}

// ------------------------------------------------------------------ pictograms (original, ~56 px)
function drawSun(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 1.3);
    ctx.lineTo(cx + Math.cos(a) * r * 1.7, cy + Math.sin(a) * r * 1.7);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawRoutine(ctx: CanvasRenderingContext2D, id: RoutineId, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ink = 'rgba(43,33,64,.75)';
  switch (id) {
    case 'desayunar': {
      // mug with steam + toast
      roundRect(ctx, -24, -6, 24, 26, 5);
      ctx.fillStyle = '#ef6b4a';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2, 7, 7, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(140,140,140,.8)';
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.quadraticCurveTo(-20, -16, -16, -22);
      ctx.moveTo(-8, -10);
      ctx.quadraticCurveTo(-12, -16, -8, -22);
      ctx.stroke();
      roundRect(ctx, 6, -14, 22, 26, 8);
      ctx.fillStyle = '#e8b56a';
      ctx.fill();
      ctx.strokeStyle = '#a8742f';
      ctx.stroke();
      roundRect(ctx, 10, -10, 14, 18, 5);
      ctx.fillStyle = '#f7dca5';
      ctx.fill();
      break;
    }
    case 'despertarse': {
      // alarm clock with bells
      ctx.fillStyle = '#ef6b4a';
      for (const bx of [-14, 14]) {
        ctx.beginPath();
        ctx.arc(bx, -20, 8, Math.PI, 0);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 2, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#ef6b4a';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -9);
      ctx.moveTo(0, 2);
      ctx.lineTo(8, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, 22);
      ctx.lineTo(-18, 28);
      ctx.moveTo(14, 22);
      ctx.lineTo(18, 28);
      ctx.stroke();
      break;
    }
    case 'pileta': {
      // pool with ladder and waves
      roundRect(ctx, -28, -6, 56, 30, 6);
      ctx.fillStyle = '#7fd0fb';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const wy of [4, 14]) {
        ctx.moveTo(-22, wy);
        ctx.quadraticCurveTo(-15, wy - 5, -8, wy);
        ctx.quadraticCurveTo(-1, wy + 5, 6, wy);
        ctx.quadraticCurveTo(13, wy - 5, 20, wy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#8c8c8c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, 2);
      ctx.lineTo(14, -22);
      ctx.quadraticCurveTo(14, -28, 20, -28);
      ctx.moveTo(24, 2);
      ctx.lineTo(24, -22);
      ctx.moveTo(14, -12);
      ctx.lineTo(24, -12);
      ctx.stroke();
      break;
    }
    case 'pijama': {
      // pajama shirt with a moon
      ctx.beginPath();
      ctx.moveTo(-10, -22);
      ctx.lineTo(-28, -12);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-16, -3);
      ctx.lineTo(-16, 24);
      ctx.lineTo(16, 24);
      ctx.lineTo(16, -3);
      ctx.lineTo(22, 0);
      ctx.lineTo(28, -12);
      ctx.lineTo(10, -22);
      ctx.quadraticCurveTo(0, -14, -10, -22);
      ctx.closePath();
      ctx.fillStyle = '#9fc8ff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 6, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe14a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4, 3, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#9fc8ff';
      ctx.fill();
      break;
    }
    case 'estrellas': {
      // window to the night sky
      roundRect(ctx, -26, -24, 52, 48, 8);
      ctx.fillStyle = '#1b2559';
      ctx.fill();
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 4;
      ctx.stroke();
      star(ctx, -10, -8, 8, 3.5, '#ffe14a');
      star(ctx, 12, 8, 6, 2.6, '#ffe14a');
      star(ctx, 10, -14, 4, 1.8, '#fff7b0');
      star(ctx, -12, 14, 4, 1.8, '#fff7b0');
      break;
    }
    case 'colegio': {
      // backpack
      roundRect(ctx, -18, -20, 36, 42, 10);
      ctx.fillStyle = '#2f7be8';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -20, 8, Math.PI, 0);
      ctx.stroke();
      roundRect(ctx, -11, 2, 22, 14, 5);
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'plaza': {
      // swing
      ctx.strokeStyle = '#d0472f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-26, 24);
      ctx.lineTo(-18, -22);
      ctx.lineTo(18, -22);
      ctx.lineTo(26, 24);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.lineTo(-8, 8);
      ctx.moveTo(8, -22);
      ctx.lineTo(8, 8);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-12, 8, 24, 6);
      ctx.fillStyle = '#4fb365';
      ctx.fillRect(-30, 22, 60, 5);
      break;
    }
    case 'merendar': {
      // glass of milk + cookie
      ctx.beginPath();
      ctx.moveTo(-24, -18);
      ctx.lineTo(-4, -18);
      ctx.lineTo(-7, 20);
      ctx.lineTo(-21, 20);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, 6, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#d99a52';
      ctx.fill();
      ctx.strokeStyle = '#a8742f';
      ctx.stroke();
      ctx.fillStyle = '#5a3a1f';
      for (const [dx, dy] of [
        [10, 1],
        [18, 4],
        [12, 11],
        [19, 12],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'banarse': {
      // bathtub + bubbles
      roundRect(ctx, -28, -2, 56, 22, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(-20, 20);
      ctx.lineTo(-22, 26);
      ctx.moveTo(20, 20);
      ctx.lineTo(22, 26);
      ctx.stroke();
      ctx.fillStyle = '#bfeaff';
      for (const [bx, by, br] of [
        [-14, -8, 7],
        [-2, -12, 9],
        [12, -7, 7],
        [6, -22, 5],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(47,123,232,.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }
    case 'cenar': {
      // plate with food, fork and knife
      ctx.beginPath();
      ctx.arc(0, 2, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#f0a04b';
      ctx.fill();
      ctx.fillStyle = '#4fb365';
      ctx.beginPath();
      ctx.arc(-4, -1, 4, 0, Math.PI * 2);
      ctx.arc(5, 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8c8c8c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-28, -16);
      ctx.lineTo(-28, 22);
      ctx.moveTo(28, -16);
      ctx.lineTo(28, 22);
      ctx.stroke();
      break;
    }
    case 'dormir': {
      // bed with pillow and "z z"
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(-28, -8, 6, 32);
      roundRect(ctx, -24, 4, 52, 14, 4);
      ctx.fillStyle = '#9b4fd6';
      ctx.fill();
      roundRect(ctx, -22, -4, 16, 10, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(-28, 18, 58, 5);
      text(ctx, 'z', 8, -14, 14, '#2f7be8', 'center', '');
      text(ctx, 'z', 20, -24, 11, '#2f7be8', 'center', '');
      break;
    }
    case 'dientes': {
      // toothbrush with paste + tooth
      ctx.save();
      ctx.rotate(-0.5);
      roundRect(ctx, -26, -3, 44, 7, 3);
      ctx.fillStyle = '#21b5a6';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, -11, 12, 8);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(8, -11, 12, 8);
      ctx.fillStyle = '#7fd0fb';
      ctx.beginPath();
      ctx.arc(14, -14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.quadraticCurveTo(8, -2, 18, -2);
      ctx.quadraticCurveTo(28, -2, 28, 8);
      ctx.lineTo(25, 24);
      ctx.lineTo(21, 14);
      ctx.lineTo(15, 14);
      ctx.lineTo(11, 24);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
