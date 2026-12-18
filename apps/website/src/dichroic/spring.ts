export const MASS_OMEGA = 17;
export const MASS_ZETA = 0.62;

export class SpringValue {
  value: number;
  target: number;
  velocity = 0;
  readonly omega: number;
  readonly zeta: number;

  constructor(initial = 0, omega = MASS_OMEGA, zeta = MASS_ZETA) {
    this.value = initial;
    this.target = initial;
    this.omega = omega;
    this.zeta = zeta;
  }

  get isSettled(): boolean {
    return Math.abs(this.value - this.target) < 0.001 && Math.abs(this.velocity) < 0.001;
  }

  setTarget(next: number, instant = false): void {
    this.target = next;
    if (instant) {
      this.value = next;
      this.velocity = 0;
    }
  }

  step(dt: number): boolean {
    if (this.isSettled) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }

    const cdt = Math.min(Math.max(dt, 0.001), 0.05);
    const x0 = this.value - this.target;
    const v0 = this.velocity;
    const w = this.omega;
    const z = this.zeta;

    if (z < 1.0) {
      const wd = w * Math.sqrt(1 - z * z);
      const e = Math.exp(-z * w * cdt);
      const cos = Math.cos(wd * cdt);
      const sin = Math.sin(wd * cdt);
      const b = (v0 + z * w * x0) / wd;
      this.value = this.target + (x0 * cos + b * sin) * e;
      this.velocity = ((b * wd - x0 * z * w) * cos - (x0 * wd + b * z * w) * sin) * e;
    } else {
      const e = Math.exp(-w * cdt);
      const c2 = v0 + w * x0;
      this.value = this.target + (x0 + c2 * cdt) * e;
      this.velocity = (v0 - w * c2 * cdt) * e;
    }

    if (this.isSettled) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}

type MotionCallback = (dt: number) => boolean;

const callbacks = new Set<MotionCallback>();
let rafId: number | null = null;
let lastTime: number | null = null;

export function scheduleMotion(cb: MotionCallback): void {
  callbacks.add(cb);
  if (rafId !== null) return;
  lastTime = null;

  const tick = (now: number) => {
    const dt =
      lastTime === null ? 1 / 60 : Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
    lastTime = now;

    let moving = false;
    for (const fn of callbacks) {
      if (fn(dt)) moving = true;
      else callbacks.delete(fn);
    }

    if (moving) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastTime = null;
    }
  };

  rafId = requestAnimationFrame(tick);
}

export interface MassRange {
  w0: number;
  w1: number;
  d0: number;
  d1: number;
}

export function bindMassElement(
  el: HTMLElement,
  cfg: MassRange,
): { setActive: (active: boolean) => void; setProgress: (progress: number) => void } {
  const spring = new SpringValue(0);

  const apply = (t: number) => {
    const w = Math.round(cfg.w0 + (cfg.w1 - cfg.w0) * t);
    const d = (cfg.d0 + (cfg.d1 - cfg.d0) * t).toFixed(1);
    el.style.fontVariationSettings = `"wdth" ${d}, "wght" ${w}`;
  };

  const setProgress = (progress: number) => {
    const clamped = Math.min(Math.max(progress, 0), 1);
    spring.setTarget(clamped);
    if (spring.isSettled) {
      apply(spring.value);
      return;
    }
    scheduleMotion((dt) => {
      const moving = spring.step(dt);
      apply(spring.value);
      return moving;
    });
  };

  apply(0);

  return {
    setActive(active: boolean) {
      setProgress(active ? 1 : 0);
    },
    setProgress,
  };
}
