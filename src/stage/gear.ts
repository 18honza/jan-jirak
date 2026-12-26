/* What hangs on the second rope: the boot, the helmet and the knot, and the bolts it runs over. */
import {
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  TubeGeometry,
  type Vector3,
} from 'three';
import bootColor from '../assets/stage/boot-color.webp?url';
import bootNormal from '../assets/stage/boot-normal.webp?url';
import bootOrm from '../assets/stage/boot-orm.webp?url';
import bootModel from '../assets/stage/boot.glb?url';
import helmetColor from '../assets/stage/helmet-color.webp?url';
import helmetModel from '../assets/stage/helmet.glb?url';
import type { Point } from './chain.ts';
import { type Charm, charm, fit, knot, model, picture, shadows, shape, steel, tube, v } from './objects';
import { Rope } from './rope';

/** Height the boot and the helmet are modelled at. */
export const GEAR_HEIGHT = 300;

/** A cord that leaves the apex and follows the thing down to where it is tied. */
const sling = (from: Vector3, body: Object3D, points: [number, number, number][]) =>
  tube([from, ...points.map((p) => body.localToWorld(v(...p)))]);

/** Hung by its laces and heel, with the toe down. */
export async function boot(): Promise<Charm> {
  const body = await model(bootModel, bootColor, bootOrm, bootNormal, { metal: false, relief: 1.6 });
  body.rotation.x = 0.36;
  const { item } = fit(body, { height: GEAR_HEIGHT });
  const apex = v(0, 46);
  item.add(
    sling(apex, body, [[0, 0.83, -0.02]]),
    sling(apex, body, [[0, 0.74, -0.84]]),
    knot(46, 1.25),
  );
  return charm(item, 46, 0.95);
}

/**
  Polished paint with a black visor. The model is one piece, so the visor is found by its place: between two lines that
  run around the front of the helmet. The picture on it has old reflections painted in, so only part of it is used.
*/
async function paint() {
  const map = await picture(helmetColor, { model: true });
  const material = new MeshPhysicalMaterial({
    map, color: '#4a4c50', metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vSpot;\nvoid main() {\nvSpot = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vSpot;
        float inVisor() {
          vec2 low = vec2(vSpot.z - 0.12, vSpot.y + 0.18 + 0.2 * vSpot.z);
          vec2 most = vec2(vSpot.z - 0.12, 0.33 - vSpot.y);
          vec2 d = min(low, most);
          return d.x < 0.16 && d.y < 0.16 ? 0.16 - length(0.16 - d) : min(d.x, d.y);
        }
        void main() {`,
      )
      .replace(
        '#include <map_fragment>',
        `float visor = inVisor();
        float glass = smoothstep(-0.003, 0.003, visor);
        float seam = 1.0 - smoothstep(0.006, 0.014, abs(visor));
        vec3 worn = mix(vec3(0.85), texture2D(map, vMapUv).rgb * 1.6, 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb * worn, vec3(0.004), max(glass, seam));`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.08, glass);');
  };
  return material;
}

/** Hung in a sling around the two pivots of its visor. */
export async function helmet(): Promise<Charm> {
  const body = await shape(helmetModel, await paint());
  body.rotation.x = 0.06;
  const { item } = fit(body, { height: GEAR_HEIGHT });
  const apex = v(0, 58);
  for (const side of [-1, 1])
    item.add(sling(apex, body, [[side * 0.44, 0.86, 0.02], [side * 0.72, 0.5, 0.03], [side * 0.83, 0.05, 0.03], [side * 0.81, -0.28, 0.03]]));
  item.add(knot(58, 1.25));
  return charm(item, 58, 0.62);
}

const hanger = new MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.75, roughness: 0.42 });

/** A climbing bolt in the ground `depth` behind the rope, for a carabiner of height 1. Its ear points down. */
export function bolt(depth: number) {
  const group = new Group();
  const plate = shadows(new Mesh(new CylinderGeometry(0.17, 0.17, 0.035, 40), hanger));
  plate.rotation.x = Math.PI / 2;
  const nut = shadows(new Mesh(new CylinderGeometry(0.095, 0.095, 0.09, 6), steel));
  nut.rotation.x = Math.PI / 2;
  nut.position.z = 0.05;
  const stud = shadows(new Mesh(new CylinderGeometry(0.05, 0.05, 0.2, 20), steel));
  stud.rotation.x = Math.PI / 2;
  stud.position.z = 0.06;
  // The ear that stands off the wall and takes the carabiner.
  const ear = shadows(new Mesh(new TubeGeometry(new CatmullRomCurve3([v(0, -0.1, 0.02), v(-0.09, -0.19, 0.5 * depth), v(-0.07, -0.3, 0.86 * depth), v(0, -0.35, depth), v(0.07, -0.3, 0.86 * depth), v(0.09, -0.19, 0.5 * depth), v(0, -0.1, 0.02)]), 48, 0.026, 10), hanger));
  const face = new Group();
  face.add(plate, nut, stud, ear);
  face.position.z = -depth;
  group.add(face);
  return group;
}

/* The way a rope takes through a figure-eight, from the top down; z tells which strand lies in front. */
const EIGHT: [number, number, number][] = [
  [0, 0, 0], [0, 2, -1], [-1.33, 8, 1], [-4.4, 12.5, 0], [-3.2, 15.4, -0.3], [0, 16, -1], [3.2, 15.4, -0.3],
  [4.4, 12.5, 0], [1.33, 10, 1], [-1.33, 8, -1], [-4.4, 5.5, 0], [-3.2, 2.6, 0.3], [0, 2, 1], [3.2, 2.6, 0.3],
  [4.4, 5.5, 0], [1.33, 10, -1], [0, 12.5, 0], [0, 16, 1], [0, 19, 0],
];

/**
  A figure-eight tied on a loop: every strand lies double. Its top is at the origin, where the hanging rope goes on, and
  the loop at its foot is `length` lower.
*/
export function figureEight(length: number, radius: number) {
  const loop = radius * 6.5;
  const size = (length - loop) / 19;
  const way = new CatmullRomCurve3(EIGHT.map(([x, y, z]) => v(x * size, y * size, z * radius * 1.15)));
  const middle = way.getSpacedPoints(150);
  // Two strands side by side, half a rope to each side of the way.
  const side = (sign: number) =>
    middle.map((p, i) => {
      const [a, b] = [middle[Math.max(0, i - 1)], middle[Math.min(middle.length - 1, i + 1)]];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const off = (sign * radius * 1.02) / l;
      return v(p.x - (b.y - a.y) * off, p.y + (b.x - a.x) * off, p.z);
    });
  const [near, far] = [side(1), side(-1).reverse()];
  const y = 19 * size;
  const eye = [v(-radius * 1.9, y + loop * 0.42), v(-radius * 1.5, y + loop * 0.8), v(0, y + loop), v(radius * 1.5, y + loop * 0.8), v(radius * 1.9, y + loop * 0.42)];
  const tail = [v(radius * 1.7, -radius * 3), v(radius * 2.3, -radius * 9)];
  // The hanging rope arrives in the middle and moves over to its own strand.
  const path = new CatmullRomCurve3([v(0, 0), ...near.slice(8), ...eye, ...far.slice(0, -4), ...tail]);
  const points = path.getSpacedPoints(420);
  const link = path.getLength() / 420;
  const rope = new Rope(points.length, radius);
  rope.update(points, link, 0, (along) => {
    const s = Math.min(points.length - 1.001, along / link);
    const [a, b] = [points[s | 0], points[(s | 0) + 1]];
    return a.z + (b.z - a.z) * (s % 1);
  });
  const group = new Group();
  group.add(rope.mesh, tape(points[points.length - 2], points[points.length - 1], radius));
  return { group, dispose: () => rope.dispose() };
}

const black = new MeshStandardMaterial({ color: '#141415', roughness: 0.42 });

/** The cut end of a rope, melted and taped. */
export function tape(before: Point & { z?: number }, end: Point & { z?: number }, radius: number) {
  const band = shadows(new Mesh(new CylinderGeometry(radius * 1.05, radius * 1.05, radius * 3.4, 32), black));
  band.position.set(end.x, -end.y, end.z ?? 0);
  band.rotation.z = Math.atan2(-(end.x - before.x), -(end.y - before.y));
  return band;
}
