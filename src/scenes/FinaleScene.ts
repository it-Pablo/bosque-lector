import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { ease } from '../engine/Tween';
import { roundButton, roundRect, star, text, PALETTE, makeConfetti, updateConfetti, drawConfetti, type Confetto } from '../ui/draw';
import { Lola } from '../ui/Lola';
import { badge } from '../ui/icons';
import { FINALE_DONE, LEVELS, ZONES } from '../data/activities';

/**
 * Full album (12/12 badges): the big celebration (GAME_DESIGN.md §2.4).
 * Shown once, right after the 12th badge is earned; it can be replayed from the album's trophy.
 */
export class FinaleScene extends Scene {
  private lola = new Lola(14, 176, 170);
  private confetti: Confetto[] = [];
  private pops: { s: number }[] = [];
  private trophy = { s: 0 };
  private ok!: Hit;
  private shown = 0;

  enter(): void {
    if (store.current && !(store.current.done[FINALE_DONE] ?? 0)) store.complete(FINALE_DONE);
    this.ok = this.addHit({ x: 574 - 52, y: 424 - 52, w: 104, h: 104, round: true, onDown: () => this.next() });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 200, onDown: () => this.speak() });
    this.lola.cheer(6);
    audio.sfx('tada');
    this.confetti = makeConfetti(140, W / 2, 120);
    // the 12 badges pop in one by one, then the trophy
    for (let i = 0; i < ZONES.length * LEVELS; i++) {
      const p = { s: 0 };
      this.pops.push(p);
      this.after(500 + i * 180, () => {
        this.shown = i + 1;
        audio.sfx(i % 3 === 2 ? 'match' : 'sparkle');
        this.tweens.to(p, { s: 1 }, 0.4, ease.outBack);
      });
    }
    this.after(500 + ZONES.length * LEVELS * 180 + 200, () => {
      audio.sfx('tada');
      this.tweens.to(this.trophy, { s: 1 }, 0.6, ease.outBack);
      this.confetti.push(...makeConfetti(90, 420, 230));
    });
    this.after(400, () => this.speak());
  }

  private speak(): void {
    this.lola.cheer(4);
    void audio.say('fin_1', 'fin_2');
  }

  private next(): void {
    audio.stopVoice();
    audio.sfx('pop');
    this.game.go('album');
  }

  onKey(k: string): void {
    if (k === 'Escape' || k === 'Enter') this.next();
  }

  update(dt: number): void {
    this.lola.update(dt);
    if (this.lola.happy < 1) this.lola.cheer(2);
    this.confetti = updateConfetti(this.confetti, dt);
    // fireworks: bursts keep coming from the top
    if (this.confetti.length < 80 && Math.random() < dt * 2.5) this.confetti.push(...makeConfetti(26, 120 + Math.random() * 480, 40 + Math.random() * 80));
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    // light rays behind everything
    ctx.save();
    ctx.translate(420, 220);
    ctx.rotate(this.t * 0.15);
    ctx.fillStyle = 'rgba(255,240,160,.35)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-40, -420);
      ctx.lineTo(40, -420);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const wob = Math.sin(this.t * 3) * 3;
    text(ctx, '¡Álbum completo!', W / 2 + 60, 44 + wob, 46, '#ffe14a', 'center', '#5a2f8c', 500);
    this.lola.draw(ctx, this.t);
    // the player, with a crown
    const av = `av_${store.current?.animal ?? 'zorro'}`;
    ctx.save();
    ctx.translate(100, 112);
    roundRect(ctx, -44, -44, 88, 88, 20);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffc928';
    ctx.stroke();
    assets.draw(ctx, av, -40, -40, 80, 80);
    ctx.beginPath();
    ctx.moveTo(-30, -44);
    ctx.lineTo(-34, -74);
    ctx.lineTo(-16, -58);
    ctx.lineTo(0, -80);
    ctx.lineTo(16, -58);
    ctx.lineTo(34, -74);
    ctx.lineTo(30, -44);
    ctx.closePath();
    ctx.fillStyle = '#ffc928';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b8860b';
    ctx.stroke();
    ctx.restore();
    // the 12 badges, one row per zone
    roundRect(ctx, 228, 80, 380, 300, 26);
    ctx.fillStyle = 'rgba(255,248,232,.94)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.wood;
    ctx.stroke();
    ZONES.forEach((z, row) => {
      for (let l = 1; l <= LEVELS; l++) {
        const i = row * LEVELS + l - 1;
        const s = this.pops[i]?.s ?? 0;
        if (s <= 0.01) continue;
        const cx = 290 + (l - 1) * 82;
        const cy = 120 + row * 74 + Math.sin(this.t * 4 + i) * 3;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        badge(ctx, z.main, l, 0, 0, 30, true);
        ctx.restore();
      }
    });
    // trophy
    if (this.trophy.s > 0.01) {
      ctx.save();
      ctx.translate(560, 236);
      ctx.scale(this.trophy.s, this.trophy.s);
      ctx.rotate(Math.sin(this.t * 2) * 0.05);
      drawTrophy(ctx);
      ctx.restore();
    }
    drawConfetti(ctx, this.confetti);
    // counter 12/12 for grown-ups (no reading needed to play)
    text(ctx, `${this.shown} / 12`, 418, 400, 22, '#fff', 'center', PALETTE.ink);
    const s = 1 + Math.sin(this.t * 4) * 0.05;
    ctx.save();
    ctx.translate(574, 424);
    ctx.scale(s, s);
    roundButton(ctx, 0, 0, 46, PALETTE.green, 'check', this.ok.hover, this.ok.press);
    ctx.restore();
  }
}

export function drawTrophy(ctx: CanvasRenderingContext2D, k = 1): void {
  ctx.save();
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#a8740a';
  // handles
  ctx.beginPath();
  ctx.arc(-34, -34, 16, Math.PI * 0.5, Math.PI * 1.5);
  ctx.moveTo(34, -50);
  ctx.arc(34, -34, 16, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.lineWidth = 4;
  // cup
  ctx.beginPath();
  ctx.moveTo(-38, -58);
  ctx.lineTo(38, -58);
  ctx.quadraticCurveTo(36, -6, 0, 6);
  ctx.quadraticCurveTo(-36, -6, -38, -58);
  ctx.fillStyle = '#ffc928';
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-7, 4, 14, 22);
  ctx.strokeRect(-7, 4, 14, 22);
  roundRect(ctx, -28, 26, 56, 16, 5);
  ctx.fillStyle = '#8a5a33';
  ctx.fill();
  ctx.stroke();
  star(ctx, 0, -30, 16, 7, '#fff6c2');
  ctx.restore();
}
