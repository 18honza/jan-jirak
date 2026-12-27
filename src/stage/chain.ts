/*
  A rope with things clipped to it, as points joined by fixed lengths (Verlet integration). It knows nothing about
  drawing. Units are CSS pixels, y grows downwards.
*/

/** Where a thing hangs: `at` is its place along the rope, measured from the rope's left end. */
export interface Load {
  at: number;
  /** Distance between the two carabiners; 0 for a thing on one carabiner. */
  spread: number;
  /** From the rope to the bottom of the carabiner. */
  clip: number;
  /** From the carabiner to the thing's centre of weight. */
  drop: number;
  mass: number;
}

export interface Point {
  x: number;
  y: number;
}

/*
  All points of a chain lie in one array: x, y, their last x and y, and one over the mass. The simulation works on the
  numbers directly; a Particle is only a window on one point for everyone else.
*/
const SIZE = 5;
const Y = 1;
const PX = 2;
const PY = 3;
const W = 4;

class Particle implements Point {
  private readonly data: Float64Array;
  readonly i: number;
  constructor(data: Float64Array, i: number) {
    this.data = data;
    this.i = i;
  }
  get x() {
    return this.data[this.i];
  }
  set x(value) {
    this.data[this.i] = value;
  }
  get y() {
    return this.data[this.i + Y];
  }
  set y(value) {
    this.data[this.i + Y] = value;
  }
  get px() {
    return this.data[this.i + PX];
  }
  set px(value) {
    this.data[this.i + PX] = value;
  }
  get py() {
    return this.data[this.i + PY];
  }
  set py(value) {
    this.data[this.i + PY] = value;
  }
}

export interface Hanging {
  readonly load: Load;
  /** On the rope inside its ends. A thing past the ends waits there and is not drawn. */
  present: boolean;
  /** Bottom of each carabiner. */
  readonly clips: Particle[];
  readonly centre: Particle;
  /** While held, the thing is pulled towards this place. */
  held: Point | null;
}

/** How the rope comes in: seconds it falls and seconds until it is calm, how much moves as one, and its extra drag. */
const DROP = { fall: 0.62, calm: 1.55, share: 0.8, drag: 5 };
const STEP = 1 / 360;
const ITERATIONS = 4;
const GRAVITY = 3000;
const ROPE_DRAG = 2.4;
const LOAD_DRAG = 1.25;
/** Extra drag on the way up: the rope catches a falling thing without throwing it back. */
const BOUNCE_DRAG = 9;

const BOUNCE = Math.exp(-BOUNCE_DRAG * STEP);

export class Chain {
  readonly nodes: Particle[];
  private readonly data: Float64Array;
  /** Where the points of the rope end in `data` and those of the things begin. */
  private readonly end: number;
  readonly things: Hanging[];
  private readonly link: number;
  private rest = 0;
  private pace = 0;
  private ends: [Point, Point];
  readonly length: number;
  /** Extra air drag, used to calm the rope quickly. */
  private calm = 0;
  /** The first drop into the window: how high it starts, where it is now, and seconds since it began. */
  private drop = { height: 0, lift: 0, age: Infinity };

  private readonly loose: boolean;

  /** The far end of a loose rope is not tied to anything; `ends[1]` is only where it starts. */
  constructor(ends: [Point, Point], length: number, loads: Load[], { count = 56, loose = false } = {}) {
    this.ends = ends;
    this.length = length;
    this.link = length / (count - 1);
    this.loose = loose;
    // It starts in the curve of an even load, which is close to where it will rest.
    const span = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y);
    const sag = span * Math.sqrt(Math.max(0, (length / span - 1) * 0.375));
    const hung = loads.reduce((sum, load) => sum + (load.spread ? 3 : 2), 0);
    const data = (this.data = new Float64Array((count + hung) * SIZE));
    let used = 0;
    const particle = (x: number, y: number, mass: number) => {
      const p = new Particle(data, used);
      data.set([x, y, x, y, mass ? 1 / mass : 0], used);
      used += SIZE;
      return p;
    };
    this.nodes = Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      return particle(
        ends[0].x + (ends[1].x - ends[0].x) * t,
        ends[0].y + (ends[1].y - ends[0].y) * t + 4 * sag * t * (1 - t),
        i === 0 || (i === count - 1 && !loose) ? 0 : 0.3,
      );
    });
    this.end = used;
    this.things = loads.map((load) => {
      const thing: Hanging = {
        load,
        present: false,
        clips: (load.spread ? [-1, 1] : [0]).map(() => particle(0, 0, load.spread ? load.mass / 4 : 0.4)),
        centre: particle(0, 0, load.mass),
        held: null,
      };
      this.place(thing);
      return thing;
    });
  }

  /** The point of the rope at a distance from its left end. */
  on(at: number): Point {
    const s = Math.min(this.nodes.length - 1.0001, Math.max(0, at / this.link));
    const a = this.nodes[s | 0];
    const b = this.nodes[(s | 0) + 1];
    const t = s - (s | 0);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  moveEnds(ends: [Point, Point]) {
    this.ends = ends;
  }

  /** Lifts everything out of the window and lets it down. It hangs almost still after `DROP.calm` seconds. */
  dropIn(height: number) {
    this.drop = { height, lift: height, age: 0 };
    this.carry(-height);
  }

  push(thing: Hanging, vx: number, vy: number) {
    thing.centre.px -= vx * STEP;
    thing.centre.py -= vy * STEP;
  }

  /** A hand passing at `x`, `y` drags along whatever is within reach. */
  brush(x: number, y: number, vx: number, vy: number, reach: number) {
    const { data } = this;
    for (let i = 0; i < data.length; i += SIZE) {
      const share = 1 - Math.hypot(data[i] - x, data[i + Y] - y) / reach;
      if (share <= 0) continue;
      data[i + PX] -= vx * share * STEP;
      data[i + PY] -= vy * share * STEP;
    }
  }

  /** Moves everything without giving it speed. */
  private carry(dy: number) {
    const { data } = this;
    for (let i = 0; i < data.length; i += SIZE) {
      data[i + Y] += dy;
      data[i + PY] += dy;
    }
  }

  private lower() {
    const { drop } = this;
    drop.age += STEP;
    const lift = drop.height * (1 - Math.min(1, drop.age / DROP.fall)) ** 3;
    // The things follow the ends a little late, which is what makes them bounce once.
    this.carry((drop.lift - lift) * DROP.share);
    drop.lift = lift;
    this.calm = drop.age < DROP.fall * 0.7 ? 0 : DROP.drag;
    if (drop.age >= DROP.calm) {
      drop.age = Infinity;
      this.calm = 0;
    }
  }

  /**
    Advances the rope and returns the speed of its fastest point, in pixels per second. The speed fades out over a
    moment, because a swinging thing also stands still when it turns back.
  */
  step(dt: number) {
    this.rest = Math.min(this.rest + dt, 0.05);
    let speed = this.pace * Math.exp(-dt * 2);
    while (this.rest >= STEP) {
      this.rest -= STEP;
      if (this.drop.age < DROP.calm) this.lower();
      speed = Math.max(speed, this.substep());
    }
    this.pace = speed;
    return this.drop.age < DROP.calm ? Math.max(speed, 100) : speed;
  }

  /** Runs until the rope hangs still. */
  settle(seconds = 4) {
    this.calm = 5;
    for (let t = 0; t < seconds; t += STEP) if (this.substep() < 4 && t > 0.3) break;
    this.calm = 0;
  }

  /** The place on the rope of a thing's first or second carabiner. */
  private pin({ at, spread }: Load, i: number) {
    return at + (i - 0.5) * spread;
  }

  /** Hangs a thing straight under its place on the rope. */
  private place({ load, clips, centre }: Hanging) {
    let x = 0;
    for (let i = 0; i < clips.length; i++) {
      const on = this.on(this.pin(load, i));
      clips[i].x = clips[i].px = on.x;
      clips[i].y = clips[i].py = on.y + load.clip;
      x += on.x / clips.length;
    }
    centre.x = centre.px = x;
    centre.y = centre.py = clips[0].y + load.drop;
  }

  /** Moves one point on by its speed, and returns that speed. */
  private move(i: number, drag: number) {
    const { data } = this;
    if (!data[i + W]) return 0;
    let vx = (data[i] - data[i + PX]) / STEP;
    let vy = (data[i + Y] - data[i + PY]) / STEP;
    const speed = Math.sqrt(vx * vx + vy * vy);
    // Drag stops growing at high speed, so a fast scroll makes things lean but never fly. The second part is the
    // friction in the carabiners, which ends the last small swings.
    const k = Math.exp((-drag / (1 + speed / 900) - 22 / (speed + 9) - this.calm) * STEP);
    vx *= k;
    vy = vy * k * (vy < 0 ? BOUNCE : 1) + GRAVITY * STEP;
    data[i + PX] = data[i];
    data[i + PY] = data[i + Y];
    data[i] += vx * STEP;
    data[i + Y] += vy * STEP;
    return speed;
  }

  private substep() {
    const { data, end, things, link } = this;
    let fastest = 0;
    for (let i = 0; i < end; i += SIZE) fastest = Math.max(fastest, this.move(i, ROPE_DRAG));
    const { lift } = this.drop;
    const [first, final] = this.ends;
    data[0] = first.x;
    data[Y] = first.y - lift;
    if (!this.loose) {
      data[end - SIZE] = final.x;
      data[end - SIZE + Y] = final.y - lift;
    }

    for (const thing of things) {
      const { at, spread } = thing.load;
      thing.present = at - spread / 2 > 0 && (at + spread / 2 < this.length || this.loose);
      if (!thing.present) {
        this.place(thing);
        continue;
      }
      for (const clip of thing.clips) fastest = Math.max(fastest, this.move(clip.i, LOAD_DRAG));
      fastest = Math.max(fastest, this.move(thing.centre.i, LOAD_DRAG));
      if (thing.held) {
        thing.centre.x += (thing.held.x - thing.centre.x) * 0.06;
        thing.centre.y += (thing.held.y - thing.centre.y) * 0.06;
      }
    }

    for (let n = 0; n < ITERATIONS; n++) {
      for (let i = SIZE; i < end; i += SIZE) this.join(i - SIZE, i, link, true);
      for (const { present, load, clips, centre } of things) {
        if (!present) continue;
        const { spread, drop } = load;
        if (spread) {
          this.hook(this.pin(load, 0), clips[0].i, load.clip);
          this.hook(this.pin(load, 1), clips[1].i, load.clip);
          this.join(clips[0].i, clips[1].i, spread, false);
          const side = Math.sqrt((spread / 2) ** 2 + drop ** 2);
          this.join(clips[0].i, centre.i, side, false);
          this.join(clips[1].i, centre.i, side, false);
        } else {
          this.hook(load.at, clips[0].i, load.clip);
          this.join(clips[0].i, centre.i, drop, false);
        }
      }
    }
    return fastest;
  }

  /** Keeps two points a fixed length apart; a rope only pulls, it never pushes. */
  private join(a: number, b: number, length: number, pullOnly: boolean) {
    const { data } = this;
    const dx = data[b] - data[a];
    const dy = data[b + Y] - data[a + Y];
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    if (pullOnly && d < length) return;
    const k = (d - length) / d / (data[a + W] + data[b + W] || 1);
    data[a] += dx * k * data[a + W];
    data[a + Y] += dy * k * data[a + W];
    data[b] -= dx * k * data[b + W];
    data[b + Y] -= dy * k * data[b + W];
  }

  /** Keeps a carabiner's bottom at its length from a place between two points of the rope. */
  private hook(at: number, p: number, length: number) {
    const { data } = this;
    const s = Math.min(this.nodes.length - 1.0001, Math.max(0, at / this.link));
    const a = (s | 0) * SIZE;
    const b = a + SIZE;
    const tb = s - (s | 0);
    const ta = 1 - tb;
    const dx = data[p] - (data[a] * ta + data[b] * tb);
    let dy = data[p + Y] - (data[a + Y] * ta + data[b + Y] * tb);
    // A hard swing must not leave a carabiner standing on top of the rope, or stuck lying beside it.
    const under = length * 0.1;
    if (dy < 0) {
      data[p + Y] = data[p + PY] = data[p + Y] - dy + under;
      dy = under;
    }
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    const wa = data[a + W] * ta;
    const wb = data[b + W] * tb;
    const wp = data[p + W];
    const k = (d - length) / d / (wa * ta + wb * tb + wp);
    data[a] += dx * k * wa;
    data[a + Y] += dy * k * wa;
    data[b] += dx * k * wb;
    data[b + Y] += dy * k * wb;
    data[p] -= dx * k * wp;
    data[p + Y] -= dy * k * wp;
  }
}
