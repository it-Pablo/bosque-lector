import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { W, H } from '../engine/Game';
import { roundButton, text, PALETTE, star } from '../ui/draw';
import { Lola } from '../ui/Lola';
import { ease } from '../engine/Tween';

export class TitleScene extends Scene {
  private lola = new Lola(60, 196, 190);
  private play!: Hit;
  private titleY = { v: -80 };
  private fsBtn!: Hit;

  enter(): void {
    this.tweens.to(this.titleY, { v: 110 }, 0.9, ease.outBack);
    this.play = this.addHit({ x: 400 - 72, y: 300 - 72, w: 144, h: 144, round: true, onDown: () => this.next() });
    this.fsBtn = this.addHit({ x: 584, y: 8, w: 48, h: 48, onDown: () => this.game.toggleFullscreen() });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 230, onDown: () => void audio.say('title_welcome', 'title_play') });
    this.after(600, () => void audio.say('title_welcome', 'title_play'));
  }

  private next(): void {
    audio.stopVoice();
    audio.sfx('pop');
    this.game.go('signin');
  }

  onKey(key: string): void {
    if (key === 'Enter' || key === ' ') this.next();
  }

  update(dt: number): void {
    this.lola.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    // title banner
    ctx.save();
    ctx.translate(W / 2, this.titleY.v);
    ctx.rotate(Math.sin(this.t * 1.5) * 0.015);
    text(ctx, 'El Bosque de Lola', 0, 0, 60, '#ffe14a', 'center', '#5a2f8c', 600);
    text(ctx, 'Formas · Letras · Números', 0, 52, 22, '#fff', 'center', '#2f6f3a');
    ctx.restore();
    for (let i = 0; i < 3; i++) star(ctx, 120 + i * 200, 40 + Math.sin(this.t * 2 + i) * 6, 10, 4.5, '#fff8b0');
    this.lola.draw(ctx, this.t);
    const pulse = 1 + Math.sin(this.t * 4) * 0.05;
    ctx.save();
    ctx.translate(400, 300);
    ctx.scale(pulse, pulse);
    roundButton(ctx, 0, 0, 72, PALETTE.green, 'play', this.play.hover, this.play.press);
    ctx.restore();
    // fullscreen toggle (for grown-ups)
    ctx.globalAlpha = this.fsBtn.hover ? 1 : 0.7;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.strokeRect(596, 20, 24, 24);
    ctx.globalAlpha = 1;
  }
}
