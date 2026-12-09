import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { roundButton, roundRect, text, PALETTE } from '../ui/draw';
import { ACTIVITIES, LEVELS, ZONES, badgeId, type ActivityId } from '../data/activities';
import { badge } from '../ui/icons';
import { albumComplete, finaleDue } from '../core/album';
import { drawTrophy } from './FinaleScene';

/** Central album (GAME_DESIGN.md §2.4): one row per zone, 3 badges per main game. */
export class AlbumScene extends Scene {
  private slots: { id: ActivityId; level: number; hit: Hit; pop: { s: number } }[] = [];
  private back!: Hit;
  private repeat!: Hit;
  private trophy: Hit | null = null;

  enter(): void {
    ZONES.forEach((z, row) => {
      for (let l = 1; l <= LEVELS; l++) {
        const cx = 300 + (l - 1) * 112;
        const cy = 108 + row * 86;
        const pop = { s: 1 };
        const hit = this.addHit({ x: cx - 40, y: cy - 40, w: 80, h: 80, round: true, onDown: () => this.tap(z.main, l, pop) });
        this.slots.push({ id: z.main, level: l, hit, pop });
      }
    });
    this.back = this.addHit({ x: 0, y: 400, w: 200, h: 80, onDown: () => this.leave() });
    const intro = albumComplete() ? 'album_full' : 'album_intro';
    this.repeat = this.addHit({ x: 210, y: 410, w: 64, h: 64, round: true, onDown: () => void audio.say(intro) });
    if (finaleDue()) {
      // full album that was never celebrated (e.g. badges from an older version): celebrate now
      this.after(200, () => this.game.go('festejo'));
      return;
    }
    if (albumComplete()) {
      // the trophy replays the big celebration
      this.trophy = this.addHit({ x: 552, y: 16, w: 64, h: 64, round: true, onDown: () => this.replay() });
    }
    this.after(300, () => void audio.say(intro));
  }

  private replay(): void {
    audio.stopVoice();
    audio.sfx('tada');
    this.game.go('festejo');
  }

  private tap(id: ActivityId, level: number, pop: { s: number }): void {
    audio.sfx('click');
    pop.s = 1.25;
    this.tweens.to(pop, { s: 1 }, 0.35);
    const earned = store.hasBadge(badgeId(id, level));
    void audio.say(ACTIVITIES[id].voice, `nivel_${level}`, ...(earned ? [] : ['album_empty']));
  }

  private leave(): void {
    audio.stopVoice();
    audio.sfx('pop');
    this.game.go('map');
  }

  onKey(k: string): void {
    if (k === 'Escape') this.leave();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    roundRect(ctx, 20, 14, 600, 384, 26);
    ctx.fillStyle = 'rgba(255,248,232,.94)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.wood;
    ctx.stroke();
    text(ctx, 'Mi álbum', W / 2, 42, 30, '#fff', 'center', '#8a2e1f');
    ZONES.forEach((z, row) => {
      const cy = 108 + row * 86;
      roundRect(ctx, 40, cy - 20, 170, 40, 20);
      ctx.fillStyle = z.color;
      ctx.fill();
      text(ctx, z.name, 125, cy + 1, 19, '#fff', 'center', '', 156);
    });
    for (const s of this.slots) {
      const cx = s.hit.x + 40;
      const cy = s.hit.y + 40;
      const k = s.pop.s * (1 + (s.hit.hover ? 0.06 : 0));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      badge(ctx, s.id, s.level, 0, -4, 30, store.hasBadge(badgeId(s.id, s.level)));
      ctx.restore();
    }
    if (this.trophy) {
      const h = this.trophy;
      const k = 1 + Math.sin(this.t * 4) * 0.05 + (h.hover ? 0.06 : 0) - (h.press ?? 0) * 0.12;
      ctx.save();
      ctx.translate(584, 48);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fillStyle = '#5a2f8c';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffc928';
      ctx.stroke();
      ctx.translate(0, 10);
      drawTrophy(ctx, 0.42);
      ctx.restore();
    }
    roundButton(ctx, 62, 440, 32, PALETTE.orange, 'back', this.back.hover, this.back.press);
    roundButton(ctx, 242, 442, 30, PALETTE.purple, 'speaker', this.repeat.hover, this.repeat.press);
  }
}
