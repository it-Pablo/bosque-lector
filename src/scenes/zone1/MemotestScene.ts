import type { Hit } from '../../engine/Scene';
import { assets } from '../../engine/Assets';
import { audio } from '../../engine/Audio';
import { W, H } from '../../engine/Game';
import { ease } from '../../engine/Tween';
import { roundRect, shape, star, makeConfetti } from '../../ui/draw';
import { MainGameScene } from '../MainGameScene';
import { T, cardKey, cardRects, makeBoard, mismatchVoice, voiceFor, type Card } from '../../data/memotest';
import type { ActivityId } from '../../data/activities';

type State = 'intro' | 'play' | 'check';

interface CardView {
  content: Card;
  key: string;
  flip: { k: number }; // 0 face down .. 1 face up
  deal: { s: number };
  shake: { v: number };
  matched: boolean;
  help: boolean;
  hit: Hit;
}

/**
 * Zona 1 · juego principal — Memotest de figuras (GAME_DESIGN.md §3.1).
 * Level 1: shapes (one colour) · Level 2: shape + colour look-alikes · Level 3: two figures per card, position matters.
 */
export class MemotestScene extends MainGameScene {
  readonly activity: ActivityId = 'z1_memotest';
  private cards: CardView[] = [];
  private state: State = 'intro';
  private first: CardView | null = null;
  private board = 0; // incremented on every new board, invalidates pending callbacks
  private matchVoice = 0;
  private explaining = false;
  /** cartasVistas: cards the player has turned face up at least once on this board */
  private seen = new Set<CardView>();

  protected badgeVoice(level: number): string {
    return `mem_badge_${level}`;
  }
  protected idleHintVoice(): string {
    return 'mem_hint';
  }
  protected get waitingForPlayer(): boolean {
    return this.state === 'play';
  }

  // ------------------------------------------------------------------ board
  protected startLevel(level: number, first: boolean): void {
    const intro = level === 1 ? (first ? 'mem_intro_1' : 'mem_intro_1_short') : `mem_intro_${level}`;
    this.deal(level, intro);
  }

  /** A new shuffled board for `level`; `intro` is spoken first (none between the rounds of a level). */
  private deal(level: number, intro: string | null): void {
    for (const c of this.cards) this.removeHit(c.hit);
    this.board++;
    this.first = null;
    this.finishing = false;
    this.seen.clear();
    const contents = makeBoard(level);
    const rects = cardRects(level);
    this.cards = contents.map((content, i) => {
      const view: CardView = {
        content,
        key: cardKey(content),
        flip: { k: 0 },
        deal: { s: 0 },
        shake: { v: 0 },
        matched: false,
        help: false,
        hit: this.addHit({ ...rects[i], onDown: () => this.click(view) }),
      };
      this.tweens.after(i * 0.05, () => this.tweens.to(view.deal, { s: 1 }, 0.35, ease.outBack));
      return view;
    });
    audio.sfx('whoosh');
    if (!intro) {
      this.state = 'play';
      return;
    }
    this.state = 'intro';
    const b = this.board;
    void this.say(intro).then(() => {
      if (b === this.board && this.state === 'intro') this.state = 'play';
    });
  }

  private click(c: CardView): void {
    if (this.finishing || this.leaving) return;
    if (this.state === 'intro') {
      audio.stopVoice(); // touching a card skips the explanation
      this.state = 'play';
    }
    this.noteAction();
    if (this.state === 'check' && this.explaining) {
      // a tap during the "wrong pair" explanation skips it: the cards close right away
      this.explaining = false;
      audio.stopVoice();
    }
    if (this.state !== 'play' || c.matched || c.flip.k > 0.01 || c.deal.s < 0.9) {
      c.shake.v = 0.5;
      this.tweens.to(c.shake, { v: 0 }, 0.3);
      return;
    }
    audio.sfx('open');
    this.seen.add(c);
    this.tweens.to(c.flip, { k: 1 }, T.flip / 1000, ease.inOutQuad);
    const names = voiceFor(c.content, this.level);
    if (!this.first) {
      this.first = c;
      void audio.say(...names);
      return;
    }
    const a = this.first;
    this.first = null;
    this.state = 'check';
    const b = this.board;
    void audio.say(...names).then(() => {
      if (b === this.board) this.resolve(a, c);
    });
  }

  private resolve(a: CardView, b: CardView): void {
    if (this.leaving) return;
    if (a.key === b.key) {
      a.matched = b.matched = true;
      this.registerSuccess();
      for (const c of this.cards) c.help = false;
      audio.sfx('match');
      this.lola.cheer(1.2);
      for (const c of [a, b]) this.confetti.push(...makeConfetti(14, c.hit.x + c.hit.w / 2, c.hit.y + c.hit.h / 2));
      const v = `mem_match_${(this.matchVoice++ % 3) + 1}`;
      if (this.cards.every((c) => c.matched)) {
        // the base counts it: rounds 1-3 cheer and deal a new board, the 4th earns the badge
        this.state = 'check';
        this.roundComplete('mem_level_done', () => this.deal(this.level, null), [v]);
      } else {
        void audio.say(v);
        this.after(T.afterMatch, () => (this.state = 'play'));
      }
      return;
    }
    // wrong pair: 2-step scaffolding
    audio.sfx('nomatch');
    for (const c of [a, b]) {
      c.shake.v = 1;
      this.tweens.to(c.shake, { v: 0 }, 0.5);
    }
    const step = this.registerError();
    let line: string;
    if (step === 1) {
      line = this.level === 1 ? 'mem_nomatch' : mismatchVoice(a.content, b.content);
    } else {
      // only light up a pair whose two cards the child has already seen; never untouched hidden cards
      const pair = [a, b].find((c) => this.pairSeen(c));
      if (pair) {
        line = 'ayuda_visual';
        this.helpPairOf(pair);
      } else line = 'mem_seguir';
    }
    const board = this.board;
    const spoken = this.say(line);
    // close the cards after the explanation (never before), with a minimum hold so the child can look
    const close = () => {
      if (board !== this.board || this.leaving) return;
      audio.sfx('close');
      for (const c of [a, b]) this.tweens.to(c.flip, { k: 0 }, T.flip / 1000, ease.inOutQuad);
      this.after(T.flip, () => {
        if (board === this.board) this.state = 'play';
      });
    };
    const t0 = this.t;
    this.explaining = true;
    void spoken.then(() => {
      this.explaining = false;
      const waited = (this.t - t0) * 1000;
      this.after(Math.max(200, T.holdMismatch - waited), close);
    });
  }

  /** Visual help: both cards of the pair of `c` pulse until the next match. */
  private helpPairOf(c: CardView): void {
    for (const x of this.cards) x.help = !x.matched && x.key === c.key;
  }

  /** Both cards of `c`'s pair have been turned face up at least once on this board. */
  private pairSeen(c: CardView): boolean {
    return this.cards.filter((x) => x.key === c.key).every((x) => this.seen.has(x));
  }

  protected showVisualHelp(): string {
    const open = this.cards.filter((c) => !c.matched);
    const target = this.first && this.pairSeen(this.first) ? this.first : open.find((c) => this.pairSeen(c));
    if (!target) return 'mem_seguir';
    this.helpPairOf(target);
    return 'ayuda_visual';
  }

  // ------------------------------------------------------------------ draw
  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_muelle', 0, 0, W, H);
    for (const c of this.cards) this.drawCard(ctx, c);
    this.drawHud(ctx);
  }

  private drawCard(ctx: CanvasRenderingContext2D, c: CardView): void {
    const { x, y, w, h } = c.hit;
    const k = c.flip.k;
    const sx = Math.max(0.02, Math.abs(Math.cos(k * Math.PI)));
    const faceUp = k > 0.5;
    const dx = Math.sin(this.t * 60) * 6 * c.shake.v;
    const hover = c.hit.hover && !c.matched && k < 0.05 && this.state !== 'check';
    const lift = (hover ? 1.05 : 1) - (c.hit.press ?? 0) * 0.08;
    ctx.save();
    ctx.translate(x + w / 2 + dx, y + h / 2);
    ctx.scale(sx * c.deal.s * lift, c.deal.s * lift);
    // shadow
    roundRect(ctx, -w / 2 + 2, -h / 2 + 5, w, h, 12);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fill();
    roundRect(ctx, -w / 2, -h / 2, w, h, 12);
    if (faceUp) {
      ctx.fillStyle = c.matched ? '#fffbe0' : '#fff6e0';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = c.matched ? '#ffc928' : '#8a5a33';
      ctx.stroke();
      if (c.content.length === 1) shape(ctx, c.content[0].shape, c.content[0].color, 0, 0, 52);
      else {
        shape(ctx, c.content[0].shape, c.content[0].color, 0, -h * 0.22, 38);
        ctx.strokeStyle = 'rgba(138,90,51,.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 12, 0);
        ctx.lineTo(w / 2 - 12, 0);
        ctx.stroke();
        shape(ctx, c.content[1].shape, c.content[1].color, 0, h * 0.24, 38);
      }
      if (c.matched) star(ctx, w / 2 - 14, -h / 2 + 14, 10, 4.5, '#ffc928');
    } else {
      ctx.fillStyle = '#2f9be0';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1d6fae';
      ctx.stroke();
      roundRect(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 8);
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      for (const wy of [-32, -6, 20, 44]) {
        ctx.moveTo(-28, wy);
        ctx.quadraticCurveTo(-19, wy - 7, -10, wy);
        ctx.quadraticCurveTo(-1, wy + 7, 8, wy);
        ctx.quadraticCurveTo(17, wy - 7, 26, wy);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.stroke();
    }
    // hover / visual help glow
    if (hover || c.help) {
      ctx.save();
      ctx.globalAlpha = c.help ? 0.45 + Math.sin(this.t * 8) * 0.35 : 0.22;
      roundRect(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      if (c.help) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#ffc928';
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
