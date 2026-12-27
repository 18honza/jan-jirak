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

interface Particle extends Point {
  px: number;
  py: number;
  /** One over its mass. */
  w: number;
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

const particle = (x: number, y: number, mass: number): Particle => ({ x, y, px: x, py: y, w: mass ? 1 / mass : 0 });

export class Chain {
  readonly nodes: Particle[] = [];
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
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      this.nodes.push(
        particle(
          ends[0].x + (ends[1].x - ends[0].x) * t,
          ends[0].y + (ends[1].y - ends[0].y) * t + 4 * sag * t * (1 - t),
          i === 0 || (i === count - 1 && !loose) ? 0 : 0.3,
        ),
      );
    }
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
    const [a, b] = [this.nodes[s | 0], this.nodes[(s | 0) + 1]];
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
    for (const p of this.particles()) {
      const share = 1 - Math.hypot(p.x - x, p.y - y) / reach;
      if (share <= 0) continue;
      p.px -= vx * share * STEP;
      p.py -= vy * share * STEP;
    }
  }

  /** Moves everything without giving it speed. */
  private carry(dy: number) {
    for (const p of this.particles()) {
      p.y += dy;
      p.py += dy;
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

  private *particles() {
    yield* this.nodes;
    for (const { clips, centre } of this.things) {
      yield* clips;
      yield centre;
    }
  }

  private pins({ load }: Hanging) {
    return load.spread ? [load.at - load.spread / 2, load.at + load.spread / 2] : [load.at];
  }

  /** Hangs a thing straight under its place on the rope. */
  private place(thing: Hanging) {
    const { load, clips, centre } = thing;
    this.pins(thing).forEach((at, i) => {
      const r = this.on(at);
      Object.assign(clips[i], { x: r.x, y: r.y + load.clip, px: r.x, py: r.y + load.clip });
    });
    const x = clips.reduce((sum, c) => sum + c.x, 0) / clips.length;
    const y = clips[0].y + load.drop;
    Object.assign(centre, { x, y, px: x, py: y });
  }

  private substep() {
    const { nodes, things } = this;
    let fastest = 0;
    const move = (p: Particle, drag: number) => {
      if (!p.w) return;
      let vx = (p.x - p.px) / STEP;
      let vy = (p.y - p.py) / STEP;
      const speed = Math.hypot(vx, vy);
      if (speed > fastest) fastest = speed;
      // Drag stops growing at high speed, so a fast scroll makes things lean but never fly. The second part is the
      // friction in the carabiners, which ends the last small swings.
      const k = Math.exp((-drag / (1 + speed / 900) - 22 / (speed + 9) - this.calm) * STEP);
      vx *= k;
      vy = vy * k * (vy < 0 ? BOUNCE : 1) + GRAVITY * STEP;
      p.px = p.x;
      p.py = p.y;
      p.x += vx * STEP;
      p.y += vy * STEP;
    };

    for (const node of nodes) move(node, ROPE_DRAG);
    const { lift } = this.drop;
    const [first, final] = this.ends;
    Object.assign(nodes[0], { x: first.x, y: first.y - lift });
    if (!this.loose) Object.assign(nodes[nodes.length - 1], { x: final.x, y: final.y - lift });

    for (const thing of things) {
      const { at, spread } = thing.load;
      thing.present = at - spread / 2 > 0 && (at + spread / 2 < this.length || this.loose);
      if (!thing.present) {
        this.place(thing);
        continue;
      }
      for (const clip of thing.clips) move(clip, LOAD_DRAG);
      move(thing.centre, LOAD_DRAG);
      if (thing.held) {
        thing.centre.x += (thing.held.x - thing.centre.x) * 0.06;
        thing.centre.y += (thing.held.y - thing.centre.y) * 0.06;
      }
    }

    for (let n = 0; n < ITERATIONS; n++) {
      for (let i = 1; i < nodes.length; i++) this.join(nodes[i - 1], nodes[i], this.link, true);
      for (const thing of things) {
        if (!thing.present) continue;
        const { load, clips, centre } = thing;
        this.pins(thing).forEach((at, i) => this.hook(at, clips[i], load.clip));
        if (load.spread) {
          this.join(clips[0], clips[1], load.spread);
          const side = Math.hypot(load.spread / 2, load.drop);
          for (const clip of clips) this.join(clip, centre, side);
        } else this.join(clips[0], centre, load.drop);
      }
    }
    return fastest;
  }

  /** Keeps two points a fixed length apart; a rope only pulls, it never pushes. */
  private join(a: Particle, b: Particle, length: number, pullOnly = false) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    if (pullOnly && d < length) return;
    const k = (d - length) / d / (a.w + b.w || 1);
    a.x += dx * k * a.w;
    a.y += dy * k * a.w;
    b.x -= dx * k * b.w;
    b.y -= dy * k * b.w;
  }

  /** Keeps a carabiner's bottom at its length from a place between two points of the rope. */
  private hook(at: number, p: Particle, length: number) {
    const s = Math.min(this.nodes.length - 1.0001, Math.max(0, at / this.link));
    const a = this.nodes[s | 0];
    const b = this.nodes[(s | 0) + 1];
    const t = s - (s | 0);
    const [ta, tb] = [1 - t, t];
    const dx = p.x - (a.x * ta + b.x * tb);
    let dy = p.y - (a.y * ta + b.y * tb);
    // A hard swing must not leave a carabiner standing on top of the rope, or stuck lying beside it.
    const under = length * 0.1;
    if (dy < 0) {
      p.y = p.py = p.y - dy + under;
      dy = under;
    }
    const d = Math.hypot(dx, dy) || 1e-6;
    const k = (d - length) / d / (a.w * ta * ta + b.w * tb * tb + p.w);
    a.x += dx * k * a.w * ta;
    a.y += dy * k * a.w * ta;
    b.x += dx * k * b.w * tb;
    b.y += dy * k * b.w * tb;
    p.x -= dx * k * p.w;
    p.y -= dy * k * p.w;
  }
}
