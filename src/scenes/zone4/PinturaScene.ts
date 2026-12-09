import type { Hit } from '../../engine/Scene';
import { audio } from '../../engine/Audio';
import { ease } from '../../engine/Tween';
import { roundRect, PALETTE } from '../../ui/draw';
import { SideGameScene } from '../SideGameScene';
import type { ActivityId } from '../../data/activities';
import { LAMINAS, NAV, PAGE, PAINTS, PALETTE_AT, type Lamina } from '../../data/laminas';

interface Fill {
  color: string;
  /** colour under the new one while the fill spreads */
  prev: string;
  /** 0..1 spread of the new colour from the tap point */
  grow: { v: number };
  at: { x: number; y: number };
}

const IDLE_HINT_MS = 20000;
const OUTLINE = '#2b2140';
/** hit-testing only needs a context, any size */
const probe = document.createElement('canvas').getContext('2d')!;

/**
 * Zona 4 · juego secundario — Libro para pintar (GAME_DESIGN.md §6.2).
 * One tool only: the paint bucket. Pick a colour (Lola names it), tap a closed region to fill it.
 * The drawings are vector regions, so fills are crisp at any scale and never leak.
 */
export class PinturaScene extends SideGameScene {
  readonly activity: ActivityId = 'z4_pintura';
  private page = 0;
  private paint = 0;
  /** fills per drawing, kept while the visit lasts */
  private fills = new Map<string, (Fill | null)[]>();
  private paintHits: Hit[] = [];
  private prevHit!: Hit;
  private nextHit!: Hit;
  private clearHit!: Hit;
  private pagePop = { s: 1 };
  private paintPop = PAINTS.map(() => ({ s: 1 }));
  private idleFor = 0;
  private painted = false;

  private get lamina(): Lamina {
    return LAMINAS[this.page];
  }
  private get pageFills(): (Fill | null)[] {
    let f = this.fills.get(this.lamina.id);
    if (!f) this.fills.set(this.lamina.id, (f = this.lamina.regions.map(() => null)));
    return f;
  }

  enter(): void {
    this.addSharedButtons();
    this.addHit({ ...PAGE, onDown: () => this.tapPage() });
    PAINTS.forEach((_, i) => {
      const { x, y } = this.paintPos(i);
      this.paintHits.push(this.addHit({ x, y, w: PALETTE_AT.size, h: PALETTE_AT.size, round: true, onDown: () => this.pickPaint(i) }));
    });
    const btn = (p: { cx: number; cy: number }, fn: () => void): Hit => this.addHit({ x: p.cx - 32, y: p.cy - 32, w: 64, h: 64, round: true, onDown: fn });
    this.prevHit = btn(NAV.prev, () => this.turn(-1));
    this.nextHit = btn(NAV.next, () => this.turn(1));
    this.clearHit = btn(NAV.clear, () => this.clear());
    void this.say('pin_intro', `pin_${this.lamina.id}`);
  }

  private paintPos(i: number): { x: number; y: number } {
    const col = i % 2;
    const row = Math.floor(i / 2);
    return { x: PALETTE_AT.x + col * (PALETTE_AT.size + PALETTE_AT.gap), y: PALETTE_AT.y + row * (PALETTE_AT.size + PALETTE_AT.gap) };
  }

  // ------------------------------------------------------------------ actions
  private pickPaint(i: number): void {
    if (this.leaving) return;
    this.idleFor = 0;
    this.paint = i;
    audio.sfx('pop');
    this.paintPop[i].s = 1.18;
    this.tweens.to(this.paintPop[i], { s: 1 }, 0.3, ease.outBack);
    void audio.say(`color_${PAINTS[i].id}`);
  }

  private tapPage(): void {
    if (this.leaving) return;
    this.idleFor = 0;
    // pointer position in page space (the page is drawn 1:1)
    const x = this.downAt.x - PAGE.x;
    const y = this.downAt.y - PAGE.y;
    const regions = this.lamina.regions;
    for (let i = regions.length - 1; i >= 0; i--) {
      if (!probe.isPointInPath(regions[i].path, x, y)) continue;
      const fills = this.pageFills;
      const color = PAINTS[this.paint].c;
      const cur = fills[i]?.color ?? regions[i].base ?? '#ffffff';
      if (cur === color) {
        audio.sfx('click');
        return;
      }
      const f: Fill = { color, prev: cur, grow: { v: 0 }, at: { x, y } };
      fills[i] = f;
      this.tweens.to(f.grow, { v: 1 }, 0.45, ease.outQuad);
      audio.sfx('sparkle');
      this.painted = true;
      return;
    }
  }

  private turn(d: number): void {
    if (this.leaving) return;
    this.idleFor = 0;
    this.page = (this.page + d + LAMINAS.length) % LAMINAS.length;
    audio.sfx('whoosh');
    this.pagePop.s = 0.85;
    this.tweens.to(this.pagePop, { s: 1 }, 0.35, ease.outBack);
    void this.say(`pin_${this.lamina.id}`);
  }

  private clear(): void {
    if (this.leaving) return;
    this.idleFor = 0;
    const fills = this.pageFills;
    if (fills.every((f) => !f)) {
      audio.sfx('click');
      return;
    }
    audio.sfx('whoosh');
    this.fills.set(this.lamina.id, this.lamina.regions.map(() => null));
    this.pagePop.s = 0.9;
    this.tweens.to(this.pagePop, { s: 1 }, 0.35, ease.outBack);
    void this.say('pin_borrar');
  }

  // ------------------------------------------------------------------ pointer
  private downAt = { x: 0, y: 0 };
  pointerDown(x: number, y: number): void {
    this.downAt = { x, y };
    super.pointerDown(x, y);
  }

  update(dt: number): void {
    if (!this.painted && !audio.speaking) {
      this.idleFor += dt * 1000;
      if (this.idleFor > IDLE_HINT_MS) {
        this.idleFor = 0;
        void audio.say('pin_hint');
      }
    }
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#4a3a6b';
    ctx.fillRect(0, 0, 640, 480);
    // the page, on a wooden board
    roundRect(ctx, PAGE.x - 6, PAGE.y - 6, PAGE.w + 12, PAGE.h + 12, 14);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fill();
    ctx.save();
    const s = this.pagePop.s;
    ctx.translate(PAGE.x + PAGE.w / 2, PAGE.y + PAGE.h / 2);
    ctx.scale(s, s);
    ctx.translate(-PAGE.w / 2, -PAGE.h / 2);
    roundRect(ctx, 0, 0, PAGE.w, PAGE.h, 8);
    ctx.clip();
    this.drawLamina(ctx);
    ctx.restore();
    this.drawPalette(ctx);
    this.drawNav(ctx);
    this.drawSharedButtons(ctx);
  }

  private drawLamina(ctx: CanvasRenderingContext2D): void {
    const l = this.lamina;
    const fills = this.pageFills;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    l.regions.forEach((r, i) => {
      const f = fills[i];
      if (r.union) {
        // outline first, twice as thick, then the fill covers the inner half: one clean silhouette
        ctx.lineWidth = 12;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke(r.path);
      }
      ctx.fillStyle = f && f.grow.v >= 1 ? f.color : f ? f.prev : (r.base ?? '#ffffff');
      ctx.fill(r.path);
      if (f && f.grow.v < 1) {
        // the new colour spreads from the tap point, clipped to the region
        ctx.save();
        ctx.clip(r.path);
        ctx.beginPath();
        ctx.arc(f.at.x, f.at.y, 20 + f.grow.v * 480, 0, Math.PI * 2);
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.restore();
      }
      if (!r.union) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke(r.path);
      }
    });
    if (l.lines) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke(l.lines);
    }
  }

  private drawPalette(ctx: CanvasRenderingContext2D): void {
    PAINTS.forEach((p, i) => {
      const { x, y } = this.paintPos(i);
      const h = this.paintHits[i];
      const sel = i === this.paint;
      const r = PALETTE_AT.size / 2;
      const k = this.paintPop[i].s * (1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.1);
      ctx.save();
      ctx.translate(x + r, y + r);
      ctx.scale(k, k);
      if (sel) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 3, r - 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
      ctx.fillStyle = p.c;
      ctx.fill();
      ctx.lineWidth = sel ? 5 : 3;
      ctx.strokeStyle = sel ? OUTLINE : 'rgba(255,255,255,.85)';
      ctx.stroke();
      if (sel) {
        // a little paint bucket on the chosen colour
        ctx.fillStyle = p.id === 'blanco' || p.id === 'amarillo' ? OUTLINE : '#fff';
        ctx.beginPath();
        ctx.moveTo(-11, -6);
        ctx.lineTo(11, -6);
        ctx.lineTo(8, 12);
        ctx.lineTo(-8, 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -6, 10, Math.PI, 0);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  private drawNav(ctx: CanvasRenderingContext2D): void {
    const arrow = (cx: number, cy: number, dir: number, h: Hit): void => {
      const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.arc(0, 4, NAV.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, NAV.r, 0, Math.PI * 2);
      ctx.fillStyle = '#8a6fd1';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-10 * dir, -14);
      ctx.lineTo(12 * dir, 0);
      ctx.lineTo(-10 * dir, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    arrow(NAV.prev.cx, NAV.prev.cy, -1, this.prevHit);
    arrow(NAV.next.cx, NAV.next.cy, 1, this.nextHit);
    // page dots between the arrows… below them, so the arrows stay big
    LAMINAS.forEach((_, i) => {
      ctx.beginPath();
      ctx.arc(NAV.prev.cx + 45 + (i - (LAMINAS.length - 1) / 2) * 12, 474, 4, 0, Math.PI * 2);
      ctx.fillStyle = i === this.page ? '#ffd23f' : 'rgba(255,255,255,.4)';
      ctx.fill();
    });
    // clear the drawing: an eraser
    const h = this.clearHit;
    const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
    ctx.save();
    ctx.translate(NAV.clear.cx, NAV.clear.cy);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 4, NAV.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, NAV.r, 0, Math.PI * 2);
    ctx.fillStyle = '#e0582f';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.rotate(-0.6);
    roundRect(ctx, -16, -9, 32, 18, 4);
    ctx.fillStyle = '#fff';
    ctx.fill();
    roundRect(ctx, -16, -9, 12, 18, 4);
    ctx.fillStyle = '#ff9ec4';
    ctx.fill();
    ctx.restore();
  }
}
