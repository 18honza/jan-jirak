/* `ropes.html?loose` is the picture on the 404 page; `?about-wide` and `?about-phone` lie across "About me". */
import {
  AmbientLight,
  CatmullRomCurve3,
  DirectionalLight,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { tape } from '../src/stage/gear';
import { loadCarabiner, studio } from '../src/stage/objects';
import { Rope } from '../src/stage/rope';

type Spot = [x: number, y: number, z?: number];

interface Picture {
  size: [number, number];
  radius: number;
  /** How far the ground lies behind the rope, and how dark the shadows on it are. */
  ground: number;
  shade: number;
  /** The way of the rope; z lifts one strand over another. */
  way: Spot[];
  loose?: boolean;
}

const pictures: Record<string, Picture> = {
  // The free end of a rope keeps a little of the curl it had in the coil.
  loose: {
    size: [700, 1000],
    radius: 13,
    ground: 110,
    shade: 0.5,
    way: [[322, -420], [330, -160], [334, 60], [322, 230], [306, 350], [318, 452], [362, 512], [414, 500], [430, 450]],
    loose: true,
  },
  'about-wide': {
    size: [400, 2100],
    radius: 8,
    ground: 8,
    shade: 0.42,
    way: [
      [318, -140], [304, 60], [272, 260], [262, 440], [286, 580], [262, 706], [178, 754], [96, 700], [92, 604, 6],
      [168, 552, 14], [262, 584, 20], [330, 690, 10], [346, 830], [312, 990], [280, 1160], [292, 1340], [322, 1500],
      [300, 1660], [318, 1800], [460, 1930],
    ],
  },
  'about-phone': {
    size: [390, 190],
    radius: 6,
    ground: 6,
    shade: 0.42,
    way: [
      [-60, 60], [40, 84], [130, 128], [214, 150], [270, 116, 4], [262, 58, 8], [206, 36, 12], [160, 70, 16],
      [180, 126, 18], [260, 146, 14], [340, 112], [450, 70],
    ],
  },
};

const picture = pictures[location.search.slice(1)];
const [W, H] = picture.size;
const { radius } = picture;
const canvas = document.querySelector('canvas')!;
canvas.style.cssText = `width: ${W}px; height: ${H}px`;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(W, H, false);
renderer.toneMapping = NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
scene.environment = studio(renderer);
scene.environmentIntensity = 0.62;
const distance = H / 2 / Math.tan((14 * Math.PI) / 180);
const camera = new PerspectiveCamera(28, W / H, distance / 4, distance * 2);
camera.position.set(W / 2, -H / 2, distance);
const key = new DirectionalLight('#fff4e6', 2.5);
key.position.set(W / 2 - 420, -H / 2 + 760, 1000);
key.target.position.set(W / 2, -H / 2, 0);
key.castShadow = true;
key.shadow.mapSize.set(8192, 8192);
key.shadow.radius = 9;
key.shadow.normalBias = 0.8;
const half = Math.max(W, H) / 2 + 450;
Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 3200 });
const wall = new Mesh(new PlaneGeometry(W * 2, H * 2), new ShadowMaterial({ opacity: picture.shade }));
wall.position.set(W / 2, -H / 2, -picture.ground);
wall.receiveShadow = true;
scene.add(new AmbientLight('#ffffff', 0.12), key, key.target, wall);

const path = new CatmullRomCurve3(picture.way.map(([x, y, z = 0]) => new Vector3(x, y, z)), false, 'centripetal');
const count = Math.round(path.getLength() / (radius * 0.9));
const nodes = path.getSpacedPoints(count);
const link = path.getLength() / count;
const rope = new Rope(nodes.length, radius);
rope.update(nodes, link, 0, (along) => {
  const s = Math.min(count - 0.001, Math.max(0, along / link));
  return nodes[s | 0].z + (nodes[(s | 0) + 1].z - nodes[s | 0].z) * (s % 1);
});
scene.add(rope.mesh);

if (picture.loose) {
  scene.add(tape(nodes[count - 1], nodes[count], radius));
  const carabiner = (await loadCarabiner())();
  carabiner.scale.setScalar(250);
  carabiner.position.set(470, -690, 30);
  carabiner.rotation.z = -0.62;
  carabiner.children[0].rotation.y = 0.42;
  scene.add(carabiner);
}

renderer.render(scene, camera);
requestAnimationFrame(() => {
  renderer.render(scene, camera);
  document.title = 'ok';
});
