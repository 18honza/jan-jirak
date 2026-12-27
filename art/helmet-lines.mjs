/* Outlines on the helmet, measured on the photo of its left side. Shared by the shape and the paint. */
import { flat, look, shell, visor } from './helmet-surface.mjs';

/** Rounds the corners of a path. A point is [x, y, radius]. */
export function rounded(points, closed = true, step = 1) {
  const out = [];
  const n = points.length;
  points.forEach((p, i) => {
    const r = p[2] ?? 0;
    if (!r || (!closed && (i === 0 || i === n - 1))) return out.push([p[0], p[1]]);
    const [a, b] = [points[(i - 1 + n) % n], points[(i + 1) % n]];
    const way = (q) => [Math.hypot(q[0] - p[0], q[1] - p[1])].flatMap((l) => [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]);
    const [u, w] = [way(a), way(b)];
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1]))) / 2;
    const cut = Math.min(r / Math.tan(half), u[2] * 0.48, w[2] * 0.48);
    const [s, e] = [[p[0] + u[0] * cut, p[1] + u[1] * cut], [p[0] + w[0] * cut, p[1] + w[1] * cut]];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      // A conic close to the true arc.
      const m = Math.sin(half);
      const [f, g, h] = [(1 - t) ** 2, 2 * t * (1 - t) * m, t * t];
      out.push([0, 1].map((j) => (s[j] * f + p[j] * g + e[j] * h) / (f + g + h)));
    }
  });
  const line = [];
  const last = closed ? out.length : out.length - 1;
  for (let i = 0; i < last; i++) {
    const [a, b] = [out[i], out[(i + 1) % out.length]];
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < parts; k++) line.push([a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts]);
  }
  if (!closed) line.push(out[out.length - 1]);
  return line;
}

/** Puts points at even distances along a loop, and keeps its sharp corners. */
function even(loop, step) {
  const clean = loop.filter((p, i) => i === 0 || Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) > 1e-3);
  const n = clean.length;
  const reach = 4;
  const sharp = clean.map((p, i) => {
    const [a, b] = [clean[(i - reach + n) % n], clean[(i + reach) % n]];
    const [u, w] = [Math.atan2(p[1] - a[1], p[0] - a[0]), Math.atan2(b[1] - p[1], b[0] - p[0])];
    return Math.abs(((w - u + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  });
  const corners = clean.map((_, i) => i).filter((i) => {
    if (sharp[i] < 0.5) return false;
    for (let d = -6; d <= 6; d++) if (d && (sharp[(i + d + n) % n] > sharp[i] || (sharp[(i + d + n) % n] === sharp[i] && d < 0))) return false;
    return true;
  });
  if (!corners.length) corners.push(0);
  const out = [];
  corners.forEach((from, c) => {
    const to = corners[(c + 1) % corners.length];
    const run = [clean[from]];
    let i = from;
    do { i = (i + 1) % n; run.push(clean[i]); } while (i !== to);
    const far = [0];
    for (let k = 1; k < run.length; k++) far.push(far[k - 1] + Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]));
    const all = far[far.length - 1];
    const parts = Math.max(1, Math.round(all / step));
    for (let k = 0, at = 0; k < parts; k++) {
      const s = (k / parts) * all;
      while (far[at + 1] < s) at++;
      const t = (s - far[at]) / (far[at + 1] - far[at] || 1);
      out.push([0, 1].map((j) => run[at][j] + (run[at + 1][j] - run[at][j]) * t));
    }
  });
  return out;
}

const onSide = (points, surface, step = 6) => even(rounded(points, true, 0.5).map((p) => flat(look('left', p, surface))), step);

/** Height of the lower edge of the shell; `z` runs from the back to the front. */
const RIM = [[-300, -207], [-178, -207], [-70, -206], [0, -200], [60, -196], [129, -196], [210, -200], [290, -210], [340, -222], [400, -228]];
export function rim(z) {
  const i = Math.max(1, RIM.findIndex((p) => p[0] >= z));
  const [a, b] = [RIM[i - 1], RIM[i]];
  const t = (z - a[0]) / (b[0] - a[0]);
  return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
}

/** The visor with its arm to the pivot. Its front end lies past the silhouette, where the two halves meet. */
const GLASS = [
  [150, 297], [203, 314], [280, 340], [358, 364, 6], [390, 337, 14], [410, 329, 12], [428, 333, 14], [438, 352, 10], [440, 412, 8], [434, 424, 10],
  [385, 425, 12], [361, 434, 12], [316, 486, 4], [303, 496, 5], [277, 496, 4], [263, 456, 8], [235, 453, 8], [146, 451.5], [100, 451.5],
];
const inset = (points, by) => {
  const loop = rounded(points, true, 2);
  const n = loop.length;
  return loop.map((p, i) => {
    const [a, b] = [loop[(i - 2 + n) % n], loop[(i + 2) % n]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
  });
};

/** The shell runs under the visor a little, and ends at the rim. */
function shellLoop() {
  const hole = inset(GLASS, 9);
  // From the front edge of the hole, once around the pivot and back to the front.
  const seen = hole.filter(([x, y]) => x > 215 - (y - 320) * 0.42 - 60);
  const start = seen.reduce((m, p, i) => (p[1] < seen[m][1] && p[0] < 230 ? i : m), 0);
  const ring = [...seen.slice(start), ...seen.slice(0, start)].map((p) => flat(look('left', p)));
  const lower = [];
  for (let z = 420; z >= -330; z -= 3) lower.push(flat(look('left', [490 - z, 420 - rim(z)])));
  const lean = (p) => Math.atan2(p[1], p[0]);
  const half = (a) => [(451 + 36 * Math.cos(a)) * Math.cos(a), (451 + 36 * Math.cos(a)) * Math.sin(a)];
  const isMiddle = (p) => Math.hypot(...p) > 451 + 36 * Math.cos(lean(p)) - 0.4;
  const open = lower.slice(lower.findLastIndex((p) => isMiddle(p) && p[0] > 0), lower.findIndex((p) => isMiddle(p) && p[0] < 0) + 1);
  const window = ring.slice(ring.findLastIndex((p, i) => i < ring.length / 2 && isMiddle(p)), ring.findLastIndex((p, i) => i <= ring.length && !isMiddle(p)) + 2);
  const arc = (from, to) => {
    const parts = Math.ceil(Math.abs(to - from) / 0.01);
    return Array.from({ length: parts - 1 }, (_, i) => half(from + ((to - from) * (i + 1)) / parts));
  };
  const last = open[open.length - 1];
  const over = arc(lean(last) < 0 ? lean(last) + Math.PI * 2 : lean(last), lean(window[0]));
  const down = arc(lean(window[window.length - 1]), lean(open[0]));
  return even([...open, ...over, ...window, ...down], 9);
}

export const regions = {
  shell: shellLoop(),
  visor: onSide(GLASS, visor),
  strip: onSide([[150, 298.5], [203, 315.5], [280, 341.5], [352, 363.5, 5], [349, 397, 9], [332, 402, 12], [260, 380], [186, 355], [130, 338]], visor),
  riva: onSide([[238.5, 432, 1], [305, 432, 1], [304, 451.5, 1], [237, 450.5, 1]], visor, 10),
  slot: onSide([[396, 391, 8], [424, 388, 9], [428, 397, 6], [424, 408, 8], [398, 407, 8]], visor, 4),
};
