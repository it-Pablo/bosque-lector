import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, star, text, upper, PALETTE, FONT } from '../../ui/draw';
import { Lola } from '../../ui/Lola';
import { drawKid } from '../../ui/kids';
import { SideGameScene } from '../SideGameScene';
import { FLOOR, SEAT_Y, STAGE, STORIES, type Frame, type Prop, type Story } from '../../data/historias';
import type { ActivityId } from '../../data/activities';

type Phase = 'setup' | 'choose' | 'ending';

const STAGE_AT = { x: 20, y: 10 };
const CARDS = { y: 50, w: 190, h: 240, xs: [22, 225, 428] };
/** art area of a choice card: 174×170 shows a 293-px-wide slice of the frame around its focus */
const CARD_ART = { pad: 8, h: 170 };
const MINI = { y: 308, w: 112, h: 84, xs: [138, 264, 390] };
const OTHER = { x: 330, y: 442, r: 32 };
const IDLE_HINT_MS = 20000;

/**
 * Zona 2 · juego secundario — ¿Cómo termina la historia? (GAME_DESIGN.md §4.2).
 * Free, reflective play: a 2-picture story, then 3 illustrated endings; every ending can be tried. No score, no badges.
 */
export class HistoriaScene extends SideGameScene {
  readonly activity: ActivityId = 'z2_historia';
  private storyIx = 0;
  private phase: Phase = 'setup';
  private page = 0;
  private ending = 0;
  private seen = new Set<number>();
  /** card being presented while Lola reads the options (-1 = none) */
  private presenting = -1;
  private token = 0;
  private fade = { v: 1 };
  private cardPop = [{ s: 1 }, { s: 1 }, { s: 1 }];
  private cardHits: Hit[] = [];
  private miniHits: Hit[] = [];
  private other!: Hit;
  private lola = new Lola(566, 398, 66);
  private idleFor = 0;
  private introDone = false;

  private get story(): Story {
    return STORIES[this.storyIx];
  }

  enter(): void {
    this.addSharedButtons();
    this.addHit({ x: STAGE_AT.x, y: STAGE_AT.y, w: STAGE.w, h: STAGE.h, enabled: () => this.phase !== 'choose', onDown: () => this.repeat() });
    CARDS.xs.forEach((x, i) => {
      this.cardHits.push(this.addHit({ x, y: CARDS.y, w: CARDS.w, h: CARDS.h, enabled: () => this.phase === 'choose', onDown: () => this.pick(i) }));
    });
    MINI.xs.forEach((x, i) => {
      this.miniHits.push(this.addHit({ x, y: MINI.y, w: MINI.w, h: MINI.h, enabled: () => this.phase === 'ending', onDown: () => this.pick(i) }));
    });
    this.other = this.addHit({ x: OTHER.x - 34, y: OTHER.y - 34, w: 68, h: 68, round: true, onDown: () => this.nextStory() });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 80, onDown: () => this.repeat() });
    this.startStory(0);
  }

  // ------------------------------------------------------------------ flow
  private startStory(ix: number): void {
    this.storyIx = ix;
    this.token++;
    this.seen.clear();
    this.phase = 'setup';
    this.page = 0;
    this.presenting = -1;
    this.idleFor = 0;
    this.crossfade();
    const tk = this.token;
    const id = this.story.id;
    const first = this.introDone ? [] : ['his_intro'];
    this.introDone = true;
    void this.say(...first, `his_${id}_1`)
      .then(() => this.wait(tk, 500))
      .then(() => {
        if (tk !== this.token) return;
        this.page = 1;
        audio.sfx('whoosh');
        this.crossfade();
        return this.say(`his_${id}_2`);
      })
      .then(() => this.wait(tk, 400))
      .then(() => {
        if (tk === this.token) this.toChoose();
      });
  }

  private wait(tk: number, ms: number): Promise<void> {
    return new Promise((res) => this.after(ms, () => (tk === this.token ? res() : undefined)));
  }

  private toChoose(): void {
    this.phase = 'choose';
    audio.sfx('whoosh');
    this.cardPop.forEach((p, i) => {
      p.s = 0;
      this.tweens.after(i * 0.12, () => this.tweens.to(p, { s: 1 }, 0.4, ease.outBack));
    });
    this.presentOptions();
  }

  /** Lola reads the three options, each card glowing while it is read. */
  private presentOptions(): void {
    const tk = ++this.token;
    const id = this.story.id;
    this.lastVoice = ['his_elegi'];
    this.idleFor = 0;
    let chain = audio.say('his_elegi');
    (['a', 'b', 'c'] as const).forEach((x, i) => {
      chain = chain.then(() => {
        if (tk !== this.token) return;
        this.presenting = i;
        return audio.say(`his_${id}_op_${x}`);
      });
    });
    void chain.then(() => {
      if (tk === this.token) this.presenting = -1;
    });
  }

  private pick(i: number): void {
    if (this.leaving) return;
    if (this.phase === 'ending' && i === this.ending) {
      this.repeat();
      return;
    }
    this.token++;
    audio.stopVoice();
    audio.sfx('pop');
    this.phase = 'ending';
    this.presenting = -1;
    this.ending = i;
    this.seen.add(i);
    this.idleFor = 0;
    this.crossfade();
    const x = this.story.endings[i].id;
    const id = this.story.id;
    const tk = this.token;
    void this.say(`his_${id}_op_${x}`, `his_${id}_fin_${x}`).then(() => {
      if (tk !== this.token || this.leaving) return;
      void audio.say(this.seen.size === 3 ? 'his_todos' : 'his_otro');
    });
  }

  private nextStory(): void {
    if (this.leaving) return;
    audio.stopVoice();
    audio.sfx('whoosh');
    this.startStory((this.storyIx + 1) % STORIES.length);
  }

  protected repeat(): void {
    if (this.phase === 'choose') {
      audio.sfx('click');
      this.presentOptions();
      return;
    }
    super.repeat();
  }

  private crossfade(): void {
    this.fade.v = 0;
    this.tweens.to(this.fade, { v: 1 }, 0.45, ease.outQuad);
  }

  // ------------------------------------------------------------------ loop
  update(dt: number): void {
    this.lola.update(dt);
    if (this.phase !== 'setup' && !audio.speaking) {
      this.idleFor += dt * 1000;
      if (this.idleFor > IDLE_HINT_MS) {
        this.idleFor = 0;
        void audio.say(this.phase === 'choose' ? 'his_hint' : 'his_otro');
      }
    } else this.idleFor = 0;
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    if (this.phase === 'choose') this.drawCards(ctx);
    else {
      const frame = this.phase === 'setup' ? this.story.setup[this.page] : this.story.endings[this.ending].frame;
      this.drawStage(ctx, frame);
      if (this.phase === 'setup') this.drawPageDots(ctx);
      else this.drawMinis(ctx);
    }
    this.drawSharedButtons(ctx);
    this.drawOtherButton(ctx);
    this.lola.draw(ctx, this.t);
  }

  private drawStage(ctx: CanvasRenderingContext2D, frame: Frame): void {
    const { x, y } = STAGE_AT;
    roundRect(ctx, x - 8, y - 6, STAGE.w + 16, STAGE.h + 14, 18);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fill();
    ctx.save();
    roundRect(ctx, x, y, STAGE.w, STAGE.h, 12);
    ctx.clip();
    ctx.translate(x, y);
    drawFrame(ctx, frame, this.t);
    ctx.restore();
    if (this.fade.v < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - this.fade.v;
      roundRect(ctx, x, y, STAGE.w, STAGE.h, 12);
      ctx.fillStyle = '#fff6e0';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPageDots(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(306 + i * 28, 334, 9, 0, Math.PI * 2);
      ctx.fillStyle = i === this.page ? PALETTE.orange : 'rgba(255,255,255,.8)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.stroke();
    }
  }

  private drawCards(ctx: CanvasRenderingContext2D): void {
    this.story.endings.forEach((e, i) => {
      const hit = this.cardHits[i];
      const x = CARDS.xs[i];
      const lit = this.presenting === i;
      const k = this.cardPop[i].s * (1 + (lit ? 0.05 : 0) + (hit.hover ? 0.04 : 0) - (hit.press ?? 0) * 0.08);
      ctx.save();
      ctx.translate(x + CARDS.w / 2, CARDS.y + CARDS.h / 2);
      ctx.scale(k, k);
      ctx.translate(-CARDS.w / 2, -CARDS.h / 2);
      roundRect(ctx, 3, 6, CARDS.w, CARDS.h, 18);
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fill();
      roundRect(ctx, 0, 0, CARDS.w, CARDS.h, 18);
      ctx.fillStyle = '#fffdf6';
      ctx.fill();
      ctx.lineWidth = lit ? 7 : 4;
      ctx.strokeStyle = lit ? '#ffc928' : '#c9a77c';
      ctx.stroke();
      drawFrameCrop(ctx, e.frame, CARD_ART.pad, CARD_ART.pad, CARDS.w - CARD_ART.pad * 2, CARD_ART.h, this.t);
      // footer: the number of the ending as dots (1, 2, 3) — no reading needed
      for (let d = 0; d <= i; d++) {
        star(ctx, CARDS.w / 2 + (d - i / 2) * 36, CARD_ART.pad + CARD_ART.h + (CARDS.h - CARD_ART.h - CARD_ART.pad) / 2, 16, 7, ['#2f9be0', '#36b37e', '#ff9f1c'][i]);
      }
      ctx.restore();
    });
  }

  private drawMinis(ctx: CanvasRenderingContext2D): void {
    this.story.endings.forEach((e, i) => {
      const x = MINI.xs[i];
      const hit = this.miniHits[i];
      const cur = i === this.ending;
      const k = 1 + (hit.hover && !cur ? 0.05 : 0) - (hit.press ?? 0) * 0.08;
      ctx.save();
      ctx.translate(x + MINI.w / 2, MINI.y + MINI.h / 2);
      ctx.scale(k, k);
      ctx.translate(-MINI.w / 2, -MINI.h / 2);
      roundRect(ctx, 0, 0, MINI.w, MINI.h, 12);
      ctx.fillStyle = '#fffdf6';
      ctx.fill();
      drawFrameCrop(ctx, e.frame, 5, 5, MINI.w - 10, MINI.h - 10, this.t);
      roundRect(ctx, 0, 0, MINI.w, MINI.h, 12);
      ctx.lineWidth = cur ? 6 : 3;
      ctx.strokeStyle = cur ? '#ffc928' : '#c9a77c';
      ctx.stroke();
      if (this.seen.has(i) && !cur) {
        ctx.beginPath();
        ctx.arc(MINI.w - 8, 8, 11, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.green;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(MINI.w - 13, 8);
        ctx.lineTo(MINI.w - 9, 12);
        ctx.lineTo(MINI.w - 2, 3);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  private drawOtherButton(ctx: CanvasRenderingContext2D): void {
    const h = this.other;
    const pulse = this.seen.size === 3 ? Math.sin(this.t * 5) * 0.08 : 0;
    const k = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12 + pulse;
    ctx.save();
    ctx.translate(OTHER.x, OTHER.y);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.arc(0, 4, OTHER.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, OTHER.r, 0, Math.PI * 2);
    ctx.fillStyle = '#e0582f';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    // open book + arrow: "otra historia"
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(-9, -13, -18, -10);
    ctx.lineTo(-18, 10);
    ctx.quadraticCurveTo(-9, 7, 0, 13);
    ctx.quadraticCurveTo(9, 7, 18, 10);
    ctx.lineTo(18, -10);
    ctx.quadraticCurveTo(9, -13, 0, -6);
    ctx.fill();
    ctx.strokeStyle = '#e0582f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ frame rendering (design space 600×286)
function drawFrameCrop(ctx: CanvasRenderingContext2D, f: Frame, dx: number, dy: number, dw: number, dh: number, t: number): void {
  let s = dh / STAGE.h;
  let cw = dw / s;
  if (cw > STAGE.w) {
    s = dw / STAGE.w;
    cw = STAGE.w;
  }
  const sx = Math.min(Math.max(f.focus - cw / 2, 0), STAGE.w - cw);
  ctx.save();
  roundRect(ctx, dx, dy, dw, dh, 10);
  ctx.clip();
  ctx.translate(dx - sx * s, dy);
  ctx.scale(s, s);
  drawFrame(ctx, f, t);
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D, f: Frame, t: number): void {
  drawBg(ctx, f.bg);
  // swings go behind the characters; everything else in front
  for (const p of f.props) if (p.kind === 'hamaca') drawProp(ctx, p, t);
  for (const a of f.actors) drawKid(ctx, a);
  for (const p of f.props) if (p.kind !== 'hamaca') drawProp(ctx, p, t);
}

function drawBg(ctx: CanvasRenderingContext2D, bg: Frame['bg']): void {
  const { w, h } = STAGE;
  if (bg === 'aula') {
    ctx.fillStyle = '#ffe8c2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d9a26a';
    ctx.fillRect(0, 226, w, h - 226);
    ctx.fillStyle = '#c48b52';
    ctx.fillRect(0, 222, w, 6);
    // blackboard with chalk
    ctx.fillStyle = '#7b4f2c';
    ctx.fillRect(40, 26, 200, 108);
    ctx.fillStyle = '#2e6b4f';
    ctx.fillRect(48, 34, 184, 92);
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(90, 74, 16, 0, Math.PI * 2);
    ctx.moveTo(130, 92);
    ctx.lineTo(146, 58);
    ctx.lineTo(162, 92);
    ctx.closePath();
    ctx.rect(184, 60, 30, 30);
    ctx.stroke();
    // window
    ctx.fillStyle = '#7b4f2c';
    ctx.fillRect(452, 24, 112, 112);
    ctx.fillStyle = '#9fdcff';
    ctx.fillRect(460, 32, 96, 96);
    ctx.fillStyle = '#7b4f2c';
    ctx.fillRect(505, 32, 6, 96);
    ctx.fillRect(460, 77, 96, 6);
    // rug
    ctx.beginPath();
    ctx.ellipse(310, 262, 210, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ef6b4a';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(310, 262, 180, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb36b';
    ctx.fill();
    return;
  }
  // outdoor: sky
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7fd0fb');
  g.addColorStop(1, '#d9f3ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  for (const [cx, cy] of [
    [90, 40],
    [420, 30],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22, cy - 7, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (bg === 'plaza') {
    ctx.beginPath();
    ctx.arc(540, 44, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe14a';
    ctx.fill();
    ctx.fillStyle = '#7cc96a';
    ctx.fillRect(0, 220, w, h - 220);
    // tree
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(66, 120, 18, 110);
    ctx.fillStyle = '#3f9b4a';
    for (const [cx, cy, r] of [
      [75, 110, 44],
      [45, 130, 30],
      [105, 130, 30],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // bushes and sand
    ctx.fillStyle = '#4fb365';
    ctx.beginPath();
    ctx.ellipse(560, 226, 50, 22, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f2d79b';
    ctx.beginPath();
    ctx.ellipse(300, 270, 230, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // patio: school wall
  ctx.fillStyle = '#f4c27a';
  ctx.fillRect(0, 70, w, 160);
  ctx.fillStyle = '#e0a85e';
  ctx.fillRect(0, 70, w, 8);
  for (const x of [40, 160, 400, 520]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, 98, 56, 50);
    ctx.fillStyle = '#9fdcff';
    ctx.fillRect(x + 4, 102, 48, 42);
  }
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(276, 120, 52, 110);
  ctx.fillStyle = '#e6c79a';
  ctx.fillRect(0, 230, w, h - 230);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(300, 262, 120, 14, 0, 0, Math.PI * 2);
  ctx.stroke();
}

const BLOCK_COLORS = ['#ef3b3b', '#2f7be8', '#ffd23f', '#2fb84f', '#ff8c1a', '#9b4fd6'];

function block(ctx: CanvasRenderingContext2D, x: number, y: number, i: number, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = BLOCK_COLORS[i % BLOCK_COLORS.length];
  ctx.fillRect(-14, -12, 28, 24);
  ctx.strokeStyle = 'rgba(0,0,0,.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-14, -12, 28, 24);
  ctx.restore();
}

function drawProp(ctx: CanvasRenderingContext2D, p: Prop, t: number): void {
  switch (p.kind) {
    case 'torre':
      if (p.fallen) {
        const spots = [
          [-60, 0, 0.3],
          [-30, -4, -0.5],
          [0, 2, 0.1],
          [30, -2, 0.8],
          [58, 2, -0.2],
          [-14, -22, 0.6],
          [16, -24, -0.3],
          [80, 0, 0.4],
        ];
        for (let i = 0; i < p.n; i++) block(ctx, p.x + spots[i][0], FLOOR - 10 + spots[i][1], i, spots[i][2]);
      } else for (let i = 0; i < p.n; i++) block(ctx, p.x + (i % 2 ? 2 : -2), FLOOR - 12 - i * 24, i);
      break;
    case 'bloques': {
      const rows = [3, 2, 1];
      let i = 0;
      rows.forEach((cnt, row) => {
        for (let j = 0; j < cnt && i < p.n; j++, i++) block(ctx, p.x + (j - (cnt - 1) / 2) * 30, FLOOR - 12 - row * 24, i + 2);
      });
      break;
    }
    case 'hamaca': {
      ctx.strokeStyle = '#d0472f';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - 100, FLOOR);
      ctx.lineTo(p.x - 78, 36);
      ctx.lineTo(p.x + 78, 36);
      ctx.lineTo(p.x + 100, FLOOR);
      ctx.stroke();
      ctx.strokeStyle = '#5f5f5f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 26, 38);
      ctx.lineTo(p.x - 26, SEAT_Y);
      ctx.moveTo(p.x + 26, 38);
      ctx.lineTo(p.x + 26, SEAT_Y);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(p.x - 36, SEAT_Y - 2, 72, 9);
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 36, SEAT_Y - 2, 72, 9);
      break;
    }
    case 'pelota': {
      const y = p.y + Math.sin(t * 3) * 6;
      ctx.beginPath();
      ctx.arc(p.x, y, 17, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ef3b3b';
      ctx.fillRect(p.x - 17, y - 6, 34, 12);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(p.x, y, 17, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,0,0,.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }
    case 'corazon': {
      const s = 1 + Math.sin(t * 4) * 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.bezierCurveTo(-26, 0, -16, -20, 0, -8);
      ctx.bezierCurveTo(16, -20, 26, 0, 0, 18);
      ctx.fillStyle = '#ff5c8a';
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'globo': {
      ctx.font = `bold 17px ${FONT}`;
      const tw = ctx.measureText(upper(p.text)).width + 26;
      roundRect(ctx, p.x - tw / 2, p.y - 20, tw, 40, 16);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y + 19);
      ctx.lineTo(p.x - 18, p.y + 36);
      ctx.lineTo(p.x + 4, p.y + 19);
      ctx.closePath();
      ctx.fillStyle = '#fff';
      ctx.fill();
      text(ctx, p.text, p.x, p.y + 1, 17, PALETTE.ink, 'center', '');
      break;
    }
  }
}
