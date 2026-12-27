/*
  Paints the livery for art/helmet.mjs: every line and mark is laid where the photos show it, then unrolled onto the
  sheet the shape uses. Lettering comes from Google Fonts at run time, the marks from art/helmet-logos.mjs.

    npm install --no-save opentype.js
    node art/helmet-paint.mjs
*/
import { createRequire } from 'node:module';
import { join } from 'node:path';
import sharp from 'sharp';
import { add, cross, flat, look, normal, pixel, point, SHEET, shell, unflat, unit, visor } from './helmet-surface.mjs';
import { rounded } from './helmet-lines.mjs';
import { bell, dxc, horse, hp, ibm, initials, pecten, sixteen } from './helmet-logos.mjs';

const tools = createRequire(join(process.env.TOOLS ?? process.cwd(), 'x.js'));
const opentype = await import(tools.resolve('opentype.js')).then((m) => m.default ?? m);

const RED = '#d8131f';
const WHITE = '#f1f3f7';
const INK = '#121214';
const BLUE = '#0a6cc4';
const YELLOW = '#f6dc1c';
const LABEL = '#2c1410';

/** Loads the static font files that a plain client gets from Google Fonts. */
async function font(family, weight, italic = 0) {
  const css = await fetch(`https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:ital,wght@${italic},${weight}`)
    .then((r) => (r.ok ? r : fetch(`https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:wght@${weight}`))).then((r) => r.text());
  const url = css.match(/url\((.*?)\)/)?.[1];
  if (!url) throw new Error(`${family} ${weight} is not there`);
  return opentype.parse(await fetch(url).then((r) => r.arrayBuffer()));
}
const fonts = Object.fromEntries(await Promise.all(Object.entries({
  bank: ['Open Sans', 700],
  guard: ['Fira Sans', 500],
  watch: ['Saira', 700],
  tech: ['Exo 2', 900, 1],
  beer: ['Cinzel', 800],
  plain: ['Montserrat', 700],
  heavy: ['Montserrat', 900],
  names: ['Exo 2', 800, 1],
  script: ['Yellowtail', 400],
  letters: ['Playball', 400],
}).map(async ([name, args]) => [name, await font(...args)])));

// Shapes: lists of loops of points. Everything below turns into those before it is laid on the helmet.

/** Turns path data with absolute commands into loops. */
function loops(path) {
  const out = [];
  let [p, start] = [[0, 0], [0, 0]];
  const line = (q) => { out.at(-1).points.push(q); p = q; };
  const curve = (...c) => {
    const from = p;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      let run = [from, ...c];
      while (run.length > 1) run = run.slice(1).map((q, k) => [run[k][0] + (q[0] - run[k][0]) * t, run[k][1] + (q[1] - run[k][1]) * t]);
      line(run[0]);
    }
  };
  for (const [, type, rest] of path.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (type === 'M') { out.push({ points: [], closed: false }); start = [n[0], n[1]]; line(start); for (let i = 2; i < n.length; i += 2) line([n[i], n[i + 1]]); }
    if (type === 'L') for (let i = 0; i < n.length; i += 2) line([n[i], n[i + 1]]);
    if (type === 'H') line([n[0], p[1]]);
    if (type === 'V') line([p[0], n[0]]);
    if (type === 'Q') for (let i = 0; i < n.length; i += 4) curve([n[i], n[i + 1]], [n[i + 2], n[i + 3]]);
    if (type === 'C') for (let i = 0; i < n.length; i += 6) curve([n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]);
    if (type === 'Z') { out.at(-1).closed = true; p = start; }
  }
  return out;
}
const many = (paths) => paths.flatMap(loops);
const loop = (points, closed = true) => [{ points, closed }];
const poly = (points) => loop(rounded(points, true, 2));
const ring = (x, y, rx, ry = rx, parts = 72) => loop(Array.from({ length: parts }, (_, i) => [x + Math.cos((i / parts) * Math.PI * 2) * rx, y + Math.sin((i / parts) * Math.PI * 2) * ry]));
const move = (shape, to) => shape.map((l) => ({ ...l, points: l.points.map(to) }));
/** A smooth curve through points. */
const smooth = (points, closed = true) => {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 6; k++) {
    const t = k / 6;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  if (!closed) out.push(points[n - 1]);
  return loop(out, closed);
};
/** Fits a shape so that its box, or the one given, runs along `from`–`to` and stands `tall` high. */
const fit = (shape, { from, to, tall, box, lean = 0 }) => {
  const all = shape.flatMap((l) => l.points);
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [x0, x1, top, base] = box ?? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return move(shape, ([x, y]) => {
    const up = (base - y) / (base - top);
    const s = (x - x0) / (x1 - x0) + (up * lean * tall) / Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s - up * tall];
  });
};
/** Lettering whose capitals are `tall` high, along `from`–`to`. */
const word = (text, face, { from, to, tall, space = 0, lean = 0, bow = 0 }) => {
  const f = fonts[face];
  const path = f.getPath(text, 0, 0, 1000, { letterSpacing: space });
  const shape = loops(path.toPathData(2));
  const all = shape.flatMap((l) => l.points.map((p) => p[0]));
  const cap = f.getPath('H', 0, 0, 1000).getBoundingBox();
  const laid = fit(shape, { from, to, tall, lean, box: [Math.min(...all), Math.max(...all), cap.y1, 0] });
  if (!bow) return laid;
  return move(laid, ([x, y]) => [x, y + bow * (1 - (2 * ((x - from[0]) / (to[0] - from[0])) - 1) ** 2)]);
};

// Laying shapes on the helmet.

/** Where a spot of a photo lies on the left half; spots of the right half are mirrored. */
const spot = ([view, x, y]) => {
  if (view === 'flat') return [x, y];
  const [a, b, c] = look(view, [x, y]);
  return flat([Math.abs(a), b, c], 1);
};

const halves = { 1: [], '-1': [] };
const round = (x) => Math.round(x * 10) / 10;
/** Draws loops of directions on both halves of the sheet, each running past the middle a little. */
function ink(shape, { fill = 'none', stroke, width = 0 }) {
  for (const side of [1, -1]) {
    if (!shape.some((l) => l.points.some((d) => side * d[0] > -0.12))) continue;
    const spots = shape.map((l) => l.points.map((d) => pixel(flat(d, side), side)));
    const d = shape.map((l, i) => `M${spots[i].map((p) => p.map(round).join(' ')).join('L')}${l.closed ? 'Z' : ''}`).join('');
    let line = '';
    if (stroke) {
      // How many sheet pixels one unit is here.
      const middle = shape[0].points[Math.floor(shape[0].points.length / 2)];
      const [p, q] = [middle, unit(add(middle, unit(cross(middle, [0.3, 1, 0.2])), 0.01))];
      const [a, b] = [p, q].map((e) => pixel(flat(e, side), side));
      const scale = Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.hypot(...add(point(p), point(q), -1));
      line = ` stroke="${stroke}" stroke-width="${round(width * scale)}" stroke-linejoin="round" stroke-linecap="round"`;
    }
    halves[side].push(`<path d="${d}" fill="${fill}" fill-rule="${shape.rule ?? 'nonzero'}"${line}/>`);
  }
}
const dense = ({ points, closed }, step = 3) => {
  const out = [];
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < parts; k++) out.push([a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts]);
  }
  if (!closed) out.push(points.at(-1));
  return out;
};
/** Draws a shape given in the pixels of one photo. */
const lay = (view, shape, style, surface = shell) =>
  ink(Object.assign(shape.map((l) => ({ ...l, points: dense(l).map((p) => look(view, p, surface)) })), { rule: style.rule }), style);
const sides = (shape, style, surface) => ['left', 'right'].forEach((view) => lay(view, shape, style, surface));

const flip = ([x, y, z]) => [-x, y, z];
/** A line through spots seen in any of the photos, `width` units wide on the helmet; on the other side as well. */
function line(spots, width, color, { taper = [1, 1], ramp = 8, soft = false } = {}) {
  const at = spots.map((p) => [...spot(p), p[3] ?? 0]);
  const path = (soft ? smooth(at, false)[0].points : rounded(at, false, 2)).map((p) => unflat(p, 1));
  const [one, two] = [[], []];
  path.forEach((d, i) => {
    const [a, b] = [point(path[Math.max(0, i - 1)]), point(path[Math.min(path.length - 1, i + 1)])];
    const out = unit(cross(normal(d), add(b, a, -1)));
    const t = i / (path.length - 1);
    const w = (width / 2) * Math.min(1, taper[0] + t * ramp, taper[1] + (1 - t) * ramp);
    one.push(unit(add(point(d), out, w)));
    two.push(unit(add(point(d), out, -w)));
  });
  const shape = [{ points: [...one, ...two.reverse()], closed: true }];
  ink(shape, { fill: color });
  ink(shape.map((l) => ({ ...l, points: l.points.map(flip) })), { fill: color });
}
/** An area whose corners are spots seen in any of the photos, or `flat` ones past the middle. */
function area(spots, color) {
  const points = rounded(spots.map((p) => [...spot(p), p[3] ?? 0]), true, 3);
  for (const side of [1, -1]) halves[side].push(`<path d="M${points.map((p) => pixel(p, side).map(round).join(' ')).join('L')}Z" fill="${color}"/>`);
}

// The big areas. Red is the ground.
const L = 'left';
area([['flat', -640, -20], ['back', 442, 455], ['back', 288, 453, 16], ['back', 254, 425, 12], [L, 680, 424], [L, 590, 424.5], [L, 430, 424], [L, 340, 440], [L, 230, 440], ['front', 439, 425], ['flat', 640, 0], ['flat', 640, -640], ['flat', -640, -640]], WHITE);
area([['flat', -640, -128], ['back', 442, 523], ['back', 294, 520, 9], [L, 656, 504, 10], [L, 612, 504], [L, 612, 566], [L, 700, 561], ['back', 300, 568], ['back', 442, 563], ['flat', -640, -178]], RED);
area([[L, 353, 522, 10], [L, 511, 520.5, 13], [L, 443, 626], [L, 320, 626]], RED);
line([['front', 296, 440], ['front', 319, 519, 13], [L, 260, 529], [L, 366, 526.5]], 8, RED);
line([[L, 290, 482], [L, 307, 501, 9], [L, 420, 504.5], [L, 554, 504, 13], [L, 486, 592, 8], [L, 497, 604, 7], [L, 529, 604.5]], 7, RED);
line([[L, 604, 607], [L, 656, 594]], 4, RED, { taper: [0.6, 0.2] });
line([['front', 322, 545], ['front', 344, 588], ['front', 368, 627, 30], ['front', 408, 636], ['front', 439.5, 638]], 10, RED, { taper: [0.75, 1] });

// The frame around the second sponsor, and the outline over the crown.
line([[L, 262, 356], [L, 312, 289, 15], [L, 500, 277], [L, 703, 271, 9], [L, 688, 336.5, 9], [L, 560, 340], [L, 425, 345]], 5.5, WHITE);
line([[L, 701, 274], [L, 687, 334]], 9, WHITE);
{
  const front = [['front', 439.5, 190], ['front', 395, 190], ['front', 350, 190], [L, 400, 193], [L, 470, 192]];
  const back = [['top', 311, 432], ['top', 318, 452], ['top', 333, 468], ['top', 360, 479], ['top', 393, 486], ['top', 444.5, 490]];
  line([...front, ...back], 4.8, WHITE, { soft: true });
  line(back, 12, WHITE, { taper: [0.35, 1], ramp: 1.4, soft: true });
  lay('top', poly([[448, 215], [488, 215], [488, 490], [448, 490]]), { fill: WHITE });
  lay('top', poly([[407.3, 218], [410.7, 218], [411.5, 488], [408.3, 488]]), { fill: WHITE });
  lay('top', smooth([[348, 504], [370, 516], [400, 526], [434, 531]], false), { stroke: WHITE, width: 3 });
  lay('top', smooth([[541, 504], [519, 516], [489, 526], [462, 531]], false), { stroke: WHITE, width: 3 });
  lay('top', word('H', 'tech', { from: [434, 537.5], to: [464, 537.5], tall: 13 }), { fill: WHITE });
}

const outlined = (shape, view, fill, rims, surface) => {
  for (const [stroke, width] of rims) lay(view, shape, { fill: stroke, stroke, width: width * 2 }, surface);
  lay(view, shape, { fill }, surface);
};

// The strip on the visor, which the marks go on.
sides(poly([[100, 284], [203, 311], [362, 362, 6], [355, 402, 10], [330, 408, 12], [186, 361], [100, 333]]), { fill: WHITE }, visor);

// Both sides. The right one is the mirror of the left, so only lettering turns around.
const both = (draw) => [['left', (a, b) => ({ from: a, to: b })], ['right', (a, b) => ({ from: b, to: a })]].forEach(([view, way]) => draw(view, way, view === 'left'));
both((view, way, left) => {
  // Bank: a ball with a slash, and dark letters with a white edge.
  const [ball, text] = left ? [[347, 243], way([379, 258], [587, 256.5])] : [[561, 243], way([321, 257], [526, 256])];
  const slash = left ? 1 : -1;
  const letters = word('UniCredit', 'bank', { ...text, tall: 34 });
  for (const [stroke, width] of [[WHITE, 11.5]]) lay(view, letters, { fill: stroke, stroke, width });
  lay(view, ring(...ball, 26, 26), { fill: WHITE });
  lay(view, ring(...ball, 21, 21), { fill: RED });
  lay(view, loop([[-21, 24], [-8, 1], [1, -11], [20, -21], [16, -11], [0, 7]].map(([x, y]) => [ball[0] + x * slash, ball[1] + y])), { fill: WHITE, stroke: WHITE, width: 1.5 });
  lay(view, letters, { fill: INK });

  const [seal, name] = left ? [[380, 307], way([406, 320.5], [607, 315.5])] : [[582, 305], way([351, 315], [554, 317])];
  lay(view, ring(...seal, 18), { stroke: WHITE, width: 4 });
  lay(view, word('B', 'guard', { ...way([seal[0] - 7, seal[1] + 11], [seal[0] + 8, seal[1] + 11]), tall: 22 }), { fill: WHITE, stroke: WHITE, width: 1.6 });
  lay(view, word('Bitdefender', 'guard', { ...name, tall: 25 }), { fill: WHITE, stroke: WHITE, width: 0.8 });

  // The number.
  const place = (shape) => (left ? shape : fit(shape, { from: [667, 460], to: [467, 460], tall: 76.5, box: [470, 674.5, 383.4, 460.8] }));
  const number = place(many([sixteen.one, sixteen.six]));
  lay(view, number, { fill: RED, stroke: RED, width: 25 });
  lay(view, number, { fill: INK, stroke: INK, width: 18 });
  lay(view, number, { fill: WHITE });

  lay(view, fit(many(ibm), { ...(left ? way([192, 603], [316, 602]) : way([191, 602], [315, 602])), tall: 56, box: [0, 352, 0, 190.5], lean: -0.07 }), { fill: INK });
  lay(view, word(left ? 'PAPA' : 'JULES', 'names', { ...way([531, 609.5], [603, 608]), tall: 15 }), { fill: RED });
  lay(view, word('#JB17', 'names', { ...way([354, 189], [414, 185]), tall: 7 }), { fill: WHITE });

  // The strip on the visor.
  const [maker, soft] = [way([219, 352.5], [301, 375]), way([311, 379], [348, 387])];
  lay(view, word('RICHARD MILLE', 'watch', { ...maker, tall: 11.5 }), { fill: INK, stroke: INK, width: 0.7 }, visor);
  lay(view, word('HCL', 'tech', { ...soft, tall: 11.5 }), { fill: INK }, visor);
  lay(view, word('Software', 'plain', { ...way([317, 387], [350, 394]), tall: 4.6 }), { fill: INK }, visor);
});

// Front.
{
  const shield = 'M399.5 219 Q440 207 480 219 Q482 246 470 268 Q459 287 440 297 Q421 287 410 268 Q398 246 399.5 219 Z';
  lay('front', loops(shield), { fill: YELLOW, stroke: INK, width: 2.6 });
  const band = (y, color) => lay('front', loops(`M399 ${y} Q440 ${y - 12.5} 481 ${y} V${y + 2.6} Q440 ${y - 9.9} 399 ${y + 2.6} Z`), { fill: color });
  band(210.6, '#19934a');
  band(213.1, WHITE);
  band(215.6, RED);
  const put = (shape) => move(shape, ([x, y]) => [413 + x * 0.2235, 214.5 + y * 0.2235]);
  lay('front', put(smooth(horse.body)), { fill: INK });
  lay('front', put(many(horse.light)), { stroke: '#8f9194', width: 0.5 });
  lay('front', word('S', 'letters', { from: [424, 281.5], to: [433.5, 281.5], tall: 11 }), { fill: INK });
  lay('front', word('F', 'letters', { from: [445, 281.5], to: [458, 281.5], tall: 11 }), { fill: INK });

  lay('front', ring(445, 334, 15.6), { fill: BLUE }, visor);
  lay('front', move(many(hp), ([x, y]) => [445 + x * 14.6, 334 + y * 14.6]), { stroke: '#ffffff', width: 2.6 }, visor);

  lay('front', word('VGW', 'heavy', { from: [417, 479], to: [481, 479], tall: 17.5 }), { fill: INK });
  lay('front', word('PLAY', 'heavy', { from: [432, 492.5], to: [467, 492.5], tall: 10.5 }), { fill: INK });
  for (const s of [1, -1]) {
    const x = (v) => 439.5 + s * (v - 439.5);
    const slot = poly([[321, 460, 3], [389, 459, 4], [395, 477, 5], [333, 468, 3]].map(([a, b, r]) => [x(a), b, r]));
    lay('front', slot, { fill: '#c9c8c6', stroke: '#c9c8c6', width: 5 });
    lay('front', slot, { fill: INK });
    const mesh = [];
    for (let a = 326; a < 392; a += 4.4) {
      const t = (a - 321) / 72;
      mesh.push(`M${x(a)} ${461} L${x(a + 3)} ${466.5 + t * 7.5}`);
    }
    mesh.push(`M${x(326)} 463.6 L${x(390)} 465`, `M${x(334)} 466.6 L${x(391)} 470.4`);
    lay('front', many(mesh), { stroke: '#8f9194', width: 0.9 });
  }

  const at = (shape) => move(shape, ([x, y]) => [400 + x * 0.275, 574.5 + y * 0.275]);
  lay('front', at(loops(pecten.shape)), { fill: RED, stroke: RED, width: 1.6 });
  lay('front', at(move(loops(pecten.shape), ([x, y]) => [x * 0.87, y * 0.87])), { fill: YELLOW });
  lay('front', at(many(pecten.rays)), { stroke: RED, width: 1.1 });
  lay('front', word('V-Power', 'heavy', { from: [420, 587.6], to: [512, 586], tall: 16 }), { fill: RED });
  lay('front', ring(510, 563.6, 3), { stroke: RED, width: 1.6 });
  lay('front', word('VISTAJET', 'plain', { from: [385, 617], to: [515, 617], tall: 15.5, bow: 4.5 }), { fill: RED, stroke: RED, width: 0.8 });
  lay('front', loops('M441 621 Q466 619 487 600 Q472 622 441 624.6 Z'), { fill: RED });
}

// Back.
{
  lay('back', ring(445, 202, 38, 20.5), { fill: BLUE, stroke: WHITE, width: 3 });
  lay('back', move(many(hp), ([x, y]) => [445 - x * 36, 202 - y * 18.8]), { stroke: '#ffffff', width: 5.4 });

  lay('back', word('PERONI', 'beer', { from: [284, 390], to: [437, 390], tall: 32 }), { fill: WHITE, stroke: WHITE, width: 1.4 });
  lay('back', word('NASTRO', 'plain', { from: [321, 403.5], to: [401, 403.5], tall: 9, space: 0.12 }), { fill: WHITE });
  lay('back', word('AZZURRO', 'plain', { from: [309, 418.5], to: [412, 418.5], tall: 10.5, space: 0.1 }), { fill: WHITE });
  lay('back', word('0.0', 'plain', { from: [333, 446], to: [376, 446], tall: 17 }), { fill: WHITE });
  lay('back', word('%', 'plain', { from: [379, 437], to: [392, 437], tall: 9 }), { fill: WHITE });

  lay('back', move(many(dxc), ([x, y]) => [500 + x / 2, 339 + y / 2]), { stroke: WHITE, width: 7.2 });
  lay('back', word('TECHNOLOGY', 'plain', { from: [533, 410.5], to: [616, 410.5], tall: 8.6, space: 0.04 }), { fill: WHITE });

  const six = fit(loops(sixteen.six), { ...initials.six, tall: initials.six.cap });
  const mark = [...many(initials.letters), ...six];
  for (const [stroke, width] of [[RED, 14], [INK, 9]]) lay('back', mark, { fill: stroke, stroke, width });
  lay('back', mark, { fill: WHITE });

  lay('back', ring(451, 559, 82, 32), { fill: WHITE });
  lay('back', ring(451, 559, 77.5, 28.6), { stroke: INK, width: 2.6 });
  let x = 0;
  const whole = bell.reduce((sum, [, w]) => sum + w, 0);
  for (const [path, w] of bell) {
    lay('back', move(loops(path), ([a, b]) => [397 + ((x + a) / whole) * 105, 547 + b * 0.255]), { fill: RED, stroke: RED, width: 1.8, rule: 'evenodd' });
    x += w;
  }
  lay('back', word('HELMETS', 'heavy', { from: [413, 582.4], to: [489, 582.4], tall: 5.6 }), { fill: INK });
  lay('back', ring(449, 614, 22, 14), { fill: INK });
  lay('back', ring(449, 614, 18.5, 11.4), { stroke: '#8f9194', width: 0.9 });
  lay('back', word('BELL', 'heavy', { from: [438, 617.4], to: [460, 617.4], tall: 6.6 }), { fill: WHITE });
}

// Parts that lie on the visor.
sides(poly([[238.5, 430], [306, 430], [306, 453], [236, 453]]), { fill: LABEL }, visor);
both((view, way) => {
  lay(view, word('Riva', 'script', { ...way([243, 449.5], [300, 449.5]), tall: 16 }), { fill: WHITE, stroke: WHITE, width: 0.6 }, visor);
});
sides(poly([[392, 384], [430, 384], [432, 412], [392, 412]]), { fill: RED }, visor);

const [w, h] = SHEET;
const cut = (side) => (side > 0 ? 0 : h / 2);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="${RED}"/>
${[1, -1].map((side) => `<clipPath id="c${side}"><rect y="${cut(side)}" width="${w}" height="${h / 2}"/></clipPath><g clip-path="url(#c${side})">${halves[side].join('\n')}</g>`).join('\n')}
</svg>`;
const file = process.env.OUT ? join(process.env.OUT, 'helmet-color.webp') : new URL('../src/assets/stage/helmet-color.webp', import.meta.url).pathname;
const { data, info } = await sharp(Buffer.from(svg), { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });

// Few colours keep the lossless file small: the paints, and even steps between those that touch for smooth edges.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const pairs = [[RED, WHITE], [WHITE, INK], [RED, INK], [BLUE, '#ffffff'], [YELLOW, INK], [YELLOW, RED], [INK, '#8f9194'], [WHITE, '#19934a'], [LABEL, WHITE]];
const palette = pairs.flatMap(([a, b]) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t))));
const known = new Map();
for (let i = 0; i < data.length; i += 3) {
  const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
  let best = known.get(key);
  if (!best) {
    const far = (c) => (c[0] - data[i]) ** 2 + (c[1] - data[i + 1]) ** 2 + (c[2] - data[i + 2]) ** 2;
    best = palette.reduce((m, c) => (far(c) < far(m) ? c : m));
    known.set(key, best);
  }
  data.set(best, i);
}
const { size } = await sharp(data, { raw: info }).webp({ lossless: true, effort: 6 }).toFile(file);
console.log(file, Math.round(size / 1024), 'KB');
