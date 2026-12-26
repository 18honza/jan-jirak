/*
  The rope through "Outside work" and "Contact": one switchback per interest, then straight down to the phone. Every
  measure is a share of the window's width, so the still pictures fit wherever the moving rope would be. The heights
  of the rows are in Outside.astro. No drawing and no DOM.
*/
import { Chain, type Load, type Point } from './chain.ts';
import { CLIP } from './layout.ts';

type Spot = [x: number, y: number];

interface Hung {
  /** Where the rope enters and leaves, measured from the top of the row. */
  rope: [Spot, Spot];
  x: number;
  /** From the carabiner to the top of the thing, and the height of the thing. */
  cord: number;
  height: number;
}

interface Sizes {
  radius: number;
  carabiner: number;
  boot: Hung;
  helmet: Hung;
  /** The bolts the rope runs over in the third row. It enters at the first spot and drops from the last one. */
  bolts: Spot[];
  /** Of the hanging end: free rope, knot, cord and phone. */
  end: { rope: number; knot: number; carabiner: number; cord: number; height: number };
}

/* In hundredths of the window's width. */
const wide: Sizes = {
  radius: 0.52,
  carabiner: 7.6,
  boot: { rope: [[-14, 1], [114, 9.5]], x: 64, cord: 5.4, height: 29 },
  helmet: { rope: [[-14, 10], [114, 1]], x: 26, cord: 6.5, height: 25 },
  bolts: [[-14, 14], [5, 19.5], [17, 9], [27, 14.5], [39.5, 3.5], [49, 21], [60.5, 11.5], [69, 16.5], [80, 6]],
  end: { rope: 23, knot: 9.6, carabiner: 7.6, cord: 3, height: 28 },
};
const phone: Sizes = {
  radius: 1.2,
  carabiner: 19,
  boot: { rope: [[-30, 1], [130, 13]], x: 58, cord: 12, height: 57 },
  helmet: { rope: [[-30, 14], [130, 1]], x: 40, cord: 14, height: 50 },
  bolts: [[-30, 22], [8, 34], [27, 13], [44, 27], [61, 5], [79, 20]],
  end: { rope: 34, knot: 22, carabiner: 19, cord: 6, height: 58 },
};

export const thingIds = ['boot', 'helmet', 'phone'] as const;
export type ThingId = (typeof thingIds)[number];

/** A thing on its own piece of rope. */
export interface Line {
  id: ThingId;
  ends: [Point, Point];
  length: number;
  load: Load;
  height: number;
  /** From the carabiner to the top of the thing. */
  cord: number;
  carabiner: number;
}

export interface Bolt extends Point {
  /** Way the rope pulls on it, as an angle from straight down. */
  pull: number;
}

export interface Route {
  /** Half the rope's thickness. */
  radius: number;
  boot: Line;
  helmet: Line;
  bolts: Bolt[];
  /** The taut pieces of rope from one bolt to the next, with the first coming from outside the window. */
  spans: { ends: [Point, Point]; length: number }[];
  /** The loose end below the last bolt. Its knot belongs to the clip between rope and phone. */
  end: Line & { knot: number };
}

/** `rows` are the upper edges of the three rows on the page. */
export function route(w: number, rows: [number, number, number]): Route {
  const sizes = w < 700 ? phone : wide;
  const unit = w / 100;
  const place = ([x, y]: Spot, row: number): Point => ({ x: x * unit, y: rows[row] + y * unit });

  const hang = (id: 'boot' | 'helmet', row: number): Line => {
    const { rope, x, cord, height } = sizes[id];
    const ends = rope.map((spot) => place(spot, row)) as Line['ends'];
    const length = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y) * 1.004;
    const load: Load = {
      at: ((x * unit - ends[0].x) / (ends[1].x - ends[0].x)) * length,
      spread: 0,
      clip: sizes.carabiner * CLIP * unit,
      drop: (cord + height / 2) * unit,
      mass: 2,
    };
    // The weight pulls the thing to one side, so its place on the rope is corrected.
    const chain = new Chain(ends, length, [load]);
    chain.settle();
    load.at += x * unit - chain.things[0].centre.x;
    return { id, ends, length, load, height: height * unit, cord: cord * unit, carabiner: sizes.carabiner * unit };
  };

  const spots = sizes.bolts.map((spot) => place(spot, 2));
  const spans = spots.slice(1).map((to, i) => {
    const from = spots[i];
    return { ends: [from, to] as [Point, Point], length: Math.hypot(to.x - from.x, to.y - from.y) * 1.012 };
  });
  const last = spots[spots.length - 1];
  const { end } = sizes;
  const below: Point = { x: last.x, y: last.y + end.rope * unit };
  const bolts = spots.slice(1).map((spot, i): Bolt => {
    // The rope pulls along the middle between its two directions.
    const next = spots[i + 2] ?? below;
    const ways = [spots[i], next].map((p) => {
      const l = Math.hypot(p.x - spot.x, p.y - spot.y);
      return { x: (p.x - spot.x) / l, y: (p.y - spot.y) / l };
    });
    return { ...spot, pull: Math.atan2(ways[0].x + ways[1].x, ways[0].y + ways[1].y) };
  });

  return {
    radius: Math.max(4.4, sizes.radius * unit),
    boot: hang('boot', 0),
    helmet: hang('helmet', 1),
    bolts,
    spans,
    end: {
      id: 'phone',
      ends: [last, below],
      length: end.rope * unit,
      load: {
        at: end.rope * unit,
        spread: 0,
        clip: (end.knot + end.carabiner * CLIP) * unit,
        drop: (end.cord + end.height / 2) * unit,
        mass: 1.6,
      },
      knot: end.knot * unit,
      height: end.height * unit,
      cord: end.cord * unit,
      carabiner: end.carabiner * unit,
    },
  };
}
