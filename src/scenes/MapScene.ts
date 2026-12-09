import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { text, roundRect, PALETTE } from '../ui/draw';
import { ACTIVITIES, LEVELS, ZONES, badgeId, type ActivityId, type ZoneDef } from '../data/activities';
import { activityIcon, albumIcon, sparkle } from '../ui/icons';
import { Lola } from '../ui/Lola';

let introPlayed = false;

interface Entry {
  zone: ZoneDef;
  id: ActivityId;
  kind: 'principal' | 'secundario';
  hit: Hit;
  wobble: { v: number };
}

/**
 * Central map (GAME_DESIGN.md §2.5): every zone shows two entry points —
 * the main game (big medallion + badge strip) and the secondary game (small dashed button with a sparkle).
 */
export class MapScene extends Scene {
  private entries: Entry[] = [];
  private people!: Hit;
  private album!: Hit;
  private lola = new Lola(268, 168, 104);
  private busy = false;

  enter(): void {
    for (const z of ZONES) {
      for (const kind of ['principal', 'secundario'] as const) {
        const at = kind === 'principal' ? z.mainAt : z.sideAt;
        const r = kind === 'principal' ? 46 : 36;
        const id = kind === 'principal' ? z.main : z.side;
        const wobble = { v: 0 };
        const hit = this.addHit({ x: at.x - r, y: at.y - r, w: r * 2, h: r * 2, round: true, onDown: () => this.open(z, id, wobble) });
        this.entries.push({ zone: z, id, kind, hit, wobble });
      }
    }
    this.people = this.addHit({ x: 8, y: 8, w: 76, h: 76, onDown: () => this.game.go('signin') });
    this.album = this.addHit({ x: 556, y: 8, w: 76, h: 76, onDown: () => this.openAlbum() });
    this.addHit({ x: this.lola.x, y: this.lola.y, w: this.lola.w, h: 125, onDown: () => void audio.say('map_intro') });
    if (!introPlayed) {
      introPlayed = true;
      this.after(400, () => void audio.say('map_intro'));
    }
  }

  private open(z: ZoneDef, id: ActivityId, wobble: { v: number }): void {
    if (this.busy) return;
    const a = ACTIVITIES[id];
    audio.sfx('pop');
    if (!a.scene) {
      wobble.v = 1;
      this.tweens.to(wobble, { v: 0 }, 0.8);
      void audio.say(z.voice, a.voice, 'map_soon');
      return;
    }
    this.busy = true;
    void audio.say(a.voice);
    this.after(650, () => this.game.go(a.scene!));
  }

  private openAlbum(): void {
    if (this.busy) return;
    this.busy = true;
    audio.sfx('pop');
    this.game.go('album');
  }

  update(dt: number): void {
    this.lola.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_map', 0, 0, W, H);
    for (const z of ZONES) {
      roundRect(ctx, z.labelAt.x - 62, z.labelAt.y - 15, 124, 30, 15);
      ctx.fillStyle = z.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      text(ctx, z.name, z.labelAt.x, z.labelAt.y + 1, 18, '#fff', 'center', '', 112);
    }
    for (const e of this.entries) (e.kind === 'principal' ? this.drawMain(ctx, e) : this.drawSide(ctx, e));
    this.lola.draw(ctx, this.t);
    this.drawPlayer(ctx);
    this.drawAlbumButton(ctx);
  }

  private feedbackScale(e: Entry, idle: number): number {
    return 1 + (e.hit.hover ? 0.08 : 0) - (e.hit.press ?? 0) * 0.12 + idle;
  }

  private drawMain(ctx: CanvasRenderingContext2D, e: Entry): void {
    const playable = !!ACTIVITIES[e.id].scene;
    const cx = e.hit.x + e.hit.w / 2;
    const cy = e.hit.y + e.hit.h / 2;
    const s = this.feedbackScale(e, playable ? Math.sin(this.t * 2 + e.zone.n) * 0.025 : 0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(e.wobble.v * 18) * 0.12 * e.wobble.v);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 5, 44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = e.zone.color;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    activityIcon(ctx, e.id, 0, -6, 62, playable ? 1 : 0.6);
    // badge strip: one mini badge per level
    roundRect(ctx, -40, 30, 80, 26, 13);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = e.zone.color;
    ctx.stroke();
    for (let l = 1; l <= LEVELS; l++) {
      const earned = store.hasBadge(badgeId(e.id, l));
      const bx = (l - 2) * 24;
      ctx.beginPath();
      ctx.arc(bx, 43, 9, 0, Math.PI * 2);
      ctx.fillStyle = earned ? '#ffd23f' : '#e6e0d4';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = earned ? '#c99410' : '#c9bfae';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSide(ctx: CanvasRenderingContext2D, e: Entry): void {
    const playable = !!ACTIVITIES[e.id].scene;
    const cx = e.hit.x + e.hit.w / 2;
    const cy = e.hit.y + e.hit.h / 2;
    const s = this.feedbackScale(e, 0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(e.wobble.v * 18) * 0.12 * e.wobble.v);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 4, 34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = playable ? -this.t * 14 : 0;
    ctx.strokeStyle = e.zone.color;
    ctx.stroke();
    ctx.setLineDash([]);
    activityIcon(ctx, e.id, 0, 2, 44, playable ? 1 : 0.55);
    // creative sparkle badge (no progress, no rewards)
    const tw = 1 + Math.sin(this.t * 3 + e.zone.n) * 0.15;
    sparkle(ctx, 24, -24, 13 * tw, '#fff');
    sparkle(ctx, 24, -24, 10 * tw, PALETTE.orange);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = store.current;
    const s = 1 + (this.people.hover ? 0.06 : 0) - (this.people.press ?? 0) * 0.1;
    ctx.save();
    ctx.translate(46, 46);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.purple;
    ctx.stroke();
    if (p) assets.draw(ctx, `av_${p.animal}`, -32, -32, 64, 64);
    ctx.restore();
  }

  private drawAlbumButton(ctx: CanvasRenderingContext2D): void {
    const s = 1 + (this.album.hover ? 0.06 : 0) - (this.album.press ?? 0) * 0.1;
    ctx.save();
    ctx.translate(594, 46);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.wood;
    ctx.stroke();
    albumIcon(ctx, 0, 0, 56);
    const n = store.current?.badges.length ?? 0;
    if (n > 0) {
      ctx.beginPath();
      ctx.arc(24, 24, 14, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.green;
      ctx.fill();
      text(ctx, String(n), 24, 25, 16, '#fff', 'center', '');
    }
    ctx.restore();
  }
}
