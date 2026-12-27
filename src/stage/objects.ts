/* The things on the rope: their models, materials and light. Sizes are CSS pixels at scale 1, y grows upwards. */
import {
  BackSide,
  Box3,
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Path,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import axeColor from '../assets/stage/axe-color.webp?url';
import axeNormal from '../assets/stage/axe-normal.webp?url';
import axeOrm from '../assets/stage/axe-orm.webp?url';
import axeModel from '../assets/stage/axe.glb?url';
import carabinerNormal from '../assets/stage/carabiner-normal.webp?url';
import carabinerModel from '../assets/stage/carabiner.glb?url';
import clipboardColor from '../assets/stage/clipboard-color.webp?url';
import clipboardNormal from '../assets/stage/clipboard-normal.webp?url';
import clipboardOrm from '../assets/stage/clipboard-orm.webp?url';
import clipboardSheet from '../assets/stage/clipboard-sheet.webp?url';
import clipboardModel from '../assets/stage/clipboard.glb?url';
import headBack from '../assets/stage/head-back.webp?url';
import headFront from '../assets/stage/head-front.webp?url';
import outline from '../assets/stage/head-outline.json';
import laptopColor from '../assets/stage/laptop-color.webp?url';
import laptopNormal from '../assets/stage/laptop-normal.webp?url';
import laptopOrm from '../assets/stage/laptop-orm.webp?url';
import laptopScreen from '../assets/stage/laptop-screen.webp?url';
import laptopModel from '../assets/stage/laptop.glb?url';
import phoneColor from '../assets/stage/phone-color.webp?url';
import phoneDisplay from '../assets/stage/phone-display.webp?url';
import phoneNormal from '../assets/stage/phone-normal.webp?url';
import phoneOrm from '../assets/stage/phone-orm.webp?url';
import phoneModel from '../assets/stage/phone.glb?url';
import type { Point } from './chain.ts';
import { type CharmId, PRINT_RATIO, things } from './layout.ts';

/** Thickness of the carabiner's bar as a share of its height. */
export const BAR = 0.116;
const CARABINER_HEIGHT = 1.898;
/** Width the print is modelled at. */
export const PRINT_WIDTH = 760;

const gltf = new GLTFLoader();

/** Loads a picture and unpacks it away from the main thread, so the page keeps moving meanwhile. */
export async function picture(url: string, { colour = true, model = false } = {}) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const bitmap = await createImageBitmap(await answer.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const texture = new Texture(bitmap);
  texture.onUpdate = () => bitmap.close();
  texture.needsUpdate = true;
  if (colour) texture.colorSpace = SRGBColorSpace;
  // A bitmap cannot be turned over while it is sent to the graphics card, so the material reads it upside down.
  texture.flipY = false;
  if (!model) {
    texture.repeat.y = -1;
    texture.offset.y = 1;
  }
  texture.anisotropy = 8;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

export async function shape(url: string, material: MeshStandardMaterial) {
  const { scene } = await gltf.loadAsync(url);
  scene.traverse((o) => {
    if (o instanceof Mesh) o.material = material;
  });
  return shadows(scene);
}

export function shadows<T extends Object3D>(object: T) {
  object.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  return object;
}

/** `metal` is false for things without any metal; their normal map can be made stronger with `relief`. */
export async function model(
  url: string, color: string, orm: string, normal: string, { metal = true, relief = 1 } = {},
) {
  const [map, surface, normalMap] = await Promise.all([
    picture(color, { model: true }),
    picture(orm, { colour: false, model: true }),
    picture(normal, { colour: false, model: true }),
  ]);
  const metals = metal ? { metalnessMap: surface, metalness: 1 } : { metalness: 0 };
  const normalScale = new Vector2(relief, relief);
  return shape(url, new MeshStandardMaterial({ map, roughnessMap: surface, ...metals, normalMap, normalScale }));
}

/** A photo studio in the dark: softboxes that only show as reflections and soft light. */
export function studio(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#17181a', side: BackSide })));
  const box = (w: number, h: number, x: number, y: number, z: number, power: number, tint = '#ffffff') => {
    const light = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: DoubleSide }),
    );
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  box(9, 5, -3, 8, 5, 9, '#fff6ea');
  box(2.4, 11, -9, 1, 2.5, 7);
  box(1.3, 12, 8.5, 1, 4, 11, '#eaf2ff');
  box(7, 1.2, 2, -1.5, 9, 1.6);
  box(10, 3, 0, 4, -9, 3);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.025);
  generator.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
  return texture;
}

export const steel = new MeshStandardMaterial({ color: '#d3d6da', metalness: 1, roughness: 0.27 });
export const line = new MeshStandardMaterial({ color: '#d8d3c7', roughness: 0.85 });
const paper = new MeshStandardMaterial({ color: '#f1f0ec', roughness: 0.8 });
export const LINE = 1.7;

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export const tube = (points: Vector3[], radius = LINE, material = line) =>
  shadows(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), Math.max(8, points.length * 8), radius, 8), material));
export const ring = (radius: number, thick: number, material = steel) =>
  shadows(new Mesh(new TorusGeometry(radius, thick, 12, 40), material));

export function knot(y: number, size = 1) {
  const mesh = shadows(new Mesh(new TorusKnotGeometry(LINE * 1.7 * size, LINE * 0.95 * size, 48, 8, 2, 3), line));
  mesh.scale.y = 1.5;
  mesh.position.y = y;
  return mesh;
}

/** Joins the parts of a group that share one of these materials into one mesh each, so there is less to draw. */
export function merge(group: Group, materials: MeshStandardMaterial[]) {
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert();
  for (const material of materials) {
    const parts: Mesh[] = [];
    group.traverse((o) => {
      if (o instanceof Mesh && o.material === material) parts.push(o);
    });
    if (parts.length < 2) continue;
    const joined = mergeGeometries(parts.map((o) => o.geometry.clone().applyMatrix4(back.clone().multiply(o.matrixWorld))));
    for (const o of parts) o.removeFromParent();
    group.add(shadows(new Mesh(joined, material)));
  }
}

/** Scales a model to a height or width and puts its box under the origin. */
export function fit(object: Object3D, size: { width?: number; height?: number }) {
  const holder = new Group();
  holder.add(object);
  const box = new Box3().setFromObject(holder);
  const s = size.width ? size.width / (box.max.x - box.min.x) : size.height! / (box.max.y - box.min.y);
  holder.scale.setScalar(s);
  holder.position.set(-((box.min.x + box.max.x) / 2) * s, -box.max.y * s, -((box.min.z + box.max.z) / 2) * s);
  const item = new Group();
  item.add(holder);
  item.updateMatrixWorld(true);
  return { item, holder };
}

export interface Charm {
  /** Hangs from the bottom of a carabiner at its origin; turns around the y axis. */
  turn: Group;
  /** Sets the free cord above the thing. */
  hang(cord: number): void;
  /** The angle at which it looks its best. */
  yaw: number;
}

/** `attach` is where the straight cord ends, measured upwards from the top of the thing. */
export function charm(item: Group, attach: number, yaw: number): Charm {
  const turn = new Group();
  const cord = shadows(new Mesh(new CylinderGeometry(LINE, LINE, 1, 8).translate(0, -0.5, 0), line));
  const loop = ring(6.2, LINE, line);
  loop.position.y = 3.4;
  loop.rotation.y = 0.5;
  loop.scale.y = 1.35;
  const top = new Group();
  top.add(loop, knot(-9));
  merge(top, [line]);
  merge(item, [line, steel]);
  turn.add(cord, top, item);
  return {
    turn,
    yaw,
    hang(length) {
      cord.scale.y = Math.max(1, length - attach);
      item.position.y = -length;
    },
  };
}

async function laptop() {
  const [body, screen] = await Promise.all([
    model(laptopModel, laptopColor, laptopOrm, laptopNormal),
    picture(laptopScreen),
  ]);
  const tilted = new Group();
  const display = new Mesh(new PlaneGeometry(1.76, 1.14), new MeshBasicMaterial({ map: screen, toneMapped: false }));
  display.position.set(0, 0.06, -0.6926);
  display.rotation.x = -0.3;
  body.add(display);
  tilted.add(body);
  tilted.rotation.x = 0.33;
  const { item, holder } = fit(tilted, { width: things.laptop.width });
  const apex = v(0, 24);
  for (const side of [-1, 1]) {
    const corner = body.localToWorld(v(side * 0.52, 0.63, -0.885));
    const grip = shadows(new Mesh(new BoxGeometry(9, 15, 6), steel));
    grip.position.copy(corner);
    grip.rotation.x = 0.03;
    const eye = ring(4, 1.3);
    eye.position.copy(corner).add(v(0, 10));
    eye.rotation.y = 0.6;
    item.add(grip, eye, tube([apex, corner.clone().add(v(0, 12))]));
  }
  item.add(knot(24, 1.15));
  holder.updateMatrixWorld(true);
  return charm(item, 24, -0.36);
}

async function axe() {
  const body = await model(axeModel, axeColor, axeOrm, axeNormal);
  body.rotation.x = -0.739;
  const { item, holder } = fit(body, { height: things.axe.height });
  // The shaft, not the middle of the box, hangs under the rope.
  const neck = body.localToWorld(v(0, 0.68, 0.5));
  holder.position.x -= neck.x;
  holder.position.z -= neck.z;
  const turned = new Group();
  turned.add(item);
  item.rotation.y = -Math.PI / 2;
  const wrap = ring(8, LINE, line);
  wrap.position.y = neck.y;
  wrap.rotation.x = Math.PI / 2 - 0.35;
  const wrap2 = wrap.clone();
  wrap2.position.y += 3.4;
  turned.add(wrap, wrap2, tube([v(0, 8), v(7, neck.y * 0.45), v(8, neck.y + 3)]), tube([v(0, 8), v(-7, neck.y * 0.45), v(-8, neck.y + 3)]), knot(8));
  return charm(turned, 8, 0.3);
}

async function head() {
  const [front, back] = await Promise.all([picture(headFront), picture(headBack)]);
  const { width, height, tab, points } = outline;
  const s = things.head.height / height;
  const at = ([x, y]: number[]) => new Vector2((x - tab.x) * s, -y * s);
  const face = new Shape(points.map(at));
  const hole = at([tab.x, tab.y]);
  face.holes.push(new Path().absarc(hole.x, hole.y, tab.hole * s, 0, Math.PI * 2, true));
  const DEPTH = 9;
  const slab = new ExtrudeGeometry(face, { depth: DEPTH - 3, bevelSize: 1.4, bevelThickness: 1.5, bevelSegments: 4, curveSegments: 24 });
  slab.translate(0, 0, -(DEPTH - 3) / 2);
  const item = new Group();
  item.add(
    shadows(
      new Mesh(
        slab,
        new MeshPhysicalMaterial({ color: '#f3f2ee', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 }),
      ),
    ),
  );
  for (const [map, side] of [[front, 1], [back, -1]] as const) {
    const flat = new ShapeGeometry(face, 24);
    const position = flat.getAttribute('position');
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      const u = (position.getX(i) / s + tab.x) / width;
      uv[i * 2] = u;
      uv[i * 2 + 1] = 1 + position.getY(i) / s / height;
    }
    flat.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const mesh = new Mesh(
      flat,
      new MeshPhysicalMaterial({
        map,
        color: '#8c8c8c',
        emissive: '#ffffff',
        emissiveMap: map,
        emissiveIntensity: 0.52,
        roughness: 0.4,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        side: side > 0 ? 0 : BackSide,
      }),
    );
    mesh.position.z = side * (DEPTH / 2 + 0.1);
    mesh.receiveShadow = true;
    item.add(mesh);
  }
  const loop = ring(15, 1.9);
  loop.position.set(0, hole.y + 10, 0);
  loop.rotation.y = Math.PI / 2 - 0.35;
  item.add(loop);
  return charm(item, hole.y + 25, -0.2);
}

export async function phone() {
  const [body, picked] = await Promise.all([
    model(phoneModel, phoneColor, phoneOrm, phoneNormal),
    picture(phoneDisplay),
  ]);
  const display = new Mesh(new PlaneGeometry(0.49, 0.421), new MeshBasicMaterial({ map: picked, toneMapped: false }));
  display.position.set(0, 0.178, -0.531);
  display.rotation.x = -Math.PI / 4;
  body.add(display);
  body.rotation.x = 1.309;
  const { item } = fit(body, { height: things.phone.height });
  const tip = body.localToWorld(v(0, 0.5, -0.9));
  item.children[0].position.z -= tip.z;
  const loop = ring(7, 1.4);
  loop.position.set(0, 3, 0);
  loop.rotation.y = 1.1;
  item.add(loop);
  return charm(item, 10, 0.42);
}

async function clipboard() {
  const [body, sheet] = await Promise.all([
    model(clipboardModel, clipboardColor, clipboardOrm, clipboardNormal),
    picture(clipboardSheet),
  ]);
  const page = new Mesh(
    new PlaneGeometry(0.2, 0.283),
    new MeshStandardMaterial({ map: sheet, roughness: 0.8, emissive: '#ffffff', emissiveMap: sheet, emissiveIntensity: 0.25, color: '#d0d0d0' }),
  );
  page.rotation.x = -Math.PI / 2;
  page.position.set(0, 0.0055, 0.0065);
  page.receiveShadow = true;
  body.add(page);
  body.rotation.x = Math.PI / 2;
  const { item } = fit(body, { height: things.clipboard.height });
  return charm(item, -4, -0.3);
}

export async function loadCarabiner() {
  const normalMap = await picture(carabinerNormal, { colour: false, model: true });
  const material = steel.clone();
  material.normalMap = normalMap;
  material.normalScale.set(0.5, 0.5);
  const body = await shape(carabinerModel, material);
  body.scale.setScalar(1 / CARABINER_HEIGHT);
  /** A carabiner one pixel high, seen from its wide side, with its middle at the origin. */
  return () => {
    const holder = new Group();
    const copy = body.clone();
    holder.add(copy);
    return holder;
  };
}

/** Clips a carabiner of a given height over a rope at `on`, with its lower end towards `bottom`. */
export function seat(carabiner: Group, on: Point, bottom: Point, size: number, radius: number, depth = 0) {
  const roll = Math.atan2(bottom.x - on.x, bottom.y - on.y);
  const down = size * (0.5 - BAR) - radius;
  carabiner.position.set(on.x + Math.sin(roll) * down, -(on.y + Math.cos(roll) * down), depth);
  carabiner.rotation.set(0, 0, roll);
}

export async function loadCharms(): Promise<Record<CharmId, Charm>> {
  const all = await Promise.all([laptop(), axe(), head(), phone(), clipboard()]);
  return { laptop: all[0], axe: all[1], head: all[2], phone: all[3], clipboard: all[4] };
}

const blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.colorSpace = SRGBColorSpace;
blank.needsUpdate = true;

/** A thick sheet, `PRINT_WIDTH` wide, with the middle of its two eyelets at the origin. Morph target 0 curls it more. */
export function makePrint() {
  const [w, h] = [PRINT_WIDTH, PRINT_WIDTH * PRINT_RATIO];
  const bent = (bow: number, lift: number) => {
    const sheet: BufferGeometry = new BoxGeometry(w, h, 3.5, 40, 24, 1);
    const p = sheet.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [x, y] = [p.getX(i) / (w / 2), p.getY(i) / (h / 2)];
      const low = (1 - y) / 2;
      p.setZ(i, p.getZ(i) + bow * (x * x - 0.5) + lift * low * low * (0.55 + 0.45 * x));
    }
    sheet.computeVertexNormals();
    return sheet;
  };
  const sheet = bent(26, 34);
  const more = bent(60, 150);
  sheet.morphAttributes.position = [more.getAttribute('position')];
  sheet.morphAttributes.normal = [more.getAttribute('normal')];
  sheet.translate(0, -h / 2 + 10, 0);
  for (const a of sheet.morphAttributes.position) a.applyMatrix4(new Mesh().matrix.makeTranslation(0, -h / 2 + 10, 0));
  const front = new MeshPhysicalMaterial({
    color: '#8f8f8f',
    roughness: 0.55,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    emissive: '#ffffff',
    emissiveIntensity: 0,
    // Stands in until the picture is there: a material that gets its first picture later has to be compiled again.
    map: blank,
    emissiveMap: blank,
  });
  const mesh = shadows(new Mesh(sheet, [paper, paper, paper, paper, front, paper]));
  // The shadow material the other things share would be set up again for every sheet in every frame.
  mesh.customDepthMaterial = new MeshDepthMaterial();
  const turn = new Group();
  turn.add(mesh);
  let wanted = '';
  return {
    turn,
    curl(amount: number) {
      mesh.morphTargetInfluences![0] = amount;
    },
    async show(url: string, upload: (texture: Texture) => void) {
      wanted = url;
      const map = await picture(url);
      if (wanted !== url) return map.dispose();
      upload(map);
      if (front.map !== blank) front.map!.dispose();
      front.map = front.emissiveMap = map;
      front.emissiveIntensity = 0.5;
    },
  };
}
export type Print = ReturnType<typeof makePrint>;
