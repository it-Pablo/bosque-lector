import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, roundButton, text, PALETTE, makeConfetti } from '../../ui/draw';
import { drawThing } from '../../ui/things';
import { MainGameScene } from '../MainGameScene';
import type { ActivityId } from '../../data/activities';
import {
  BASKET,
  CMP,
  MAT,
  NUM,
  PILE,
  READY,
  ROUNDS_PER_LEVEL,
  SUM,
  basketSlot,
  cells,
  makeRounds,
  shuffle,
  type Cell,
  type Kind,
  type Round,
  type Tone,
} from '../../data/conteo';

type State = 'intro' | 'play' | 'busy';

interface ThingView {
  kind: Kind;
  tone: Tone;
  /** group: comparar basket / sumar addend (0 or 1) */
  group: number;
  home: { x: number; y: number };
  pos: { x: number; y: number };
  size: { r: number };
  baseR: number;
  /** number shown on the thing once counted (0 = not counted) */
  mark: number;
  lit: { v: number };
  pop: { s: number };
  inBasket: boolean;
  hit?: Hit;
}

const BASKET_R = 15;
const ZONE = '#21b5a6';

/**
 * Zona 3 · juego principal — Contar en el claro (GAME_DESIGN.md §5.1).
 * L1 count 1–5 / put n in the basket · L2 count to 10, "where are there more?", gather up to 10 · L3 picture sums.
 * Every thing can be tapped to count it aloud (Lola says the number and it keeps a little number tag).
 */
export class ConteoScene extends MainGameScene {
  readonly activity: ActivityId = 'z3_conteo';
  private rounds: Round[] = [];
  private roundIx = 0;
  private things: ThingView[] = [];
  private basket: ThingView[] = [];
  private roundHits: Hit[] = [];
  private numHits: Hit[] = [];
  private cmpHits: Hit[] = [];
  private state: State = 'intro';
  private token = 0;
  private countTk = 0;
  private marks = 0;
  private praise = 0;
  private firstIntro = false;
  /** 1st error of a counting round: things bob, inviting the child to tap them one by one */
  private invite = false;
  /** visual help (2nd error / long idle) */
  private helpBtn = -1;
  private helpBasket = -1;
  private ghost = false;
  private btnShake = [{ v: 0 }, { v: 0 }, { v: 0 }];
  private basketShake = { v: 0 };

  protected badgeVoice(level: number): string {
    return `con_badge_${level}`;
  }
  protected idleHintVoice(): string {
    const m = this.round?.mode;
    return m === 'juntar' ? 'con_hint_juntar' : m === 'comparar' ? 'con_hint_comparar' : 'con_hint';
  }
  protected get waitingForPlayer(): boolean {
    return this.state === 'play';
  }
  private get round(): Round {
    return this.rounds[this.roundIx];
  }
  private get answer(): number {
    const r = this.round;
    return r.mode === 'contar' ? r.n : r.mode === 'sumar' ? r.a + r.b : -1;
  }

  // ------------------------------------------------------------------ rounds
  protected startLevel(level: number, first: boolean): void {
    this.rounds = makeRounds(level);
    this.finishing = false;
    this.firstIntro = first;
    this.startRound(0);
  }

  private startRound(ix: number): void {
    for (const h of this.roundHits) this.removeHit(h);
    this.roundHits = [];
    this.numHits = [];
    this.cmpHits = [];
    this.token++;
    this.countTk++;
    this.roundIx = ix;
    this.marks = 0;
    this.invite = false;
    this.helpBtn = -1;
    this.helpBasket = -1;
    this.ghost = false;
    this.basket = [];
    const r = this.round;
    this.things = this.layout(r);
    // hits: containers first, then things, then buttons (last added = on top)
    if (r.mode === 'juntar') {
      this.roundHits.push(this.addHit({ ...BASKET, onDown: () => this.takeOut() }));
    }
    if (r.mode === 'comparar') {
      CMP.forEach((c, i) => {
        const h = this.addHit({ ...c, onDown: () => this.pickBasket(i) });
        this.cmpHits.push(h);
        this.roundHits.push(h);
      });
    }
    for (const v of this.things) if (v.hit) this.roundHits.push(this.addHit(v.hit));
    if (r.mode === 'contar' || r.mode === 'sumar') {
      NUM.xs.forEach((cx, i) => {
        const h = this.addHit({ x: cx - NUM.r, y: NUM.cy - NUM.r, w: NUM.r * 2, h: NUM.r * 2, round: true, onDown: () => this.pickNumber(i) });
        this.numHits.push(h);
        this.roundHits.push(h);
      });
    }
    if (r.mode === 'juntar') {
      this.roundHits.push(this.addHit({ x: READY.cx - READY.r, y: READY.cy - READY.r, w: READY.r * 2, h: READY.r * 2, round: true, onDown: () => this.ready() }));
    }
    // things pop in (the second addend of a sum arrives a moment later)
    this.things.forEach((v, i) => {
      const delay = (v.group === 1 && r.mode === 'sumar' ? 0.6 : 0) + i * 0.05;
      this.tweens.after(delay, () => this.tweens.to(v.pop, { s: 1 }, 0.4, ease.outBack));
    });
    audio.sfx('whoosh');
    this.state = 'intro';
    const tk = this.token;
    const keys = this.firstIntro && ix === 0 ? ['con_intro', ...r.intro] : r.intro;
    void this.say(...keys).then(() => {
      if (tk === this.token && this.state === 'intro') this.state = 'play';
    });
  }

  private layout(r: Round): ThingView[] {
    // random places, but kept in reading order so Lola counts left to right, top to bottom
    const pick = (all: Cell[], n: number): Cell[] => shuffle(all.map((c, i) => ({ c, i })))
      .slice(0, n)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.c);
    const make = (kind: Kind, tone: Tone, c: Cell, rad: number, group: number, tappable: boolean, jitter: number): ThingView => {
      const home = { x: c.x + c.w / 2 + (Math.random() - 0.5) * jitter, y: c.y + c.h / 2 + (Math.random() - 0.5) * jitter };
      const v: ThingView = { kind, tone, group, home, pos: { ...home }, size: { r: rad }, baseR: rad, mark: 0, lit: { v: 0 }, pop: { s: 0 }, inBasket: false };
      if (tappable) v.hit = { ...c, enabled: () => !v.inBasket, onDown: () => this.tapThing(v) };
      return v;
    };
    switch (r.mode) {
      case 'contar': {
        const cs = pick(cells(MAT, 5, 3, 8), r.n);
        return cs.map((c) => make(r.kind, 'base', c, 25, 0, true, 14));
      }
      case 'juntar': {
        const cs = pick(cells(PILE, PILE.cols, PILE.rows), r.pile);
        return cs.map((c) => make(r.kind, 'base', c, 23, 0, true, 10));
      }
      case 'comparar': {
        // item size does not give the answer away: the fuller basket may hold the smaller things
        const small = Math.random() < 0.5 ? 0 : 1;
        return r.counts.flatMap((n, g) => {
          const cs = pick(cells(CMP[g], 5, 2, 8), n);
          return cs.map((c) => make(r.kind, 'base', c, g === small ? 17 : 21, g, false, 8));
        });
      }
      case 'sumar': {
        return [r.a, r.b].flatMap((n, g) => {
          const cs = cells(SUM[g], 2, 3, 6).slice(0, n);
          return cs.map((c) => make(r.kind, r.tones[g], c, 25, g, true, 8));
        });
      }
    }
  }

  // ------------------------------------------------------------------ input
  private canAct(): boolean {
    if (this.finishing || this.leaving || this.state === 'busy') return false;
    if (this.state === 'intro') {
      audio.stopVoice(); // touching the board skips the instruction
      this.state = 'play';
    }
    return true;
  }

  private tapThing(v: ThingView): void {
    if (!this.canAct()) return;
    this.noteAction();
    this.countTk++;
    if (this.round.mode === 'juntar') {
      this.putIn(v);
      return;
    }
    if (!v.mark) v.mark = ++this.marks;
    audio.sfx('pop');
    this.flash(v);
    void audio.say(`num_${v.mark}`);
  }

  /** juntar: the thing hops into the next free place of the basket. */
  private putIn(v: ThingView): void {
    if (this.basket.length >= 10) {
      audio.sfx('click');
      return;
    }
    const to = basketSlot(this.basket.length);
    v.inBasket = true;
    this.basket.push(v);
    this.tweens.to(v.pos, to, 0.3, ease.outBack);
    this.tweens.to(v.size, { r: BASKET_R }, 0.3);
    audio.sfx('pop');
    void audio.say(`num_${this.basket.length}`);
  }

  /** juntar: tapping the basket takes the last thing out. */
  private takeOut(): void {
    if (!this.canAct()) return;
    this.noteAction();
    this.countTk++;
    const v = this.basket.pop();
    if (!v) {
      audio.sfx('click');
      return;
    }
    v.inBasket = false;
    v.mark = 0;
    this.tweens.to(v.pos, v.home, 0.35, ease.outQuad);
    this.tweens.to(v.size, { r: v.baseR }, 0.35);
    audio.sfx('whoosh');
  }

  private pickNumber(i: number): void {
    if (!this.canAct()) return;
    this.countTk++;
    const r = this.round as Extract<Round, { options: number[] }>;
    const n = r.options[i];
    if (n === this.answer) {
      this.success([`num_${n}`, this.praiseKey()]);
      return;
    }
    audio.sfx('nomatch');
    this.btnShake[i].v = 1;
    this.tweens.to(this.btnShake[i], { v: 0 }, 0.5);
    if (this.registerError() === 1) {
      // count again, slowly, one by one
      for (const v of this.things) v.mark = 0;
      this.marks = 0;
      this.invite = true;
      void audio.say('con_casi_contar');
    } else {
      this.helpBtn = r.options.indexOf(this.answer);
      void audio.say('ayuda_visual').then(() => this.countAloud(this.things));
    }
  }

  private pickBasket(i: number): void {
    if (!this.canAct()) return;
    this.countTk++;
    const r = this.round as Extract<Round, { mode: 'comparar' }>;
    if (r.counts[i] > r.counts[1 - i]) {
      this.success([this.praiseKey()]);
      return;
    }
    audio.sfx('nomatch');
    if (this.registerError() === 1) {
      const g0 = this.things.filter((v) => v.group === 0);
      const g1 = this.things.filter((v) => v.group === 1);
      void audio
        .say('con_casi_comparar')
        .then(() => this.countAloud(g0))
        .then((ok) => (ok ? this.countAloud(g1) : false));
    } else {
      this.helpBasket = r.counts[0] > r.counts[1] ? 0 : 1;
      void audio.say('ayuda_visual');
    }
  }

  private ready(): void {
    if (!this.canAct()) return;
    this.noteAction();
    this.countTk++;
    const r = this.round as Extract<Round, { mode: 'juntar' }>;
    if (this.basket.length === r.n) {
      this.success([`num_${r.n}`, this.praiseKey()]);
      return;
    }
    audio.sfx('nomatch');
    this.basketShake.v = 1;
    this.tweens.to(this.basketShake, { v: 0 }, 0.5);
    const tail = this.basket.length < r.n ? 'con_j_faltan' : 'con_j_sobran';
    if (this.registerError() === 1) {
      if (!this.basket.length) {
        void audio.say(tail);
        return;
      }
      const tk = this.countTk + 1;
      void audio
        .say('con_casi_juntar')
        .then(() => this.countAloud(this.basket))
        .then((ok) => {
          if (ok && tk === this.countTk) void audio.say(tail);
        });
    } else {
      this.ghost = true;
      void audio.say('ayuda_visual', tail);
    }
  }

  private praiseKey(): string {
    return `con_bien_${(this.praise++ % 3) + 1}`;
  }

  private success(keys: string[]): void {
    this.registerSuccess();
    this.countTk++;
    this.invite = false;
    this.helpBtn = -1;
    this.helpBasket = -1;
    this.ghost = false;
    this.state = 'busy';
    audio.sfx('sparkle');
    this.lola.cheer(1);
    this.confetti.push(...makeConfetti(16, 440, 180));
    for (const v of this.things) if (this.round.mode !== 'juntar' || v.inBasket) this.flash(v);
    const tk = this.token;
    if (this.roundIx + 1 < ROUNDS_PER_LEVEL) {
      void this.say(...keys).then(() => {
        if (tk === this.token && !this.leaving) this.after(400, () => this.startRound(this.roundIx + 1));
      });
    } else {
      void this.say(...keys).then(() => {
        if (tk === this.token && !this.leaving) this.levelComplete('con_level_done');
      });
    }
  }

  /** Lola counts the things aloud, each one lighting up and keeping its number. Resolves false if interrupted. */
  private async countAloud(list: ThingView[]): Promise<boolean> {
    const tk = ++this.countTk;
    for (let i = 0; i < list.length; i++) {
      if (tk !== this.countTk || this.leaving) return false;
      list[i].mark = i + 1;
      this.flash(list[i]);
      await audio.say(`num_${i + 1}`);
    }
    return tk === this.countTk;
  }

  private flash(v: ThingView): void {
    v.lit.v = 1;
    this.tweens.to(v.lit, { v: 0 }, 0.8);
  }

  protected showVisualHelp(): string {
    const r = this.round;
    if (!r) return 'con_hint';
    if (r.mode === 'juntar') this.ghost = true;
    else if (r.mode === 'comparar') this.helpBasket = r.counts[0] > r.counts[1] ? 0 : 1;
    else this.helpBtn = r.options.indexOf(this.answer);
    return 'ayuda_visual';
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_claro', 0, 0, W, H);
    const r = this.round;
    if (r) {
      switch (r.mode) {
        case 'contar':
          this.mat(ctx, MAT, '#fffaf0');
          break;
        case 'sumar':
          this.mat(ctx, SUM[0], '#fffaf0');
          this.mat(ctx, SUM[1], '#fffaf0');
          this.plus(ctx);
          break;
        case 'juntar':
          this.mat(ctx, PILE, '#fffaf0');
          this.drawBasket(ctx, BASKET, false, this.basketShake.v);
          break;
        case 'comparar':
          CMP.forEach((c, i) => this.drawBasket(ctx, c, this.helpBasket === i, 0, this.cmpHits[i]));
          break;
      }
      if (r.mode === 'juntar' && this.ghost) this.drawGhosts(ctx, r.n);
      this.things.forEach((v, i) => this.drawThingView(ctx, v, i));
      if (r.mode === 'juntar') this.drawBasketFront(ctx);
      if (r.mode === 'contar' || r.mode === 'sumar') this.drawNumbers(ctx, r.options);
      if (r.mode === 'juntar') this.drawReady(ctx);
    }
    this.drawHud(ctx);
  }

  private pulse(): number {
    return 0.45 + Math.sin(this.t * 8) * 0.35;
  }

  private mat(ctx: CanvasRenderingContext2D, c: Cell, fill: string): void {
    roundRect(ctx, c.x, c.y, c.w, c.h, 18);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = ZONE;
    ctx.stroke();
    ctx.restore();
  }

  private plus(ctx: CanvasRenderingContext2D): void {
    const cx = (SUM[0].x + SUM[0].w + SUM[1].x) / 2;
    const cy = SUM[0].y + SUM[0].h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx, cy + 16);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.restore();
  }

  /** Wicker basket: back part (things are drawn on top, then the front rim). */
  private drawBasket(ctx: CanvasRenderingContext2D, c: Cell, help: boolean, shake: number, hit?: Hit): void {
    const dx = Math.sin(this.t * 60) * 6 * shake;
    const k = hit ? 1 + (hit.hover && this.state === 'play' ? 0.02 : 0) - (hit.press ?? 0) * 0.04 : 1;
    ctx.save();
    ctx.translate(c.x + c.w / 2 + dx, c.y + c.h / 2);
    ctx.scale(k, k);
    if (help) {
      ctx.save();
      ctx.globalAlpha = this.pulse();
      roundRect(ctx, -c.w / 2 - 6, -c.h / 2 - 6, c.w + 12, c.h + 12, 22);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffc928';
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(-c.w / 2, -c.h / 2 + 8);
    ctx.lineTo(c.w / 2, -c.h / 2 + 8);
    ctx.lineTo(c.w / 2 - 14, c.h / 2);
    ctx.lineTo(-c.w / 2 + 14, c.h / 2);
    ctx.closePath();
    ctx.fillStyle = '#e2b071';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8a5a33';
    ctx.stroke();
    // weave
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(138,90,51,.35)';
    ctx.lineWidth = 2;
    for (let y = -c.h / 2 + 22; y < c.h / 2; y += 14) {
      ctx.beginPath();
      ctx.moveTo(-c.w / 2, y);
      ctx.lineTo(c.w / 2, y);
      ctx.stroke();
    }
    for (let x = -c.w / 2 + 10; x < c.w / 2; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, -c.h / 2);
      ctx.lineTo(x, c.h / 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  /** juntar: rim drawn over the things sitting in the basket. */
  private drawBasketFront(ctx: CanvasRenderingContext2D): void {
    const dx = Math.sin(this.t * 60) * 6 * this.basketShake.v;
    roundRect(ctx, BASKET.x - 6 + dx, BASKET.y + BASKET.h - 14, BASKET.w + 12, 16, 8);
    ctx.fillStyle = '#c48b52';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8a5a33';
    ctx.stroke();
  }

  private drawGhosts(ctx: CanvasRenderingContext2D, n: number): void {
    ctx.save();
    ctx.globalAlpha = this.pulse();
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 3;
    for (let k = 0; k < n; k++) {
      const p = basketSlot(k);
      ctx.beginPath();
      ctx.arc(p.x, p.y, BASKET_R + 3, 0, Math.PI * 2);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.strokeStyle = '#e0a400';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawThingView(ctx: CanvasRenderingContext2D, v: ThingView, i: number): void {
    const s = v.pop.s;
    if (s <= 0.01) return;
    const bob = this.invite && !v.mark ? Math.sin(this.t * 5 + i * 0.9) * 4 : 0;
    const press = v.hit?.press ?? 0;
    const hover = v.hit?.hover && this.state !== 'busy' ? 0.06 : 0;
    const r = v.size.r * s * (1 + hover - press * 0.1);
    const x = v.pos.x;
    const y = v.pos.y + bob;
    if (v.lit.v > 0) {
      ctx.save();
      ctx.globalAlpha = v.lit.v * 0.85;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.restore();
    }
    drawThing(ctx, v.kind, v.tone, x, y, r);
    if (v.mark && !(this.round.mode === 'juntar' && !v.inBasket)) {
      const bx = x + r * 0.85;
      const by = y - r * 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fillStyle = ZONE;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      text(ctx, String(v.mark), bx, by + 1, 14, '#fff', 'center', '');
    }
  }

  private drawNumbers(ctx: CanvasRenderingContext2D, opts: number[]): void {
    this.numHits.forEach((h, i) => {
      const cx = NUM.xs[i] + Math.sin(this.t * 60) * 6 * this.btnShake[i].v;
      const help = this.helpBtn === i;
      const k = 1 + (h.hover && this.state !== 'busy' ? 0.06 : 0) - (h.press ?? 0) * 0.12;
      ctx.save();
      ctx.translate(cx, NUM.cy);
      ctx.scale(k, k);
      if (help) {
        ctx.save();
        ctx.globalAlpha = this.pulse();
        ctx.beginPath();
        ctx.arc(0, 0, NUM.r + 10, 0, Math.PI * 2);
        ctx.fillStyle = '#fff59d';
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 5, NUM.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, NUM.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = help ? 7 : 5;
      ctx.strokeStyle = help ? '#ffc928' : ZONE;
      ctx.stroke();
      text(ctx, String(opts[i]), 0, 2, 40, ZONE, 'center', '');
      ctx.restore();
    });
  }

  private drawReady(ctx: CanvasRenderingContext2D): void {
    const h = this.roundHits[this.roundHits.length - 1];
    roundButton(ctx, READY.cx, READY.cy, READY.r - 2, PALETTE.green, 'check', h.hover, h.press);
  }
}
