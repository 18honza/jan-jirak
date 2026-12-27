/* Where everything hangs for a given window, and how scrolling pulls the rope. No drawing and no DOM. */
import { Chain, type Load, type Point } from './chain.ts';
import { clamp, smooth } from './motion.ts';

export const charmIds = ['laptop', 'axe', 'head', 'phone', 'clipboard'] as const;
export type CharmId = (typeof charmIds)[number];

/** Height over width of a print. */
export const PRINT_RATIO = 1100 / 1600;
export const PRINTS = 4;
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
  /** The ends once the page has scrolled to the first project. */
  later: [Point, Point];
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
  /** Bottom edge of the header, in pixels from the top. */
  top: number;
  /** The giant name, which the things may hang in front of. */
  name: { top: number; height: number };
  /** Bottom edge of the speech bubble. No rope or thing may come higher where the bubble is. */
  hello: number;
}

/** Air between the bubble and the rope under it. */
const AIR = 12;
/** How far down the giant name the things may reach. */
const OVER = { phone: 0.44, short: 0.52, wide: 0.6 };

/** Length of a rope that sags by `sag` between two ends. */
const slack = (span: number, sag: number) => span * (1 + (8 / 3) * (sag / span) ** 2);

const wide: Record<CharmId, number> = { laptop: 0.125, axe: 0.315, head: 0.5, phone: 0.685, clipboard: 0.865 };
const upright: Record<CharmId, number> = { laptop: 0.235, axe: 0.565, phone: 0.835, head: 0.335, clipboard: 0.755 };

export function plan({ w, h, top, name, hello }: Window): Plan {
  const tall = w < 700 || w / h < 0.85;
  const places = tall ? upright : wide;
  const clear = hello + AIR;
  const reach = (share: number) => name.top + name.height * share;
  const floor = reach(w >= 700 ? OVER.wide : h < 700 ? OVER.short : OVER.phone);
  const room = floor - clear;
  const scale = tall ? Math.min(room / 735, w / 560) : clamp(Math.min(w / 1440, room / 450), 0.4, 1.35);
  // At the projects the bubble is gone, so the rope hangs level and higher, and leaves their text its room.
  const zone = (tall ? reach(w < 700 ? 0.44 : 0.52) - 106 : reach(0.52) - 38) - top;
  const levelScale = tall ? Math.min(zone / 770, w / 560) : clamp(Math.min(w / 1440, zone / 505), 0.4, 1.35);
  const carabiner = (tall ? 88 : 104) * scale;
  const side = w < 700 ? 20 : 40;

  const ropeY = tall ? top + 14 * levelScale : top + 62 * levelScale;
  const printClip = clamp(84 * (tall ? w / 700 : w / 1440), 46, 100);
  // On the shortest phones the print gives a little room to the words under it.
  const free = tall ? h * (w < 700 ? 0.29 : 0.36) - (w < 700 && h < 700 ? 24 : 0) : h - ropeY - 70 - printClip - 56;
  const width = Math.min(tall ? w * 0.84 : w * 0.53, free / PRINT_RATIO, 980);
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
  const along = (s: Strand, x: number) => ((x + margin) / span) * s.length;
  /** A rope at `size`, sagging by `sag` and climbing by `rise` pixels across the window, with its lowest thing at `low`. */
  const strand = (size: number, sag: number, rise: number, direction: 1 | -1, ids: [CharmId, number?][], low: number) => {
    const climb = (rise * span) / w;
    const ends: Strand['ends'] = [
      { x: -margin, y: climb / 2 },
      { x: w + margin, y: -climb / 2 - 6 * size },
    ];
    const s: Strand = { ends, later: ends, length: slack(span, sag * size), direction, charms: [], prints: [] };
    for (const [id, more = 0] of ids) {
      const { height, cord, mass } = things[id];
      const drop = (cord + more + height / 2) * size;
      const load = { at: along(s, places[id] * w), spread: 0, clip: (carabiner / scale) * size * CLIP, drop, mass };
      s.charms.push({ id, load });
    }
    const chain = straighten(s, s.charms.map((c) => c.load), ids.map(([id]) => places[id] * w));
    const lowest = Math.max(...ids.map(([id], i) => chain.things[i].centre.y + (things[id].height * size) / 2));
    for (const end of ends) end.y += low - lowest;
    return s;
  };

  const upper: [CharmId, number?][] = tall
    ? [['laptop'], ['axe', 6], ['phone', -26]]
    : [['laptop', -20], ['axe'], ['head'], ['phone'], ['clipboard']];
  const sag = tall ? 60 : 112;
  // Its left end hangs under the bubble. In a wide window there is room beside the bubble, so it climbs from there.
  const rise = (hello - top) * (tall ? (w < 700 ? 0 : 0.6) : 1);
  const low = tall ? clear + room * 0.54 : Math.min(floor, Math.max(reach(0.52), clear + 450 * scale));
  const main = strand(scale, sag, rise, 1, upper, low);
  const strands = [main];
  if (tall) strands.push(strand(scale, 62, 0, -1, [['head'], ['clipboard', 10]], floor));

  main.later = strand(levelScale, sag, 0, 1, upper, top + zone * (tall ? 0.585 : 1)).ends;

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
  const level = { ...main, ends: main.later };
  main.prints.forEach((load, i) => {
    const chain = straighten(level, [load], [print.x], stops[i + 1]);
    print.bottom = chain.things[main.charms.length + i].clips[0].y - 10 + print.height;
  });
  return { tall, scale, carabiner, print, strands, stops };
}

/** From here on, as a share of the way to the first project, the bubble is closed and the rope may rise to its place. */
const LEAVE = 0.1;
export const helloShown = (away: number) => away < LEAVE;

/** Where the ends of the rope are when it is `away` stops from the first screen. */
export function endsAt({ ends, later }: Strand, away: number): Strand['ends'] {
  const t = smooth((away - LEAVE) / 0.6);
  return ends.map(({ x, y }, i) => ({ x, y: y + (later[i].y - y) * t })) as Strand['ends'];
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

/** The actions of the first screen stay until the next word has come in, and are gone before the project's text shows. */
export const introShown = (away: number) => 1 - clamp((away - 0.25) / 0.25, 0, 1);

/** 1 while the rope rests at a stop, falling to 0 on the way to its neighbours. */
export function presence(pulled: number, stop: number, stops: number[]) {
  const away = Math.abs(pulled - stops[stop]) / (stops[1] - stops[0]);
  return 1 - clamp((away - 0.1) / 0.22, 0, 1);
}
