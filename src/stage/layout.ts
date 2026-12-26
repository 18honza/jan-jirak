/* Where everything hangs for a given window, and how scrolling pulls the rope. No drawing and no DOM. */
import { Chain, type Load, type Point } from './chain.ts';
import { clamp, smooth } from './motion.ts';

export const charmIds = ['laptop', 'axe', 'head', 'phone', 'clipboard'] as const;
export type CharmId = (typeof charmIds)[number];

/** Height over width of a print. */
export const PRINT_RATIO = 1100 / 1600;
export const PRINTS = 3;
/** The carabiner's opening: from the rope to where a cord sits, as a share of its height. */
export const CLIP = 0.8;

/** Sizes at scale 1, in pixels. `cord` is the free cord between the carabiner and the thing. */
export const things: Record<CharmId, { width: number; height: number; cord: number; mass: number }> = {
  laptop: { width: 236, height: 206, cord: 40, mass: 1.2 },
  axe: { width: 116, height: 292, cord: 16, mass: 1 },
  head: { width: 236, height: 270, cord: 8, mass: 1.4 },
  phone: { width: 92, height: 214, cord: 62, mass: 0.9 },
  clipboard: { width: 160, height: 226, cord: 20, mass: 0.9 },
};

export interface Strand {
  ends: [Point, Point];
  length: number;
  /** 1 leaves to the left while scrolling, -1 to the right. */
  direction: 1 | -1;
  charms: { id: CharmId; load: Load }[];
  prints: Load[];
}

export interface Plan {
  tall: boolean;
  /** Size of the things and of their carabiners, relative to the table above. */
  scale: number;
  carabiner: number;
  /** `x` is the middle and `bottom` the lower edge of a print at rest. */
  print: { width: number; height: number; x: number; bottom: number; carabiner: number };
  strands: Strand[];
  /** Distance the rope has moved at the first screen and at each project. */
  stops: number[];
}

export interface Window {
  w: number;
  h: number;
  /** Bottom edge of the header and the lowest point the things may reach, in pixels from the top. */
  top: number;
  floor: number;
}

/** Length of a rope that sags by `sag` between two ends. */
const slack = (span: number, sag: number) => span * (1 + (8 / 3) * (sag / span) ** 2);

export function plan({ w, h, top, floor }: Window): Plan {
  const tall = w < 700 || w / h < 0.85;
  const zone = floor - top;
  const scale = tall ? Math.min(zone / 770, w / 560) : clamp(Math.min(w / 1440, zone / 505), 0.4, 1.35);
  const carabiner = (tall ? 88 : 104) * scale;
  const side = w < 700 ? 20 : 40;

  const ropeY = tall ? top + 14 * scale : top + 62 * scale;
  const printClip = clamp(84 * (tall ? w / 700 : w / 1440), 46, 100);
  // On the shortest phones the print gives a little room to the words under it.
  const room = tall ? h * (w < 700 ? 0.29 : 0.36) - (w < 700 && h < 700 ? 24 : 0) : h - ropeY - 70 - printClip - 56;
  const width = Math.min(tall ? w * 0.84 : w * 0.53, room / PRINT_RATIO, 980);
  const print = {
    width,
    height: width * PRINT_RATIO,
    x: tall ? w / 2 : w - side - w * 0.015 - width / 2,
    bottom: 0,
    carabiner: printClip,
  };

  // The ends lie far enough outside for a whole print to hang between them and the window.
  const margin = width / 2 + 80;
  const span = w + margin * 2;
  const strand = (y: number, sag: number, direction: 1 | -1): Strand => ({
    ends: [
      { x: -margin, y },
      { x: w + margin, y: y - 6 * scale },
    ],
    length: slack(span, sag),
    direction,
    charms: [],
    prints: [],
  });
  const along = (s: Strand, x: number) => ((x + margin) / span) * s.length;
  const hang = (s: Strand, id: CharmId, more = 0) => {
    const { height, cord, mass } = things[id];
    s.charms.push({
      id,
      load: {
        at: along(s, places[id] * w),
        spread: 0,
        clip: carabiner * CLIP,
        drop: (cord + more + height / 2) * scale,
        mass,
      },
    });
  };

  const main = strand(ropeY - 52 * (tall ? scale * 0.6 : scale), (tall ? 60 : 112) * scale, 1);
  const strands = [main];
  const places: Record<CharmId, number> = tall
    ? { laptop: 0.235, axe: 0.565, phone: 0.835, head: 0.335, clipboard: 0.755 }
    : { laptop: 0.125, axe: 0.315, head: 0.5, phone: 0.685, clipboard: 0.865 };
  if (tall) {
    const low = strand(top + zone * 0.5 - 34 * scale, 62 * scale, -1);
    hang(main, 'laptop');
    hang(main, 'axe', 6);
    hang(main, 'phone', -26);
    hang(low, 'head');
    hang(low, 'clipboard', 10);
    strands.push(low);
  } else {
    hang(main, 'laptop');
    hang(main, 'axe');
    hang(main, 'head');
    hang(main, 'phone');
    hang(main, 'clipboard');
  }

  const gap = Math.max(w * 1.04, width * 1.5);
  const stops = [0];
  for (let i = 1; i <= PRINTS; i++) {
    stops.push(i * gap);
    main.prints.push({
      at: along(main, print.x) + i * gap,
      spread: width * 0.72,
      clip: printClip * CLIP,
      drop: print.height / 2 - 10,
      mass: 2,
    });
  }
  main.prints.forEach((load, i) => {
    const chain = straighten(main, [load], [print.x], stops[i + 1]);
    print.bottom = chain.things[main.charms.length + i].clips[0].y - 10 + print.height;
  });

  // The lowest thing on the last strand touches the floor; the others keep their distance to it.
  for (const [i, s] of strands.entries()) {
    const loads = s.charms.map((c) => c.load);
    const chain = straighten(s, loads, s.charms.map((c) => places[c.id] * w));
    const lowest = Math.max(
      ...chain.things.slice(0, loads.length).map((t, n) => t.centre.y + (things[s.charms[n].id].height * scale) / 2),
    );
    const drop = (i === strands.length - 1 ? floor : top + zone * 0.585) - lowest;
    for (const end of s.ends) end.y += drop;
    if (s === main) print.bottom += drop;
  }
  return { tall, scale, carabiner, print, strands, stops };
}

/** The rope's sag moves things sideways a little, so their places on it are corrected until they hang where wanted. */
function straighten(strand: Strand, loads: Load[], wanted: number[], pulled = 0) {
  const all = [...strand.charms.map((c) => c.load), ...strand.prints];
  const chain = new Chain(
    strand.ends,
    strand.length,
    all.map((load) => ({ ...load, at: load.at - pulled })),
  );
  chain.settle();
  loads.forEach((load, i) => {
    const thing = chain.things[all.indexOf(load)];
    const off = wanted[i] - thing.centre.x;
    load.at += off;
    thing.load.at += off;
  });
  chain.settle(1);
  return chain;
}

/** Windows of scroll from the first screen to each stop, and the pause after the last one. */
export const SCREENS = PRINTS + 0.35;

/** How far the rope has moved after `screens` windows of scroll. It rests a little at every project. */
export function pull(screens: number, stops: number[]) {
  const i = Math.floor(clamp(screens, 0, stops.length - 1));
  if (i >= stops.length - 1) return stops[stops.length - 1];
  const f = clamp(screens, 0, stops.length - 1) - i;
  // The first screen answers at once; the projects hold still for a moment before they let go.
  const t = i === 0 ? clamp(f / 0.84, 0, 1) : clamp((f - 0.16) / 0.68, 0, 1);
  const eased = i === 0 ? t * (2 - t) : t * t * (3 - 2 * t);
  return stops[i] + (stops[i + 1] - stops[i]) * eased;
}

/**
  How a giant word stands when the rope is `away` stops from its own: it slides through the window in full and only
  fades close to the edge, so there is always a word between two projects.
*/
export function giantWord(away: number) {
  const far = Math.abs(away);
  return { shift: away * 1.25, opacity: 1 - smooth((far - 0.6) / 0.2), shown: far < 0.8 };
}

/** The sentence of the first screen stays until the next word has come in, and is gone before the project's text shows. */
export const introShown = (away: number) => 1 - clamp((away - 0.25) / 0.25, 0, 1);

/** 1 while the rope rests at a stop, falling to 0 on the way to its neighbours. */
export function presence(pulled: number, stop: number, stops: number[]) {
  const away = Math.abs(pulled - stops[stop]) / (stops[1] - stops[0]);
  return 1 - clamp((away - 0.1) / 0.22, 0, 1);
}
