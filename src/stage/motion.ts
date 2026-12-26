/* Small tools both rope scenes move with. */
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const smooth = (t: number) => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

/** How much smaller a thing gets under a finger, and the pace at which it gets there: done in about 120 ms. */
const PRESSED = 0.03;
const PRESS_PACE = 26;

/** A press that eases in and out. `scale` is 1 when nothing is pressed. */
export class Press {
  down = false;
  scale = 1;
  /** Returns whether it is still on its way. */
  step(dt: number) {
    const target = this.down ? 1 - PRESSED : 1;
    this.scale += (target - this.scale) * (1 - Math.exp(-dt * PRESS_PACE));
    if (Math.abs(target - this.scale) < 0.0005) this.scale = target;
    return this.scale !== target;
  }
}

/** A damped spring for the turn of a thing around the line it hangs on. */
export class Turn {
  angle = 0;
  speed = 0;
  step(target: number, dt: number, stiffness = 70, damping = 7) {
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      this.speed += ((target - this.angle) * stiffness - this.speed * damping) * (dt / n);
      this.angle += this.speed * (dt / n);
    }
    return Math.abs(this.speed) + Math.abs(target - this.angle);
  }
}
