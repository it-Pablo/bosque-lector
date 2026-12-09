export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inQuad: (t: number) => t * t,
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) =>
    t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

interface Job {
  elapsed: number;
  duration: number;
  step?: (k: number) => void;
  done?: () => void;
  ease: Ease;
}

/** Minimal tween/timer list owned by a scene. */
export class Tweens {
  private jobs: Job[] = [];

  /** Animate numeric properties of obj to the given values. */
  to<T extends object>(obj: T, props: Partial<Record<keyof T, number>>, seconds: number, e: Ease = ease.outQuad, done?: () => void): void {
    const from: Record<string, number> = {};
    const target = props as Record<string, number>;
    const o = obj as unknown as Record<string, number>;
    for (const k of Object.keys(target)) from[k] = o[k];
    this.jobs.push({
      elapsed: 0,
      duration: Math.max(seconds, 0.0001),
      ease: e,
      step: (k) => {
        for (const key of Object.keys(target)) o[key] = from[key] + (target[key] - from[key]) * k;
      },
      done,
    });
  }

  after(seconds: number, done: () => void): void {
    this.jobs.push({ elapsed: 0, duration: seconds, ease: ease.linear, done });
  }

  update(dt: number): void {
    const finished: Job[] = [];
    for (const j of [...this.jobs]) {
      j.elapsed += dt;
      const k = Math.min(j.elapsed / j.duration, 1);
      j.step?.(j.ease(k));
      if (k >= 1) finished.push(j);
    }
    if (finished.length) {
      this.jobs = this.jobs.filter((j) => !finished.includes(j));
      for (const j of finished) j.done?.();
    }
  }

  clear(): void {
    this.jobs = [];
  }
}
