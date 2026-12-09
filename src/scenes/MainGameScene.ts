import { Scene, type Hit } from '../engine/Scene';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { ease } from '../engine/Tween';
import { roundButton, roundRect, text, PALETTE, makeConfetti, updateConfetti, drawConfetti, type Confetto } from '../ui/draw';
import { badge } from '../ui/icons';
import { Lola } from '../ui/Lola';
import { LEVELS, badgeId, zoneOf, type ActivityId } from '../data/activities';
import { finaleDue } from '../core/album';

/** Inactivity before the first (verbal) and second (visual) idle hint, ms. */
export const IDLE_HINT_MS = 15000;
/** Rounds in a row needed to earn a level's badge (GAME_DESIGN.md §2.2). */
export const ROUNDS_TO_BADGE = 4;

/**
 * Base for the 4 main games (GAME_DESIGN.md §2.2):
 * - 3 difficulty levels, selectable with the top-left level buttons;
 * - 2-step error scaffolding: 1st error -> verbal hint / "casi", 2nd and later -> visual help (reset on success);
 * - idle hints (verbal at 15 s, visual at 30 s);
 * - a level is 4 rounds in a row (a new random board each time), counted by 4 stars under the level buttons;
 *   rounds 1-3 get a short cheer, the 4th awards the badge, which flies into the badge tray, then the next level
 *   starts; after level 3 the RewardScene is shown. Leaving or changing level resets the count.
 * Shared HUD: exit (bottom-left), repeat (next to it), Lola, level buttons, badge tray (bottom-right).
 */
export abstract class MainGameScene extends Scene {
  abstract readonly activity: ActivityId;
  /** voice key spoken when a badge for level n is earned */
  protected abstract badgeVoice(level: number): string;
  /** build the board for `level` and speak its instruction (`first` = first entry of the session) */
  protected abstract startLevel(level: number, first: boolean): void;
  /**
   * Visual help (2nd error / long inactivity): highlight (part of) the answer when that is fair,
   * and return the voice key to speak ('ayuda_visual', or an encouragement when nothing can be shown yet).
   */
  protected abstract showVisualHelp(): string | string[];
  /** verbal hint after inactivity */
  protected abstract idleHintVoice(): string;
  /** true while the player is expected to act (idle hints only run then) */
  protected abstract get waitingForPlayer(): boolean;

  level = 1;
  protected errors = 0;
  protected lastVoice: string[] = [];
  protected lola = new Lola(28, 150, 200);
  protected confetti: Confetto[] = [];
  /** true while the level-complete sequence runs (input to the board should be ignored) */
  protected finishing = false;
  protected leaving = false;
  private idleFor = 0;
  private idleStep = 0;
  private flying: { x: number; y: number; r: number; level: number } | null = null;
  private exitHit!: Hit;
  private repeatHit!: Hit;
  private levelHits: Hit[] = [];
  private trayPulse = { v: 0 };
  /** rounds completed in the current attempt at this level (0-4) */
  protected roundsDone = 0;
  /** bumped whenever the attempt restarts, so a pending round transition is dropped */
  private attempt = 0;
  /** pop of the star that was just earned */
  private starPop = { i: -1, v: 0 };

  enter(): void {
    this.exitHit = this.addHit({ x: 0, y: 400, w: 200, h: 80, onDown: () => this.leave() });
    this.repeatHit = this.addHit({ x: 210, y: 410, w: 64, h: 64, round: true, onDown: () => this.repeat() });
    this.addHit({ x: this.lola.x + 10, y: this.lola.y, w: this.lola.w - 20, h: 230, onDown: () => this.repeat() });
    this.addHit({ x: 486, y: 404, w: 146, h: 72, onDown: () => this.sayTray() });
    for (let l = 1; l <= LEVELS; l++) {
      this.levelHits.push(this.addHit({ x: 12 + (l - 1) * 74, y: 10, w: 64, h: 64, round: true, onDown: () => this.pickLevel(l) }));
    }
    const firstMissing = [1, 2, 3].find((l) => !store.hasBadge(badgeId(this.activity, l)));
    this.level = firstMissing ?? 1;
    this.errors = 0;
    this.resetRounds();
    this.startLevel(this.level, (store.current?.done[this.activity] ?? 0) === 0 && this.level === 1);
  }

  // ------------------------------------------------------------------ voice helpers
  /** Speak and remember the line for the repeat button. Interrupts the current line. */
  protected say(...keys: string[]): Promise<void> {
    this.lastVoice = keys;
    this.idleFor = 0;
    return audio.say(...keys);
  }

  protected repeat(): void {
    audio.sfx('click');
    this.idleFor = 0;
    if (this.lastVoice.length) void audio.say(...this.lastVoice);
  }

  private sayTray(): void {
    audio.sfx('click');
    this.trayPulse.v = 1;
    this.tweens.to(this.trayPulse, { v: 0 }, 0.5);
    void audio.say('album_intro');
  }

  /** Call on every meaningful player action (resets the inactivity timer). */
  protected noteAction(): void {
    this.idleFor = 0;
    this.idleStep = 0;
  }

  // ------------------------------------------------------------------ scaffolding
  /** Register a wrong answer. Returns 1 for the first error (verbal hint), 2 for later ones (visual help). */
  protected registerError(): 1 | 2 {
    this.errors++;
    this.noteAction();
    return this.errors >= 2 ? 2 : 1;
  }

  /** Register a right answer: resets the scaffolding. */
  protected registerSuccess(): void {
    this.errors = 0;
    this.noteAction();
  }

  // ------------------------------------------------------------------ levels & badges
  private pickLevel(l: number): void {
    if (this.finishing || this.leaving) return;
    audio.sfx('pop');
    audio.stopVoice();
    this.level = l;
    this.errors = 0;
    this.resetRounds();
    this.noteAction();
    this.startLevel(l, false);
  }

  private resetRounds(): void {
    this.roundsDone = 0;
    this.attempt++;
    this.starPop.i = -1;
  }

  /**
   * Call when a round is solved. `lead` are the game's own success lines (said first).
   * Rounds 1-3: a short cheer, a star lights up, Lola encourages (`ronda_n`) and `next()` builds a new round.
   * Round 4: the last star lights up and the level is complete (`levelDone` voice, badge, next level).
   */
  protected roundComplete(levelDone: string, next: () => void, lead: string[] = []): void {
    if (this.finishing || this.leaving) return;
    const n = Math.min(this.roundsDone + 1, ROUNDS_TO_BADGE);
    this.roundsDone = n;
    this.starPop.i = n - 1;
    this.starPop.v = 0;
    this.tweens.to(this.starPop, { v: 1 }, 0.5, ease.outBack);
    audio.sfx('sparkle');
    const at = this.attempt;
    if (n >= ROUNDS_TO_BADGE) {
      const go = (): void => {
        if (at === this.attempt && !this.leaving) this.levelComplete(levelDone);
      };
      if (lead.length) void this.say(...lead).then(go);
      else go();
      return;
    }
    this.lola.cheer(1.6);
    this.confetti.push(...makeConfetti(30, 125, 104));
    void this.say(...lead, `ronda_${n}`).then(() => {
      if (at !== this.attempt || this.leaving || this.finishing) return;
      this.errors = 0;
      this.noteAction();
      audio.sfx('whoosh');
      this.after(250, () => {
        if (at === this.attempt && !this.leaving) next();
      });
    });
  }

  /** Call when the level is solved: celebrates, awards the badge, then continues. */
  protected levelComplete(doneVoice: string): void {
    if (this.finishing) return;
    this.finishing = true;
    audio.sfx('tada');
    this.lola.cheer(3);
    this.confetti.push(...makeConfetti(90, 440, 200));
    const lvl = this.level;
    void this.say(doneVoice).then(() => {
      if (this.leaving) return;
      // saved right away (the tray hides it while it flies), so skipping the voice can never lose it
      store.awardBadge(badgeId(this.activity, lvl));
      this.flying = { x: 440, y: 200, r: 70, level: lvl };
      audio.sfx('whoosh');
      this.tweens.to(this.flying, { x: 512 + (lvl - 1) * 46, y: 440, r: 18 }, 1.1, ease.inOutQuad, () => {
        audio.sfx('sparkle');
        this.flying = null;
        this.trayPulse.v = 1;
        this.tweens.to(this.trayPulse, { v: 0 }, 0.6);
      });
      void this.say(this.badgeVoice(lvl)).then(() => this.afterBadge());
    });
  }

  private afterBadge(): void {
    if (this.leaving) return;
    if (finaleDue()) {
      // that was the 12th badge: the big album celebration replaces everything else
      if (this.level >= LEVELS) store.complete(this.activity);
      this.leaving = true;
      this.game.go('festejo');
      return;
    }
    if (this.level >= LEVELS) {
      store.complete(this.activity);
      this.leaving = true;
      this.game.go('reward', { activity: this.activity });
      return;
    }
    this.level++;
    this.errors = 0;
    this.resetRounds();
    this.finishing = false;
    this.noteAction();
    audio.sfx('whoosh');
    this.after(500, () => this.startLevel(this.level, false));
  }

  protected leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.stopVoice();
    audio.sfx('pop');
    this.game.go('map');
  }

  onKey(k: string): void {
    if (k === 'Escape') this.leave();
  }

  // ------------------------------------------------------------------ loop
  update(dt: number): void {
    this.lola.update(dt);
    this.confetti = updateConfetti(this.confetti, dt);
    if (this.waitingForPlayer && !this.finishing && !audio.speaking) {
      this.idleFor += dt * 1000;
      if (this.idleFor > IDLE_HINT_MS) {
        this.idleFor = 0;
        this.idleStep++;
        if (this.idleStep >= 2) {
          const help = this.showVisualHelp();
          void this.say(...(Array.isArray(help) ? help : [help]));
        } else void this.say(this.idleHintVoice());
      }
    }
  }

  /** Draw Lola + HUD + effects. Subclasses call it after drawing their background and board. */
  protected drawHud(ctx: CanvasRenderingContext2D): void {
    const zone = zoneOf(this.activity);
    this.lola.draw(ctx, this.t);
    // level buttons (top-left)
    this.levelHits.forEach((h, i) => {
      const l = i + 1;
      const cx = h.x + 32;
      const cy = h.y + 32;
      const cur = l === this.level;
      const s = 1 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fillStyle = cur ? '#fff' : 'rgba(255,255,255,.7)';
      ctx.fill();
      ctx.lineWidth = cur ? 6 : 3;
      ctx.strokeStyle = cur ? zone.color : 'rgba(0,0,0,.2)';
      ctx.stroke();
      text(ctx, String(l), 0, 1, 30, cur ? zone.color : '#8c8170', 'center', '');
      ctx.restore();
      if (store.hasBadge(badgeId(this.activity, l))) badge(ctx, this.activity, l, cx + 22, cy + 22, 11, true);
    });
    this.drawRoundStars(ctx);
    // exit + repeat (same corner, same icons in every activity)
    roundButton(ctx, 62, 440, 32, PALETTE.orange, 'back', this.exitHit.hover, this.exitHit.press);
    roundButton(ctx, 242, 442, 30, PALETTE.purple, 'speaker', this.repeatHit.hover, this.repeatHit.press);
    // badge tray (bottom-right)
    const k = 1 + this.trayPulse.v * 0.08;
    ctx.save();
    ctx.translate(559, 440);
    ctx.scale(k, k);
    roundRect(ctx, -73, -36, 146, 72, 20);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = zone.color;
    ctx.stroke();
    ctx.restore();
    for (let l = 1; l <= LEVELS; l++) {
      const earned = store.hasBadge(badgeId(this.activity, l)) && !(this.flying && this.flying.level === l);
      badge(ctx, this.activity, l, 512 + (l - 1) * 46, 434, 18, earned);
    }
    drawConfetti(ctx, this.confetti);
    if (this.flying) badge(ctx, this.activity, this.flying.level, this.flying.x, this.flying.y, this.flying.r, true);
  }

  /** 4 big stars under the level buttons: how many rounds are done and how many are left for the badge. */
  private drawRoundStars(ctx: CanvasRenderingContext2D): void {
    // a soft strip behind them, so they read on every background
    roundRect(ctx, 14, 80, 210, 48, 24);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = zoneOf(this.activity).color;
    ctx.stroke();
    for (let i = 0; i < ROUNDS_TO_BADGE; i++) {
      const cx = 44 + i * 50;
      const cy = 104;
      const on = i < this.roundsDone;
      const pop = this.starPop.i === i ? this.starPop.v : 1;
      const k = on ? 0.4 + pop * 0.6 + (this.starPop.i === i ? Math.sin(pop * Math.PI) * 0.35 : 0) : 1;
      ctx.save();
      ctx.translate(cx, cy);
      if (on && this.starPop.i === i) ctx.rotate((1 - pop) * -1.2);
      ctx.scale(k, k);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? 9.5 : 22;
        const a = -Math.PI / 2 + (j * Math.PI) / 5;
        if (j) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.fillStyle = on ? '#ffd23f' : '#fff';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = on ? '#e0a100' : 'rgba(90,80,110,.4)';
      ctx.stroke();
      if (on) {
        ctx.beginPath();
        ctx.ellipse(-5, -6, 4, 2.5, -0.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
