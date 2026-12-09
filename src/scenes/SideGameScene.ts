import { Scene, type Hit } from '../engine/Scene';
import { audio } from '../engine/Audio';
import { roundButton, PALETTE } from '../ui/draw';
import type { ActivityId } from '../data/activities';

/**
 * Base for the 4 secondary games (GAME_DESIGN.md §2.3): free play, no badges, no score, no progress bar.
 * Provides the shared exit (bottom-left) and repeat-instruction (next to it) buttons.
 */
export abstract class SideGameScene extends Scene {
  abstract readonly activity: ActivityId;
  protected lastVoice: string[] = [];
  protected leaving = false;
  private exitHit!: Hit;
  private repeatHit!: Hit;

  /** Adds the shared buttons. Call first in enter() so the board's hits sit on top of them. */
  protected addSharedButtons(): void {
    this.exitHit = this.addHit({ x: 0, y: 400, w: 200, h: 80, onDown: () => this.leave() });
    this.repeatHit = this.addHit({ x: 210, y: 410, w: 64, h: 64, round: true, onDown: () => this.repeat() });
  }

  protected say(...keys: string[]): Promise<void> {
    this.lastVoice = keys;
    return audio.say(...keys);
  }

  protected repeat(): void {
    audio.sfx('click');
    if (this.lastVoice.length) void audio.say(...this.lastVoice);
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

  protected drawSharedButtons(ctx: CanvasRenderingContext2D): void {
    roundButton(ctx, 62, 440, 32, PALETTE.orange, 'back', this.exitHit.hover, this.exitHit.press);
    roundButton(ctx, 242, 442, 30, PALETTE.purple, 'speaker', this.repeatHit.hover, this.repeatHit.press);
  }
}
