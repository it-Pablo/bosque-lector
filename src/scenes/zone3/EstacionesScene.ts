import type { Hit } from '../../engine/Scene';
import { audio } from '../../engine/Audio';
import { ease } from '../../engine/Tween';
import { roundRect, PALETTE } from '../../ui/draw';
import { drawSticker } from '../../ui/stickers';
import { SideGameScene } from '../SideGameScene';
import type { ActivityId } from '../../data/activities';
import {
  CLEAN_BTN,
  LAND,
  MAX_PLACED,
  PAGE_BTN,
  PAGE_SIZE,
  PLACED_SIZE,
  SEASONS,
  SEASON_BTNS,
  TRAY,
  TRAY_CELLS,
  TRAY_SIZE,
  type Season,
  type SeasonId,
  type StickerId,
} from '../../data/estaciones';

interface Placed {
  id: StickerId;
  pos: { x: number; y: number };
  pop: { s: number };
  hit: Hit | null;
}

/** what the child is holding: a sticker taken from the tray (new) or one picked up from the landscape */
interface Held {
  p: Placed;
  isNew: boolean;
  from: { x: number; y: number };
}

const DRAG_THRESHOLD = 10;
const IDLE_HINT_MS = 20000;

/**
 * Zona 3 · juego secundario — Escenarios de las estaciones (GAME_DESIGN.md §5.2).
 * Free play: pick a season landscape and decorate it with its stickers (drag, or tap then tap the place).
 * Picking a sticker up makes Lola say its name. No goals, no score.
 */
export class EstacionesScene extends SideGameScene {
  readonly activity: ActivityId = 'z3_estaciones';
  private season: Season = SEASONS[0];
  private page = 0;
  private placed = new Map<SeasonId, Placed[]>();
  private held: Held | null = null;
  private dragging = false;
  private moved = false;
  private downAt = { x: 0, y: 0 };
  private trayHits: Hit[] = [];
  private seasonHits: Hit[] = [];
  private pageHit!: Hit;
  private cleanHit!: Hit;
  private trayPop = [{ s: 1 }, { s: 1 }, { s: 1 }];
  private fade = { v: 1 };
  private idleFor = 0;

  private get list(): Placed[] {
    let l = this.placed.get(this.season.id);
    if (!l) this.placed.set(this.season.id, (l = []));
    return l;
  }

  enter(): void {
    this.addSharedButtons();
    this.addHit({ ...LAND, onDown: () => this.tapLand() });
    this.addHit({ ...TRAY, onDown: () => this.tapTrayBack() });
    TRAY_CELLS.forEach((c, i) => this.trayHits.push(this.addHit({ ...c, onDown: () => this.takeFromTray(i) })));
    this.pageHit = this.addHit({ x: PAGE_BTN.cx - 32, y: PAGE_BTN.cy - 32, w: 64, h: 64, round: true, onDown: () => this.nextPage() });
    SEASON_BTNS.xs.forEach((cx, i) => {
      this.seasonHits.push(this.addHit({ x: cx - 32, y: SEASON_BTNS.cy - 32, w: 64, h: 64, round: true, onDown: () => this.pickSeason(i) }));
    });
    this.cleanHit = this.addHit({ x: CLEAN_BTN.cx - 32, y: CLEAN_BTN.cy - 32, w: 64, h: 64, round: true, onDown: () => this.clean() });
    void this.say('est_intro', `est_${this.season.id}`);
  }

  // ------------------------------------------------------------------ seasons & pages
  private pickSeason(i: number): void {
    if (this.leaving) return;
    this.idleFor = 0;
    this.dropHeld();
    const s = SEASONS[i];
    audio.sfx('whoosh');
    if (s !== this.season) {
      for (const p of this.list) if (p.hit) this.removeHit(p.hit);
      this.season = s;
      for (const p of this.list) if (p.hit) this.hits.push(p.hit);
      this.page = 0;
      this.fade.v = 0;
      this.tweens.to(this.fade, { v: 1 }, 0.5, ease.outQuad);
      this.popTray();
    }
    void this.say(`est_${s.id}`);
  }

  private get pages(): number {
    return Math.ceil(this.season.stickers.length / PAGE_SIZE);
  }

  private pageStickers(): StickerId[] {
    return this.season.stickers.slice(this.page * PAGE_SIZE, this.page * PAGE_SIZE + PAGE_SIZE);
  }

  private nextPage(): void {
    if (this.leaving) return;
    this.idleFor = 0;
    this.dropHeld();
    audio.sfx('whoosh');
    this.page = (this.page + 1) % this.pages;
    this.popTray();
  }

  private popTray(): void {
    this.trayPop.forEach((p, i) => {
      p.s = 0;
      this.tweens.after(i * 0.08, () => this.tweens.to(p, { s: 1 }, 0.35, ease.outBack));
    });
  }

  private clean(): void {
    if (this.leaving) return;
    this.idleFor = 0;
    this.dropHeld();
    const l = this.list;
    if (!l.length) {
      audio.sfx('click');
      return;
    }
    audio.sfx('whoosh');
    for (const p of l) {
      if (p.hit) this.removeHit(p.hit);
      this.tweens.to(p.pop, { s: 0 }, 0.3, ease.outQuad);
    }
    const id = this.season.id;
    const gone = [...l];
    this.after(320, () => this.placed.set(id, (this.placed.get(id) ?? []).filter((p) => !gone.includes(p))));
    void this.say('est_limpiar');
  }

  // ------------------------------------------------------------------ stickers
  private takeFromTray(i: number): void {
    if (this.leaving) return;
    const id = this.pageStickers()[i];
    if (!id) return;
    this.idleFor = 0;
    if (this.held && !this.held.isNew && !this.dragging) {
      // a sticker from the landscape is lifted: tapping the tray takes it off
      this.removeHeld();
      return;
    }
    this.dropHeld();
    const c = TRAY_CELLS[i];
    const p: Placed = { id, pos: { x: c.x + c.w / 2, y: c.y + c.h / 2 }, pop: { s: 1.15 }, hit: null };
    this.tweens.to(p.pop, { s: 1 }, 0.25, ease.outBack);
    this.held = { p, isNew: true, from: { ...p.pos } };
    this.dragging = true;
    this.moved = false;
    audio.sfx('pop');
    void this.say(`est_s_${id}`);
  }

  private pickPlaced(p: Placed): void {
    if (this.leaving) return;
    this.idleFor = 0;
    if (this.held && !this.dragging) {
      // something is lifted: this tap is its new place
      this.putHeld(this.downAt.x, this.downAt.y);
      return;
    }
    this.dropHeld();
    this.held = { p, isNew: false, from: { ...p.pos } };
    this.dragging = true;
    this.moved = false;
    // bring to front
    const l = this.list;
    l.splice(l.indexOf(p), 1);
    l.push(p);
    if (p.hit) {
      this.removeHit(p.hit);
      this.hits.push(p.hit);
    }
    p.pop.s = 1.12;
    this.tweens.to(p.pop, { s: 1 }, 0.25, ease.outBack);
    audio.sfx('pop');
    void this.say(`est_s_${p.id}`);
  }

  private tapLand(): void {
    if (this.leaving) return;
    this.idleFor = 0;
    if (this.held && !this.dragging) this.putHeld(this.downAt.x, this.downAt.y);
    else audio.sfx('click');
  }

  /** Tapping the tray while holding a sticker from the landscape takes it off. */
  private tapTrayBack(): void {
    if (this.held && !this.dragging) this.removeHeld();
    else audio.sfx('click');
  }

  private putHeld(x: number, y: number): void {
    const h = this.held;
    if (!h) return;
    const half = PLACED_SIZE / 2;
    const to = {
      x: Math.min(Math.max(x, LAND.x + half), LAND.x + LAND.w - half),
      y: Math.min(Math.max(y, LAND.y + half), LAND.y + LAND.h - half),
    };
    const p = h.p;
    if (h.isNew) {
      const l = this.list;
      l.push(p);
      p.hit = this.addHit({ x: to.x - half, y: to.y - half, w: PLACED_SIZE, h: PLACED_SIZE, onDown: () => this.pickPlaced(p) });
      if (l.length > MAX_PLACED) {
        const old = l.shift()!;
        if (old.hit) this.removeHit(old.hit);
      }
    }
    this.tweens.to(p.pos, to, 0.2, ease.outQuad);
    p.pop.s = 1.15;
    this.tweens.to(p.pop, { s: 1 }, 0.3, ease.outBack);
    audio.sfx('sparkle');
    this.held = null;
    this.dragging = false;
  }

  private removeHeld(): void {
    const h = this.held;
    if (!h) return;
    this.held = null;
    this.dragging = false;
    audio.sfx('whoosh');
    if (h.isNew) return;
    const l = this.list;
    const i = l.indexOf(h.p);
    if (i >= 0) l.splice(i, 1);
    if (h.p.hit) this.removeHit(h.p.hit);
  }

  /** Cancel a lifted sticker: a new one just disappears, a placed one stays where it was. */
  private dropHeld(): void {
    const h = this.held;
    if (!h) return;
    this.held = null;
    this.dragging = false;
    if (!h.isNew) this.tweens.to(h.p.pos, h.from, 0.25, ease.outQuad);
  }

  // ------------------------------------------------------------------ pointer
  pointerDown(x: number, y: number): void {
    this.downAt = { x, y };
    super.pointerDown(x, y);
  }

  pointerMove(x: number, y: number): boolean {
    const h = this.held;
    if (h && this.dragging && Math.hypot(x - this.downAt.x, y - this.downAt.y) > DRAG_THRESHOLD) {
      this.moved = true;
      h.p.pos.x = x;
      h.p.pos.y = y;
    }
    return super.pointerMove(x, y) || !!this.held;
  }

  pointerUp(x: number, y: number): void {
    const h = this.held;
    if (!h || !this.dragging) return;
    this.dragging = false;
    if (!this.moved) return; // a tap: it stays lifted until the next tap
    if (this.inRect(LAND, x, y)) this.putHeld(x, y);
    else if (this.inRect(TRAY, x, y)) this.removeHeld();
    else this.dropHeld();
  }

  onBackgroundDown(): void {
    this.dropHeld();
  }

  private inRect(r: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  // ------------------------------------------------------------------ loop
  update(dt: number): void {
    for (const p of this.list) {
      if (!p.hit) continue;
      p.hit.x = p.pos.x - PLACED_SIZE / 2;
      p.hit.y = p.pos.y - PLACED_SIZE / 2;
    }
    if (!this.list.length && !this.held && !audio.speaking) {
      this.idleFor += dt * 1000;
      if (this.idleFor > IDLE_HINT_MS) {
        this.idleFor = 0;
        void audio.say('est_hint');
      }
    } else this.idleFor = 0;
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = this.season.color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, 640, 480);
    ctx.globalAlpha = 1;
    // landscape in a wooden frame
    roundRect(ctx, LAND.x - 6, LAND.y - 6, LAND.w + 12, LAND.h + 12, 16);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fill();
    ctx.save();
    roundRect(ctx, LAND.x, LAND.y, LAND.w, LAND.h, 12);
    ctx.clip();
    ctx.translate(LAND.x, LAND.y);
    drawLandscape(ctx, this.season.id, LAND.w, LAND.h, this.t);
    ctx.restore();
    if (this.fade.v < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - this.fade.v;
      roundRect(ctx, LAND.x, LAND.y, LAND.w, LAND.h, 12);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();
    }
    for (const p of this.list) if (p !== this.held?.p) this.drawPlaced(ctx, p);
    this.drawTray(ctx);
    this.drawSeasonButtons(ctx);
    this.drawCleanButton(ctx);
    this.drawSharedButtons(ctx);
    if (this.held) this.drawPlaced(ctx, this.held.p, true);
  }

  private drawPlaced(ctx: CanvasRenderingContext2D, p: Placed, lifted = false): void {
    const hover = p.hit?.hover && !this.held ? 0.05 : 0;
    const bob = lifted && !this.dragging ? Math.sin(this.t * 6) * 3 : 0;
    const k = p.pop.s * (1 + hover + (lifted ? 0.08 : 0));
    if (k <= 0.01) return;
    if (lifted) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y + bob, PLACED_SIZE * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.restore();
    }
    drawSticker(ctx, p.id, p.pos.x, p.pos.y + bob, PLACED_SIZE * k, this.t);
  }

  private drawTray(ctx: CanvasRenderingContext2D): void {
    roundRect(ctx, TRAY.x, TRAY.y, TRAY.w, TRAY.h, 16);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = this.season.color;
    ctx.stroke();
    const ids = this.pageStickers();
    TRAY_CELLS.forEach((c, i) => {
      const id = ids[i];
      if (!id) return;
      const h = this.trayHits[i];
      const k = this.trayPop[i].s * (1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.1);
      roundRect(ctx, c.x, c.y, c.w, c.h, 14);
      ctx.fillStyle = h.hover ? '#fff3c4' : '#fff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(0,0,0,.12)';
      ctx.stroke();
      if (k > 0.01) drawSticker(ctx, id, c.x + c.w / 2, c.y + c.h / 2, TRAY_SIZE * k, this.t);
    });
    // "more stickers": page dots + arrow button
    const h = this.pageHit;
    const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
    ctx.save();
    ctx.translate(PAGE_BTN.cx, PAGE_BTN.cy);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 0, PAGE_BTN.r, 0, Math.PI * 2);
    ctx.fillStyle = this.season.color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(10, 0);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < this.pages; i++) {
      ctx.beginPath();
      ctx.arc(PAGE_BTN.cx - 6 + i * 12 - ((this.pages - 2) * 12) / 2, 334 - 4, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i === this.page ? this.season.color : 'rgba(0,0,0,.18)';
      ctx.fill();
    }
  }

  private drawSeasonButtons(ctx: CanvasRenderingContext2D): void {
    SEASONS.forEach((s, i) => {
      const h = this.seasonHits[i];
      const cur = s === this.season;
      const cx = SEASON_BTNS.xs[i];
      const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12 + (cur ? 0.06 : 0);
      ctx.save();
      ctx.translate(cx, SEASON_BTNS.cy);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.arc(0, 4, SEASON_BTNS.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, SEASON_BTNS.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = cur ? 7 : 4;
      ctx.strokeStyle = cur ? s.color : 'rgba(255,255,255,.9)';
      ctx.stroke();
      const icon: StickerId = s.id === 'verano' ? 'sol' : s.id === 'otono' ? 'hoja' : s.id === 'invierno' ? 'copo' : 'flor';
      drawSticker(ctx, icon, 0, 0, 44, 0);
      ctx.restore();
    });
  }

  private drawCleanButton(ctx: CanvasRenderingContext2D): void {
    const h = this.cleanHit;
    const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
    ctx.save();
    ctx.translate(CLEAN_BTN.cx, CLEAN_BTN.cy);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 4, CLEAN_BTN.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, CLEAN_BTN.r, 0, Math.PI * 2);
    ctx.fillStyle = '#e0582f';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    // broom
    ctx.rotate(0.5);
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(8, 2);
    ctx.lineTo(12, 18);
    ctx.lineTo(-12, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ landscapes (same river spot, 4 seasons)
function drawLandscape(ctx: CanvasRenderingContext2D, s: SeasonId, w: number, h: number, t: number): void {
  const sky: Record<SeasonId, [string, string]> = {
    verano: ['#46b4f0', '#bfeaff'],
    otono: ['#f3c98b', '#fde9c8'],
    invierno: ['#9fb4cc', '#e4edf6'],
    primavera: ['#7fd0fb', '#e3f7ff'],
  };
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sky[s][0]);
  g.addColorStop(0.6, sky[s][1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // far hills
  const hill = { verano: '#6fc25a', otono: '#c9a04a', invierno: '#eef4fa', primavera: '#8fd673' }[s];
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.bezierCurveTo(90, 150, 200, 170, 260, 196);
  ctx.bezierCurveTo(330, 160, 430, 150, w, 190);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
  // ground
  const ground = { verano: '#5cb84a', otono: '#b98a3e', invierno: '#ffffff', primavera: '#74cc5e' }[s];
  ctx.fillStyle = ground;
  ctx.fillRect(0, 226, w, h - 226);
  if (s === 'invierno') {
    ctx.fillStyle = '#dfe9f3';
    for (const [x, y, rx] of [
      [80, 330, 60],
      [380, 350, 80],
      [240, 372, 50],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // river (frozen in winter)
  ctx.beginPath();
  ctx.moveTo(0, 262);
  ctx.bezierCurveTo(140, 240, 300, 300, w, 268);
  ctx.lineTo(w, 312);
  ctx.bezierCurveTo(300, 344, 140, 286, 0, 306);
  ctx.closePath();
  ctx.fillStyle = s === 'invierno' ? '#cfe7f7' : '#3fa9e0';
  ctx.fill();
  ctx.strokeStyle = s === 'invierno' ? '#a9cde6' : '#2f8fc6';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (s !== 'invierno') {
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 3;
    for (const [x, y] of [
      [60, 284],
      [200, 282],
      [340, 300],
      [440, 290],
    ]) {
      const d = Math.sin(t * 2 + x) * 6;
      ctx.beginPath();
      ctx.moveTo(x + d, y);
      ctx.quadraticCurveTo(x + 12 + d, y - 5, x + 24 + d, y);
      ctx.stroke();
    }
  }
  // trees
  for (const [x, y, k] of [
    [70, 236, 1],
    [418, 232, 1.15],
    [300, 216, 0.7],
  ] as const) drawTree(ctx, s, x, y, k);
  // seasonal ground details
  if (s === 'otono') {
    const cols = ['#e0582f', '#f08a24', '#d9a326'];
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.ellipse(20 + i * 34, 340 + ((i * 37) % 40), 7, 4, i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (s === 'primavera') {
    const cols = ['#ff7aa8', '#ffd23f', '#fff', '#b07cf0'];
    for (let i = 0; i < 12; i++) {
      const x = 24 + i * 40;
      const y = 336 + ((i * 29) % 42);
      ctx.fillStyle = cols[i % 4];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (s === 'verano') {
    ctx.strokeStyle = '#3f9b3a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const x = 14 + i * 31;
      const y = 350 + ((i * 23) % 30);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y - 10);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y - 10);
      ctx.stroke();
    }
  }
}

function drawTree(ctx: CanvasRenderingContext2D, s: SeasonId, x: number, y: number, k: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-6, -70);
  ctx.lineTo(6, -70);
  ctx.lineTo(9, 0);
  ctx.closePath();
  ctx.fill();
  if (s === 'invierno') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    for (const [x1, y1, x2, y2] of [
      [0, -60, -34, -96],
      [0, -66, 30, -104],
      [0, -70, 0, -116],
      [-18, -80, -36, -76],
      [14, -84, 38, -80],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    for (const [x1, y1, x2, y2] of [
      [-12, -74, -32, -96],
      [10, -80, 28, -102],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 3);
      ctx.lineTo(x2, y2 - 3);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const crown = { verano: ['#2f9a4a', '#3fae55'], otono: ['#e0582f', '#f0902f'], primavera: ['#5fc066', '#7fd27a'] }[s];
  for (const [cx, cy, r, c] of [
    [0, -100, 40, 0],
    [-28, -78, 28, 1],
    [28, -80, 30, 1],
    [0, -70, 26, 0],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = crown[c];
    ctx.fill();
  }
  if (s === 'primavera') {
    ctx.fillStyle = '#ffb3cf';
    for (const [bx, by] of [
      [-20, -104],
      [14, -118],
      [26, -86],
      [-32, -76],
      [4, -84],
      [-6, -128],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (s === 'verano') {
    ctx.fillStyle = '#ef3b3b';
    for (const [bx, by] of [
      [-18, -96],
      [16, -108],
      [24, -78],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
