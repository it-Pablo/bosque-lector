import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';

/** The guide character. Opens her beak while a voice line plays and bobs gently while idle. */
export class Lola {
  happy = 0; // seconds left showing the happy pose
  private talkPhase = 0;

  constructor(public x: number, public y: number, public w = 200) {}

  update(dt: number): void {
    if (this.happy > 0) this.happy -= dt;
    this.talkPhase += dt;
  }

  cheer(seconds = 2): void {
    this.happy = seconds;
  }

  draw(ctx: CanvasRenderingContext2D, t: number): void {
    const h = this.w * 1.2;
    const bob = Math.sin(t * 2.2) * 3;
    let key = 'lola';
    if (this.happy > 0) key = 'lola_happy';
    else if (audio.speaking && Math.floor(this.talkPhase * 7) % 2 === 0) key = 'lola_talk';
    const squash = this.happy > 0 ? 1 + Math.sin(t * 14) * 0.03 : 1;
    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + h);
    ctx.scale(1 / squash, squash);
    assets.draw(ctx, key, -this.w / 2, -h + bob, this.w, h);
    ctx.restore();
  }

  contains(px: number, py: number): boolean {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.w * 1.2;
  }
}
