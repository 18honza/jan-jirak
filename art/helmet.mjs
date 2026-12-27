/*
  Models the racing helmet from nothing: Charles Leclerc's 2025 Bell HP77. It writes helmet.glb with five parts, named
  after what they are made of: `paint`, `label`, `visor`, `metal` and `rubber`. Then art/helmet-paint.mjs draws the livery.

    npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions delaunator meshoptimizer
    node art/helmet.mjs
*/
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { add, cross, dot, flat, look, normal, pixel, point, SHEET, shell, unflat, unit, visor } from './helmet-surface.mjs';
import { regions, rim } from './helmet-lines.mjs';

const tools = createRequire(join(process.env.TOOLS ?? process.cwd(), 'x.js'));
const load = (name) => import(tools.resolve(name));
const Delaunator = (await load('delaunator')).default;
const { Document, NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const { quantize, reorder } = await load('@gltf-transform/functions');
const { MeshoptEncoder } = await load('meshoptimizer');

const parts = Object.fromEntries(['paint', 'label', 'visor', 'metal', 'rubber'].map((n) => [n, { at: [], normal: [], uv: [], color: [], faces: [] }]));

const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
function vertex(part, p, n, { uv, color } = {}) {
  part.at.push(...p);
  part.normal.push(...n);
  if (uv) part.uv.push(uv[0] / SHEET[0], uv[1] / SHEET[1]);
  if (color) part.color.push(...color, 1);
  return part.at.length / 3 - 1;
}
/** Adds a triangle with its front on the side its normals point to. */
function face(part, a, b, c) {
  const [p, q, r] = [a, b, c].map((i) => part.at.slice(i * 3, i * 3 + 3));
  const n = part.normal.slice(a * 3, a * 3 + 3);
  const way = cross(add(q, p, -1), add(r, p, -1));
  if (Math.hypot(...way) < 1e-5) return;
  if (dot(way, n) < 0) part.faces.push(a, c, b);
  else part.faces.push(a, b, c);
}

const inside = ([x, y], loop) => {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [[a, b], [c, d]] = [loop[i], loop[j]];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd;
  }
  return odd;
};

/** Covers a closed loop on the flat half with triangles, finer where the surface bends more. */
function mesh(loop, surface, error) {
  const [zs, ys] = [loop.map((p) => p[0]), loop.map((p) => p[1])];
  const points = loop.map(([z, y]) => ({ z, y, r: 7 }));
  const spots = [];
  const step = 4;
  for (let y = Math.min(...ys), row = 0; y < Math.max(...ys); y += step * 0.87, row++)
    for (let z = Math.min(...zs) + (row % 2) * step * 0.5; z < Math.max(...zs); z += step) {
      if (!inside([z, y], loop)) continue;
      const bend = [[6, 0], [0, 6]].map(([a, b]) => {
        const [m, n] = [normal(unflat([z - a, y - b], 1), surface), normal(unflat([z + a, y + b], 1), surface)];
        return Math.acos(Math.min(1, dot(m, n))) / 12;
      });
      spots.push({ z, y, r: Math.min(26, Math.max(5, Math.sqrt((8 * error) / Math.max(...bend, 1e-6)))) });
    }
  // Tight places first, so that the coarse net grows around them.
  spots.sort((a, b) => a.r - b.r);
  const cells = new Map();
  const cell = (z, y) => `${Math.floor(z / 26)},${Math.floor(y / 26)}`;
  const put = (p) => {
    const key = cell(p.z, p.y);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(p);
  };
  points.forEach(put);
  for (const s of spots) {
    let free = true;
    for (let i = -1; i < 2 && free; i++)
      for (let j = -1; j < 2 && free; j++)
        for (const o of cells.get(cell(s.z + i * 26, s.y + j * 26)) ?? [])
          if (Math.hypot(o.z - s.z, o.y - s.y) < Math.min(s.r, Math.max(o.r, s.r * 0.72))) { free = false; break; }
    if (free) { points.push(s); put(s); }
  }
  const { triangles } = Delaunator.from(points, (p) => p.z, (p) => p.y);
  const faces = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const t = [triangles[i], triangles[i + 1], triangles[i + 2]];
    const middle = [0, 1].map((k) => t.reduce((s, j) => s + (k ? points[j].y : points[j].z), 0) / 3);
    if (inside(middle, loop)) faces.push(t);
  }
  return { points: points.map((p) => [p.z, p.y]), faces };
}

/** Lays a region on both halves of a surface, with a rounded edge `depth` deep where it does not meet the other half. */
function cover(part, loop, surface, { lift = 0, depth = 0, error = 0.2, look: dress }) {
  const net = mesh(loop, surface, error);
  for (const side of [1, -1]) {
    const middle = (p) => Math.abs(unflat(p, side)[0]) < 2e-3;
    const spots = net.points.map((p) => {
      const d = unflat(p, side);
      const n = normal(d, surface);
      if (middle(p)) { n[0] = 0; d[0] = 0; }
      return { p, at: point(d, surface, lift), n: unit(n), d };
    });
    const first = spots.map((s) => vertex(part, s.at, s.n, dress(s, side)));
    for (const [a, b, c] of net.faces) face(part, first[a], first[b], first[c]);
    if (!depth) continue;
    const size = loop.length;
    const round = Math.min(depth, 1.6);
    const rings = loop.map((_, i) => {
      const [s, before, after] = [spots[i], spots[(i - 1 + size) % size], spots[(i + 1) % size]];
      let out = unit(cross(add(after.at, before.at, -1), s.n));
      const probe = [loop[i][0], loop[i][1]];
      const ahead = flat(unit(add(s.at, out, 3)));
      if (inside([probe[0] + (ahead[0] - probe[0]), probe[1] + (ahead[1] - probe[1])], loop)) out = out.map((x) => -x);
      if (middle(s.p)) out = unit([0, out[1], out[2]]);
      return [0.5, 1].map((t) => {
        const a = (t * Math.PI) / 2;
        const n = unit(add(s.n.map((x) => x * Math.cos(a)), out, Math.sin(a)));
        return [add(add(s.at, out, Math.sin(a) * round), s.n, (Math.cos(a) - 1) * round), n];
      }).concat([[add(add(s.at, out, round), s.n, -depth), out]]).map(([at, n]) => vertex(part, at, n, dress({ ...s, edge: true }, side)));
    });
    for (let i = 0; i < size; i++) {
      const j = (i + 1) % size;
      if (middle(loop[i]) && middle(loop[j])) continue;
      const [a, b] = [[first[i], ...rings[i]], [first[j], ...rings[j]]];
      for (let k = 0; k < a.length - 1; k++) {
        face(part, a[k], a[k + 1], b[k]);
        face(part, b[k], a[k + 1], b[k + 1]);
      }
    }
  }
}

const inPaint = ({ d }, side) => ({ uv: pixel(flat(d), side) });

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * Math.min(1, Math.max(0, t)));
const [WINE, AMBER, OLIVE, EDGE] = ['#4a1710', '#a4501c', '#a89a2c', '#d9a24c'].map(linear);
/** The mirror on the visor is wine red in front, and turns to gold and green around the side. */
const mirror = ({ at, edge }) => {
  if (edge) return { color: EDGE };
  const side = Math.abs(at[0]) / 245;
  const color = side < 0.62 ? mix(WINE, AMBER, side / 0.62) : mix(AMBER, OLIVE, (side - 0.62) / 0.3);
  return { color: at[2] < 165 ? mix(mix(AMBER, WINE, 0.45), color, (at[2] - 60) / 105) : color };
};

cover(parts.paint, regions.shell, shell, { depth: 0, error: 0.2, look: inPaint });
cover(parts.visor, regions.visor, visor, { depth: 6, error: 0.32, look: mirror });
cover(parts.paint, regions.strip, visor, { lift: 0.9, depth: 0.8, error: 0.25, look: inPaint });
cover(parts.label, regions.riva, visor, { lift: 0.5, error: 0.3, look: inPaint });
cover(parts.paint, regions.slot, visor, { lift: 0.4, error: 0.3, look: inPaint });

/** Joins closed rings of the same length into a skin. `rings` hold [position, normal, colour]. */
function skin(part, rings, closed = true) {
  const rows = rings.map((ring) => ring.map(([p, n, color]) => vertex(part, p, n, { color })));
  for (let i = 0; i < rows.length - 1; i++) {
    const size = rows[i].length;
    for (let j = 0; j < (closed ? size : size - 1); j++) {
      const k = (j + 1) % size;
      face(part, rows[i][j], rows[i + 1][j], rows[i][k]);
      face(part, rows[i][k], rows[i + 1][j], rows[i + 1][k]);
    }
  }
}

// The rubber around the neck, the red rim of the lining below it, and the dark inside.
{
  const half = Array.from({ length: 53 }, (_, i) => {
    const a = (i / 52) * Math.PI;
    let y = -205;
    let d;
    // The rim's height depends on how far to the front it is, which depends on its height.
    for (let k = 0; k < 14; k++) {
      let [low, high] = [0, Math.PI / 2];
      for (let j = 0; j < 30; j++) {
        const m = (low + high) / 2;
        d = [Math.sin(a) * Math.cos(m), -Math.sin(m), Math.cos(a) * Math.cos(m)];
        if (point(d)[1] < y) high = m;
        else low = m;
      }
      y = rim(point(d)[2]);
    }
    return point(d);
  });
  const path = [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  const out = path.map((p, i) => {
    const [a, b] = [path[(i - 1 + path.length) % path.length], path[(i + 1) % path.length]];
    const n = unit(cross([b[0] - a[0], 0, b[2] - a[2]], [0, 1, 0]));
    return n[0] * p[0] + n[2] * p[2] < 0 ? n.map((x) => -x) : n;
  });
  const sweep = (profile, color) => {
    const rings = profile.map(([o, u], k) => {
      const [a, b] = [profile[Math.max(0, k - 1)], profile[Math.min(profile.length - 1, k + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const lean = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      return path.map((p, i) => {
        const at = add([p[0], p[1] + (typeof u === 'function' ? u(p) : u), p[2]], out[i], o);
        return [at, unit([out[i][0] * lean[0], lean[1], out[i][2] * lean[0]]), color];
      });
    });
    skin(parts.rubber, rings);
  };
  sweep([[-3, 5], [1.5, 5], [3.9, 2.6], [4, -5], [2.6, -11], [-1, -13.2], [-9, -12]], linear('#1a1a1b'));
  sweep([[-7, -9], [-8.6, -18], [-12, -22], [-17, -20]], linear('#b3141a'));
  const inner = (s, y, color, up) => path.map((p, i) => [[p[0] * s, y + (p[1] + 205) * 0.6, p[2] * s], up ? [0, -1, 0] : unit([-out[i][0], -0.5, -out[i][2]]), color]);
  const pad = linear('#1d1d1f');
  skin(parts.rubber, [inner(0.94, -222, pad), inner(0.68, -190, pad), inner(0.3, -60, pad, true), inner(0.01, -50, pad, true)]);
}

/** A turned part standing on the surface: `profile` runs from the middle outwards as [radius, height]. */
function turned(part, spot, surface, profile, color, around = 24, lift = 0) {
  for (const view of ['left', 'right']) {
    const d = look(view, spot, surface);
    const n = normal(d, surface);
    const base = add(point(d, surface), n, lift);
    const a = unit(cross(n, [0, 1, 0]));
    const b = cross(n, a);
    const ring = ([r, h, c], k) => {
      const [p, q] = [profile[Math.max(0, k - 1)], profile[Math.min(profile.length - 1, k + 1)]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const lean = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      return Array.from({ length: around }, (_, i) => {
        const t = (i / around) * Math.PI * 2;
        const o = add(a.map((x) => x * Math.cos(t)), b, Math.sin(t));
        return [add(add(base, o, r), n, h), unit(add(n.map((x) => x * lean[1]), o, lean[0])), linear(c ?? color)];
      });
    };
    skin(part, profile.map(ring));
  }
}
const RED = '#c3101c';
const STEEL = '#c9ccd1';
const INK = '#17181a';
// Post for the neck restraint: a red cone with a steel bolt.
turned(parts.metal, [592, 553], shell, [
  [0.1, 21, '#55585c'], [3.6, 21, '#55585c'], [3.8, 24, STEEL], [8.8, 24, STEEL], [9.8, 18, STEEL], [9.9, 18, RED], [15.4, 18, RED], [16.4, 17, RED],
  [17, 12, RED], [20, 9.5, RED], [30, 7.5, RED], [38, 6, RED], [41.5, 4.5, RED], [43, 2, RED], [43, -6, RED],
], RED, 26);
// The visor's pivot and its two black screws.
turned(parts.metal, [412, 359], visor, [[0.1, 1, '#3a0508'], [5, 1, '#3a0508'], [6, 3.4, RED], [14, 3.8, RED], [16, 3, RED], [17, 3.6, RED], [21, 3.2, RED], [22.4, 1.6, RED], [22.6, -2, RED]], RED, 24);
turned(parts.rubber, [388, 398], visor, [[0.1, 7], [5, 7], [6, 9], [11, 8.6], [12.4, 7], [12.6, 3], [16, 2.4], [17, 0.6], [17, -2]], INK, 18);
turned(parts.metal, [388, 398], visor, [[0.1, 9.6], [4.4, 9.4], [5.2, 8]], '#8c9096', 10);
turned(parts.rubber, [343, 420], visor, [[0.1, 2.2], [9, 2.2], [10.8, 1.4], [11.4, -1]], INK, 16);
turned(parts.rubber, [302, 472], visor, [[0.1, 3], [10.5, 3], [11.6, 4.2], [13.6, 3.8], [14.8, 2], [15, -2]], INK, 18);
// The button that holds the visor shut.
turned(parts.metal, [411, 486], shell, [[0.1, 5.2], [5, 4.9], [9, 3.6], [11.4, 1.4], [12, -1]], STEEL, 18);

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
for (const [name, part] of Object.entries(parts)) {
  const count = part.at.length / 3;
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const primitive = doc.createPrimitive()
    .setIndices(accessor('SCALAR', count < 65536 ? new Uint16Array(part.faces) : new Uint32Array(part.faces)))
    // One unit is the helmet's height, roughly.
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(part.at.map((x) => x / 505))))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(part.normal)));
  if (part.uv.length) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(part.uv)));
  if (part.color.length) primitive.setAttribute('COLOR_0', accessor('VEC4', new Uint8Array(part.color.map((x) => Math.round(x * 255)))).setNormalized(true));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  console.log(name, count, 'points', part.faces.length / 3, 'triangles');
}
await MeshoptEncoder.ready;
await doc.transform(
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 12, quantizeTexcoord: 14, cleanup: true }),
);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const file = new URL('../src/assets/stage/helmet.glb', import.meta.url).pathname;
await io.write(process.env.OUT ? join(process.env.OUT, 'helmet.glb') : file, doc);
