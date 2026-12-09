import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { roundButton, roundRect, text, PALETTE, makeConfetti, updateConfetti, drawConfetti, type Confetto } from '../ui/draw';
import { Lola } from '../ui/Lola';
import { ACTIVITIES, LEVELS, badgeId, type ActivityId } from '../data/activities';
import { badge } from '../ui/icons';

/** End of a main game (after level 3): Lola celebrates and shows the 3 badges of that game. */
export class RewardScene extends Scene {
  private lola = new Lola(40, 150, 200);
  private confetti: Confetto[] = [];
  private ok!: Hit;
  private activity: ActivityId;

  constructor(data?: unknown) {
    super();
    this.activity = (data as { activity?: ActivityId })?.activity ?? 'z1_memotest';
  }

  enter(): void {
    this.ok = this.addHit({ x: 520 - 56, y: 410 - 56, w: 112, h: 112, round: true, onDown: () => this.next() });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 240, onDown: () => void audio.say('reward_done', 'reward_album') });
    this.lola.cheer(4);
    audio.sfx('tada');
    this.confetti = makeConfetti(120, W / 2, 140);
    this.after(500, () => void audio.say('reward_done', 'reward_album'));
  }

  private next(): void {
    audio.stopVoice();
    audio.sfx('pop');
    this.game.go('map');
  }

  update(dt: number): void {
    this.lola.update(dt);
    this.confetti = updateConfetti(this.confetti, dt);
    if (this.confetti.length < 40 && Math.random() < dt * 2) this.confetti.push(...makeConfetti(20, Math.random() * W, -10));
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    text(ctx, '¡Muy bien!', W / 2, 62, 58, '#ffe14a', 'center', '#5a2f8c');
    this.lola.draw(ctx, this.t);
    roundRect(ctx, 270, 130, 350, 190, 28);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.wood;
    ctx.stroke();
    text(ctx, ACTIVITIES[this.activity].name, 445, 158, 20, PALETTE.ink, 'center', '', 320);
    for (let l = 1; l <= LEVELS; l++) {
      const bounce = Math.sin(this.t * 4 + l) * 4;
      badge(ctx, this.activity, l, 330 + (l - 1) * 115, 228 + bounce, 40, store.hasBadge(badgeId(this.activity, l)));
    }
    drawConfetti(ctx, this.confetti);
    const s = 1 + Math.sin(this.t * 4) * 0.05;
    ctx.save();
    ctx.translate(520, 410);
    ctx.scale(s, s);
    roundButton(ctx, 0, 0, 52, PALETTE.green, 'check', this.ok.hover, this.ok.press);
    ctx.restore();
  }
}
