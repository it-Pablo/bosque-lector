import type { Game } from './Game';
import { Tweens } from './Tween';

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  /** circle hit test instead of rectangle */
  round?: boolean;
  enabled?: () => boolean;
  onDown: () => void;
  /** set by the scene while the pointer is over it */
  hover?: boolean;
  /** scale factor animated on press (feedback < 100 ms) */
  press?: number;
}

/** Base class: every screen and mini-game is its own Scene subclass in its own file. */
export abstract class Scene {
  game!: Game;
  readonly tweens = new Tweens();
  protected hits: Hit[] = [];
  t = 0;

  enter(): void {}
  exit(): void {
    this.tweens.clear();
  }
  update(_dt: number): void {}
  abstract draw(ctx: CanvasRenderingContext2D): void;
  onKey(_key: string): void {}

  tick(dt: number): void {
    this.t += dt;
    this.tweens.update(dt);
    for (const h of this.hits) if (h.press !== undefined && h.press > 0) h.press = Math.max(0, h.press - dt * 4);
    this.update(dt);
  }

  addHit(h: Hit): Hit {
    h.press = 0;
    this.hits.push(h);
    return h;
  }

  removeHit(h: Hit): void {
    this.hits = this.hits.filter((x) => x !== h);
  }

  protected inside(h: Hit, x: number, y: number): boolean {
    if (h.enabled && !h.enabled()) return false;
    if (h.round) {
      const r = h.w / 2;
      const dx = x - (h.x + r);
      const dy = y - (h.y + h.h / 2);
      return dx * dx + dy * dy <= r * r;
    }
    return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
  }

  pointerDown(x: number, y: number): void {
    // last added = topmost
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (this.inside(h, x, y)) {
        h.press = 1;
        h.onDown();
        return;
      }
    }
    this.onBackgroundDown(x, y);
  }

  onBackgroundDown(_x: number, _y: number): void {}

  pointerMove(x: number, y: number): boolean {
    let any = false;
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      h.hover = !any && this.inside(h, x, y);
      any = any || h.hover;
    }
    return any;
  }

  pointerUp(_x: number, _y: number): void {}

  /** Run fn after ms (cancelled automatically when the scene exits). */
  after(ms: number, fn: () => void): void {
    this.tweens.after(ms / 1000, fn);
  }
}
