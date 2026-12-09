import { Scene, type Hit } from '../engine/Scene';
import { assets } from '../engine/Assets';
import { audio } from '../engine/Audio';
import { store, ANIMALS, ANIMAL_LABEL, type AnimalId, type Player } from '../engine/Storage';
import { W, H } from '../engine/Game';
import { roundButton, roundRect, text, PALETTE, icon } from '../ui/draw';
import { ease } from '../engine/Tween';

/**
 * Player selection without reading: each player is an animal picture.
 * - "who" mode: existing players + a big "+" card
 * - "new" mode: pick one of 6 animals for a new player
 */
export class SignInScene extends Scene {
  private mode: 'who' | 'new' = 'who';
  private cards: { hit: Hit; animal: AnimalId; player?: Player; plus?: boolean; pop: { s: number } }[] = [];
  private back?: Hit;

  enter(): void {
    this.setMode(store.players.length ? 'who' : 'new');
  }

  private setMode(m: 'who' | 'new'): void {
    this.mode = m;
    this.hits = [];
    this.cards = [];
    const slots: { animal: AnimalId; player?: Player; plus?: boolean }[] =
      m === 'who'
        ? [...store.players.map((p) => ({ animal: p.animal, player: p })), ...(store.full ? [] : [{ animal: 'zorro' as AnimalId, plus: true }])]
        : ANIMALS.map((a) => ({ animal: a }));
    const cols = 3;
    const size = 132;
    const gapX = 40;
    const gapY = 26;
    const rows = Math.ceil(slots.length / cols);
    const startX = (W - (cols * size + (cols - 1) * gapX)) / 2;
    const startY = 118 + (rows === 1 ? 70 : 0);
    slots.forEach((s, i) => {
      const x = startX + (i % cols) * (size + gapX);
      const y = startY + Math.floor(i / cols) * (size + gapY + 22);
      const pop = { s: 0 };
      this.tweens.to(pop, { s: 1 }, 0.45 + i * 0.06, ease.outBack);
      const hit = this.addHit({ x, y, w: size, h: size, onDown: () => this.pick(s.animal, s.player, s.plus) });
      this.cards.push({ hit, pop, ...s });
    });
    if (m === 'new' && store.players.length) {
      this.back = this.addHit({ x: 16, y: 404, w: 64, h: 64, round: true, onDown: () => this.setMode('who') });
    } else this.back = undefined;
    void audio.say(m === 'who' ? 'signin_who' : 'signin_new');
  }

  private pick(animal: AnimalId, player?: Player, plus?: boolean): void {
    audio.sfx('pop');
    if (plus) return this.setMode('new');
    const p = player ?? store.create(animal);
    store.select(p);
    this.hits = []; // lock input while greeting
    void audio.say(`hello_${p.animal}`).then(() => this.game.go('map'));
  }

  draw(ctx: CanvasRenderingContext2D): void {
    assets.draw(ctx, 'bg_forest', 0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, this.mode === 'who' ? '¿Quién juega?' : 'Elegí tu animalito', W / 2, 62, 40, '#fff', 'center', '#5a2f8c');
    for (const c of this.cards) {
      const { x, y, w, h } = c.hit;
      const s = c.pop.s * (1 + (c.hit.hover ? 0.06 : 0) - (c.hit.press ?? 0) * 0.1);
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(s, s);
      roundRect(ctx, -w / 2, -h / 2 + 5, w, h, 26);
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      ctx.fill();
      roundRect(ctx, -w / 2, -h / 2, w, h, 26);
      ctx.fillStyle = c.plus ? PALETTE.green : '#fff';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = c.hit.hover ? PALETTE.orange : '#e9dcc0';
      ctx.stroke();
      if (c.plus) icon(ctx, 'plus', 0, 0, 80);
      else assets.draw(ctx, `av_${c.animal}`, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
      ctx.restore();
      if (!c.plus && c.pop.s > 0.9) {
        const label = ANIMAL_LABEL[c.animal];
        const stars = c.player ? c.player.badges.length : 0;
        text(ctx, label + (stars ? `  ★${stars}` : ''), x + w / 2, y + h + 18, 18, '#fff', 'center', PALETTE.ink, w + 24);
      }
    }
    if (this.back) roundButton(ctx, 48, 436, 32, PALETTE.orange, 'back', this.back.hover, this.back.press);
  }
}
