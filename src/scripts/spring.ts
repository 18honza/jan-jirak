/** A damped spring that always continues from its current position and speed. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private wait = 0;

  constructor(
    initial: number,
    private stiffness: number,
    private damping: number,
    private mass = 1,
  ) {
    this.value = this.target = initial;
  }

  to(target: number, delay = 0) {
    this.target = target;
    this.wait = delay;
  }

  jump(target: number) {
    this.value = this.target = target;
    this.velocity = this.wait = 0;
  }

  /** Advances by dt seconds. Returns true while it still moves. */
  step(dt: number) {
    if (this.wait > 0) {
      this.wait -= dt;
      return true;
    }
    const steps = 8;
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (force / this.mass) * h;
      this.value += this.velocity * h;
    }
    if (Math.abs(this.value - this.target) < 0.002 && Math.abs(this.velocity) < 0.02) {
      this.jump(this.target);
      return false;
    }
    return true;
  }
}

/** Runs step(dt) once per frame until it returns false. Call the result to wake it again. */
export function loop(step: (dt: number) => boolean) {
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    frame = 0;
    if (step(dt)) frame = requestAnimationFrame(tick);
  };
  return () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
}
