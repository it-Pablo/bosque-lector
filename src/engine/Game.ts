import { Scene } from './Scene';

export const W = 640;
export const H = 480;

type SceneFactory = (data?: unknown) => Scene;

/**
 * Owns the canvas and the main loop.
 * The game is authored in a logical 640x480 space. Every frame the context transform maps that space
 * onto the real backing store (window size x devicePixelRatio), so vector drawing stays sharp at any size.
 */
export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** logical -> CSS pixels */
  scale = 1;
  offX = 0;
  offY = 0;
  private dpr = 1;
  private scenes = new Map<string, SceneFactory>();
  private current: Scene | null = null;
  private next: { key: string; data?: unknown } | null = null;
  private fade = 0; // 0 = clear, 1 = black
  private fadeDir: -1 | 0 | 1 = 0;
  private last = 0;
  time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D not available');
    this.ctx = ctx;
    window.addEventListener('resize', () => this.resize());
    this.resize();
    canvas.addEventListener('pointerdown', (e) => this.onPointer(e, 'down'));
    canvas.addEventListener('pointermove', (e) => this.onPointer(e, 'move'));
    canvas.addEventListener('pointerup', (e) => this.onPointer(e, 'up'));
    window.addEventListener('keydown', (e) => {
      if (e.key === 'f' || e.key === 'F') this.toggleFullscreen();
      this.current?.onKey(e.key);
    });
  }

  register(key: string, factory: SceneFactory): void {
    this.scenes.set(key, factory);
  }

  /** Switch scene with a short fade (black) transition. */
  go(key: string, data?: unknown): void {
    if (!this.scenes.has(key)) throw new Error(`Unknown scene ${key}`);
    if (!this.current) {
      this.enter(key, data);
      return;
    }
    this.next = { key, data };
    this.fadeDir = 1;
  }

  private enter(key: string, data?: unknown): void {
    this.current?.exit();
    const scene = this.scenes.get(key)!(data);
    scene.game = this;
    this.current = scene;
    scene.enter();
  }

  start(): void {
    const loop = (t: number) => {
      const dt = this.last ? Math.min((t - this.last) / 1000, 0.1) : 0;
      this.last = t;
      this.time += dt;
      this.step(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private step(dt: number): void {
    if (this.fadeDir !== 0) {
      this.fade += this.fadeDir * dt * 5; // ~200 ms each way
      if (this.fadeDir === 1 && this.fade >= 1) {
        this.fade = 1;
        if (this.next) this.enter(this.next.key, this.next.data);
        this.next = null;
        this.fadeDir = -1;
      } else if (this.fadeDir === -1 && this.fade <= 0) {
        this.fade = 0;
        this.fadeDir = 0;
      }
    }
    this.current?.tick(dt);

    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d2b22';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const k = this.scale * this.dpr;
    ctx.setTransform(k, 0, 0, k, this.offX * this.dpr, this.offY * this.dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    this.current?.draw(ctx);
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(20,30,25,${this.fade})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  get transitioning(): boolean {
    return this.fadeDir !== 0;
  }

  private resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    this.scale = Math.min(cw / W, ch / H);
    this.offX = Math.round((cw - W * this.scale) / 2);
    this.offY = Math.round((ch - H * this.scale) / 2);
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.canvas.width = Math.round(cw * this.dpr);
    this.canvas.height = Math.round(ch * this.dpr);
  }

  /** CSS client coords -> logical 640x480 coords */
  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - this.offX) / this.scale, y: (clientY - r.top - this.offY) / this.scale };
  }

  private onPointer(e: PointerEvent, kind: 'down' | 'move' | 'up'): void {
    const p = this.toLogical(e.clientX, e.clientY);
    if (kind === 'down') {
      e.preventDefault();
      if (this.transitioning) return;
      this.current?.pointerDown(p.x, p.y);
    } else if (kind === 'move') {
      const hot = this.current?.pointerMove(p.x, p.y) ?? false;
      this.canvas.style.cursor = hot ? 'pointer' : 'default';
    } else {
      this.current?.pointerUp(p.x, p.y);
    }
  }

  toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }
}
