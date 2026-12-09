import { Scene } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { roundButton, text, roundRect, PALETTE } from '../ui/draw';

/** Loads manifest, art and voices, then waits for one tap (browsers need a gesture to start audio). */
export class BootScene extends Scene {
  private progress = 0;
  private ready = false;
  private error = '';

  enter(): void {
    store.load();
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      await assets.loadManifest();
      await assets.loadImages((k) => (this.progress = k * 0.4));
      await audio.loadVoices((k) => (this.progress = 0.4 + k * 0.6));
      this.progress = 1;
      this.ready = true;
      this.addHit({ x: W / 2 - 70, y: 250, w: 140, h: 140, round: true, onDown: () => void this.start() });
      if (assets.failed.length) console.warn('Missing images:', assets.failed);
      if (audio.missing.length) console.info('Voices without audio file (Web Speech fallback):', audio.missing);
    } catch (e) {
      this.error = 'No se pudieron cargar los recursos.';
      console.error(e);
    }
  }

  private async start(): Promise<void> {
    await audio.unlock();
    audio.sfx('pop');
    this.game.go('title');
  }

  onKey(key: string): void {
    if (this.ready && (key === 'Enter' || key === ' ')) void this.start();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const bg = assets.img('bg_forest');
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    else {
      ctx.fillStyle = '#9fe0ff';
      ctx.fillRect(0, 0, W, H);
    }
    text(ctx, 'El Bosque de Lola', W / 2, 120, 54, '#fff', 'center', PALETTE.ink, 600);
    if (this.error) {
      text(ctx, this.error, W / 2, 300, 22, '#fff');
      return;
    }
    if (!this.ready) {
      roundRect(ctx, 170, 300, 300, 28, 14);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fill();
      roundRect(ctx, 174, 304, 292 * this.progress, 20, 10);
      ctx.fillStyle = PALETTE.green;
      ctx.fill();
      return;
    }
    const h = this.hits[0];
    const pulse = 1 + Math.sin(this.t * 4) * 0.04;
    ctx.save();
    ctx.translate(W / 2, 320);
    ctx.scale(pulse, pulse);
    roundButton(ctx, 0, 0, 70, PALETTE.green, 'play', h?.hover, h?.press);
    ctx.restore();
  }
}
