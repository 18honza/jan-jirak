/*
  The outer surface of the helmet as a function, and where a spot seen from one side lies on it. Shared by the shape and
  the paint. Sizes are pixels of the 886 px product photos the silhouettes were measured on. The helmet looks along z,
  y is up and its left side is at positive x; the origin is in the middle, between the two numbers.
*/

/** Size of the paint, and its pixels per unit. */
export const SHEET = [2048, 3264];
const DENSITY = 2.1;

const HALF = 245.5;
const turn = Math.PI * 2;

/** A smooth closed curve through [angle, value] pairs. */
function around(pairs, blur = 0.02) {
  const at = pairs.map(([a, r]) => [((a % turn) + turn) % turn, r]).sort((a, b) => a[0] - b[0]);
  const n = 2048;
  const raw = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * turn;
    let k = at.findIndex((p) => p[0] > a);
    if (k < 0) k = at.length;
    const p = (j) => {
      const m = at[((j % at.length) + at.length) % at.length];
      return [m[0] + Math.floor(j / at.length) * turn, m[1]];
    };
    const [p0, p1, p2, p3] = [p(k - 2), p(k - 1), p(k), p(k + 1)];
    const h = p2[0] - p1[0];
    const t = (a - p1[0]) / h;
    // Slopes are held back where the points turn, so the curve does not swing past them.
    const slope = (l, m, r) => {
      const [d, e] = [(m[1] - l[1]) / (m[0] - l[0]), (r[1] - m[1]) / (r[0] - m[0])];
      return d * e <= 0 ? 0 : (2 * d * e) / (d + e);
    };
    const [m1, m2] = [slope(p0, p1, p2) * h, slope(p1, p2, p3) * h];
    return p1[1] * (2 * t ** 3 - 3 * t * t + 1) + m1 * (t ** 3 - 2 * t * t + t) + p2[1] * (3 * t * t - 2 * t ** 3) + m2 * (t ** 3 - t * t);
  });
  const reach = Math.round((blur / turn) * n * 2.5);
  const soft = raw.map((_, i) => {
    let [sum, all] = [0, 0];
    for (let d = -reach; d <= reach; d++) {
      const g = Math.exp(-((((d / n) * turn) / blur) ** 2) / 2);
      sum += g * raw[(i + d + n) % n];
      all += g;
    }
    return sum / all;
  });
  return (a) => {
    const f = ((((a % turn) + turn) % turn) / turn) * n;
    const i = Math.floor(f) % n;
    return soft[i] + (soft[(i + 1) % n] - soft[i]) * (f - Math.floor(f));
  };
}
const polar = (points) => points.map(([z, y]) => [Math.atan2(y, z), Math.hypot(z, y)]);
const degrees = (pairs) => pairs.map(([a, r]) => [(a * Math.PI) / 180, r]);

// Silhouette from the side: [z, y].
const brow = [[25, 283.5], [75, 278], [129, 260], [169, 240], [196, 220], [217, 200], [234, 180], [247, 160], [259, 140], [268, 120], [276, 100]];
const eyes = [[283, 80], [290, 60], [298, 40], [308, 20], [318, 0], [330, -20]];
const chin = [[353, -47], [361, -58], [364, -70], [364.5, -85], [364, -100], [362, -120], [359, -140], [356, -160], [352, -180], [348, -200], [343, -220], [334, -236]];
const below = [[290, -290], [200, -330], [0, -339], [-120, -290], [-184, -200]];
const back = [[-200, -180], [-215, -160], [-229, -140], [-243, -120], [-253, -100], [-261, -80], [-268, -60], [-274, -40], [-278, -20], [-280, 0], [-280, 20], [-277, 40], [-274, 60], [-268, 80], [-261, 100], [-252, 120], [-240, 140], [-226, 158]];
const lid = [[-79, 260], [-126, 240], [-160, 220], [-197, 200], [-236, 179.5]];

const body = around(polar([...brow, ...eyes, ...chin, ...below, ...back, [-205, 178], [-172, 196], [-135, 220], [-100, 238], [-60, 255], [-15, 276]]), 0.012);
const upper = around(polar([...brow, ...eyes, [330, -60], [320, -100], [280, -250], [0, -310], [-150, -180], [-240, -40], [-262, 60], [-256, 120], ...lid, [-30, 277]]), 0.012);
const glass = around(polar([...brow.slice(0, -1), [287, 100], [292.5, 87], [343, -32], [352, -52], [345, -100], [280, -250], [0, -330], ...back.slice(4), [-160, 200], [-60, 255]]), 0.006);

// How full the surface is between the side and the silhouette; 2 and 2 is an ellipse.
const full = around(degrees([[-20, 1.86], [15, 1.8], [50, 1.95], [90, 2], [125, 2.15], [145, 2.5], [160, 2.3], [185, 2], [270, 2], [320, 1.95]]), 0.12);
const square = around(degrees([[0, 1.95], [90, 2], [150, 2.15], [185, 2], [270, 2]]), 0.12);

const smooth = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const soften = (a, b, k) => -smooth(-a, -b, k);

function oval(d, R, wide = HALF) {
  const side = Math.abs(d[0]);
  const flat = Math.hypot(d[1], d[2]);
  const angle = Math.atan2(d[1], d[2]);
  const [r, p, q] = [R(angle), full(angle), square(angle)];
  let [low, high] = [100, 480];
  for (let i = 0; i < 34; i++) {
    const m = (low + high) / 2;
    if (((m * flat) / r) ** p + ((m * side) / wide) ** q > 1) high = m;
    else low = m;
  }
  return (low + high) / 2;
}

/** Below the edge at the back the shell falls inwards behind this plane. */
const UNDER = [0, -0.3, -0.954];
const TIP = UNDER[1] * 179.5 + UNDER[2] * -235;

/** Distance from the origin to the shell in this direction. */
export function shell(d) {
  const down = d[1] * UNDER[1] + d[2] * UNDER[2];
  const cut = down > 0.05 ? TIP / down : 9999;
  return soften(oval(d, body), smooth(oval(d, upper, HALF - 1.5), cut, 5), 9);
}
export const visor = (d) => Math.max(oval(d, glass, HALF + 5), shell(d) + 4.5);

export const unit = (a) => {
  const l = Math.hypot(...a);
  return a.map((x) => x / l);
};
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a, b, s = 1) => a.map((x, i) => x + b[i] * s);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const point = (d, surface = shell, lift = 0) => {
  const r = surface(d) + lift;
  return d.map((x) => x * r);
};
export function normal(d, surface = shell, step = 0.004) {
  const a = unit(cross(d, Math.abs(d[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0]));
  const b = cross(d, a);
  const near = (v, s) => point(unit(add(d, v, s * step)), surface);
  const n = unit(cross(add(near(a, 1), near(a, -1), -1), add(near(b, 1), near(b, -1), -1)));
  return dot(n, d) < 0 ? n.map((x) => -x) : n;
}

/** A direction as a spot on the flat half, in units: `y` runs up, `z` runs to the front. With `side` it may lie past the edge. */
export function flat(d, side = Math.sign(d[0]) || 1) {
  const lean = Math.acos(Math.max(-1, Math.min(1, side * d[0]))) / (Math.PI / 2);
  const angle = Math.atan2(d[1], d[2]);
  const reach = (451 + 36 * Math.cos(angle)) * lean;
  return [reach * Math.cos(angle), reach * Math.sin(angle)];
}
export function unflat([z, y], side) {
  const angle = Math.atan2(y, z);
  const lean = Math.min(1, Math.hypot(z, y) / (451 + 36 * Math.cos(angle))) * (Math.PI / 2);
  return [side * Math.cos(lean), Math.sin(lean) * Math.sin(angle), Math.sin(lean) * Math.cos(angle)];
}
/** A spot on the flat half as a pixel of the paint. The left side of the helmet is the upper half. */
export const pixel = ([z, y], side) => [
  SHEET[0] / 2 - 36 * DENSITY + z * DENSITY,
  (side > 0 ? 453 : 453 + SHEET[1] / DENSITY / 2) * DENSITY - y * DENSITY,
];

/**
  From a spot in one of the photos to a direction. The photo of the left side is `left`; `right` is measured on the same
  photo, so both sides of the helmet can share one drawing.
*/
export const views = {
  left: { to: ([x, y]) => [null, 420 - y, 490 - x], sign: 1 },
  right: { to: ([x, y]) => [null, 420 - y, 490 - x], sign: -1 },
  front: { to: ([x, y]) => [x - 439.5, 420 - y, null], sign: 1 },
  back: { to: ([x, y]) => [442 - x, 420 - y, null], sign: -1 },
  top: { to: ([x, y]) => [(444.5 - x) * 1.016, null, (400 - y) * 1.016], sign: 1 },
};
export function look(view, spot, surface = shell) {
  const { to, sign } = views[view];
  const p = to(spot);
  const open = p.indexOf(null);
  // Walks along the line of sight from the outside until it meets the surface.
  const at = (s) => {
    const q = [...p];
    q[open] = s;
    const l = Math.hypot(...q) || 1e-6;
    return l - surface(q.map((x) => x / l));
  };
  let [low, high] = [0, sign * 420];
  if (at(low) > 0) {
    // Beside the silhouette: the nearest spot on it.
    const q = [...p];
    q[open] = 0;
    return unit(q.map((x, i) => (i === open ? 1e-6 * sign : x)));
  }
  for (let i = 0; i < 40; i++) {
    const m = (low + high) / 2;
    if (at(m) > 0) high = m;
    else low = m;
  }
  const q = [...p];
  q[open] = low;
  return unit(q);
}
