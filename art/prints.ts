/*
  `prints.opened.html?build-wide`, `?build-middle` and `?build-phone` are the pictures of the opened rope: seven white strands of
  the core close into the red rope, which runs on over the edge of its section into "About me". art/prints.cjs photographs them.
*/
import {
  AmbientLight,
  CanvasTexture,
  CatmullRomCurve3,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { tape } from '../src/stage/gear';
import { studio } from '../src/stage/objects';
import { Rope } from '../src/stage/rope';

type Spot = [x: number, y: number, z?: number];

interface Picture {
  /** The visible part, and the spare on both sides of it that the scroll movement uses. */
  size: [number, number];
  spare: number;
  radius: number;
  strand: number;
  ground: number;
  shade: number;
  /** Where the sheath begins, and its way out of the picture. */
  rope: Spot[];
  /** Way of each strand up to the sheath; there they pack one in the middle and six around it. */
  strands: Spot[][];
  /** Length of the tape over the join. */
  band: number;
}

/** From 700px up the pictures differ only below the words. */
const large: Omit<Picture, 'size'> = {
  spare: 100,
  radius: 38,
  strand: 15.5,
  ground: 60,
  shade: 0.42,
  rope: [[700, 190], [860, 215], [960, 330], [960, 500], [1000, 660], [1120, 790], [1240, 905]],
  strands: [
    [[-260, 60], [-100, 34], [90, 76, 34], [310, 74, 40], [520, 150, 26]],
    [[-260, 60], [-100, 98], [110, 34, 0], [330, 32, 4], [540, 122, 6]],
    [[-260, 200], [-100, 160], [80, 212, 34], [300, 196, 44], [510, 200, 30]],
    [[-260, 170], [-100, 212], [120, 142, -4], [340, 128, 0], [540, 172, -4]],
    [[-260, 330], [-100, 274], [90, 336, 30], [320, 318, 32], [530, 240, 16]],
    [[-260, 270], [-100, 326], [110, 268, -6], [320, 246, -4], [530, 216, -16]],
    [[-260, 420], [-100, 384], [120, 398, 2], [350, 372, 8], [545, 268, 0]],
  ],
  band: 60,
};

const pictures: Record<string, Picture> = {
  // The edge of the section lies at 1060. Down the right margin with one loop, then out to the right.
  'build-wide': {
    ...large,
    size: [1440, 2560],
    rope: [
      ...large.rope, [1318, 1050], [1366, 1210], [1400, 1350], [1366, 1494, 4], [1278, 1580, 14], [1182, 1484, 44], [1270, 1382, 76],
      [1356, 1452, 84], [1402, 1590, 50], [1378, 1750], [1300, 1900], [1268, 2060], [1312, 2220], [1420, 2370], [1590, 2470],
    ],
  },
  // Across the page with one loop, between the edge of the section and the words of "About me".
  'build-middle': {
    ...large,
    size: [1440, 1560],
    rope: [
      ...large.rope, [1282, 1040], [1232, 1200], [1100, 1335], [930, 1412], [780, 1404, 4], [653, 1290, 34], [760, 1183, 66],
      [867, 1290, 84], [770, 1412, 84], [610, 1462, 50], [380, 1440], [120, 1385], [-160, 1370],
    ],
  },
  'build-phone': {
    size: [390, 930],
    spare: 30,
    radius: 17,
    strand: 7,
    ground: 26,
    shade: 0.42,
    // Past the words on their right, over the edge of the section at about 705, then across the page like the middle one.
    rope: [
      [215, 110], [270, 118], [305, 170], [332, 236], [350, 330], [345, 440], [350, 550], [348, 660], [338, 740], [300, 808],
      [240, 842], [186, 838, 2], [142, 788, 15], [190, 740, 29], [238, 788, 37], [194, 842, 37], [120, 868, 22], [40, 856], [-70, 836],
    ],
    strands: [
      [[-90, 30], [-30, 14], [30, 46, 14], [98, 46, 17], [160, 90, 11]],
      [[-90, 22], [-30, 48], [36, 18, 0], [104, 24, 2], [164, 78, 3]],
      [[-90, 96], [-30, 78], [28, 112, 14], [94, 102, 19], [156, 112, 13]],
      [[-90, 90], [-30, 110], [40, 78, -2], [106, 74, 0], [162, 102, -2]],
      [[-90, 170], [-30, 146], [32, 178, 12], [100, 166, 14], [160, 132, 7]],
      [[-90, 140], [-30, 172], [36, 142, -3], [100, 132, -2], [160, 120, -7]],
      [[-90, 226], [-30, 206], [40, 212, 1], [110, 192, 4], [166, 142, 0]],
    ],
    band: 27,
  },
};

/** A two-ply cord: diagonal plies of fine white fibres with deep grooves between them. */
function cord() {
  const size = 512;
  const plies = 2;
  const colour = new ImageData(size, size);
  const normal = new ImageData(size, size);
  const fract = (n: number) => n - Math.floor(n);
  const height = (x: number, y: number) => {
    const across = fract(((x + y) / size) * plies);
    const fibre = Math.sin(((x - y) / size) * Math.PI * 2 * 22) * 0.5 + 0.5;
    return Math.sin(Math.PI * across) ** 0.55 * (0.965 + 0.035 * fibre);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const shade = 0.3 + 0.7 * Math.min(1, height(x, y)) ** 1.2;
      // #f1efe9; the grooves are a little warmer than the plies.
      colour.data.set([241 * shade, 239 * shade ** 1.03, 233 * shade ** 1.1, 255], i);
      const dx = (height(x + 1, y) - height(x - 1, y)) * 26;
      const dy = (height(x, y + 1) - height(x, y - 1)) * 26;
      const l = Math.hypot(dx, dy, 1);
      normal.data.set([(-dx / l) * 127 + 128, (dy / l) * 127 + 128, (1 / l) * 127 + 128, 255], i);
    }
  const [map, normalMap] = [colour, normal].map((data) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d')!.putImageData(data, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 16;
    return texture;
  });
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, normalMap, roughness: 0.55, envMapIntensity: 0.8 });
}

const picture = pictures[location.search.slice(1)];
const { radius, strand, spare, band } = picture;
const W = picture.size[0] + spare * 2;
const H = picture.size[1];
const canvas = document.querySelector('canvas')!;
canvas.style.cssText = `width: ${W}px; height: ${H}px`;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(W, H, false);
if (renderer.getContext().drawingBufferWidth < canvas.width) throw new Error('Too many pixels: the picture would be cropped');
renderer.toneMapping = NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const [middleX, middleY] = [picture.size[0] / 2, H / 2];
const scene = new Scene();
scene.environment = studio(renderer);
scene.environmentIntensity = 0.62;
const distance = H / 2 / Math.tan((14 * Math.PI) / 180);
const camera = new PerspectiveCamera(28, W / H, distance / 4, distance * 2);
camera.position.set(middleX, -middleY, distance);
const half = Math.max(W, H) / 2 + 60;
const key = new DirectionalLight('#fff4e6', 2.5);
key.position.set(middleX - 420, -middleY + 760, 1000);
key.target.position.set(middleX, -middleY, 0);
key.castShadow = true;
key.shadow.mapSize.set(8192, 8192);
key.shadow.radius = (7 * 880) / half;
key.shadow.normalBias = 0.5;
Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 3200 });
const wall = new Mesh(new PlaneGeometry(W * 2, H * 3), new ShadowMaterial({ opacity: picture.shade }));
wall.position.set(middleX, -middleY, -picture.ground);
wall.receiveShadow = true;
scene.add(new AmbientLight('#ffffff', 0.12), key, key.target, wall);

/** Lays a rope of the given radius along the way. */
function lay(way: Vector3[], thick: number, material?: MeshStandardMaterial) {
  const path = new CatmullRomCurve3(way, false, 'centripetal');
  const count = Math.round(path.getLength() / (thick * 0.9));
  const nodes = path.getSpacedPoints(count);
  const link = path.getLength() / count;
  const rope = new Rope(nodes.length, thick, material);
  rope.update(nodes, link, 0, (along) => {
    const s = Math.min(count - 0.001, Math.max(0, along / link));
    return nodes[s | 0].z + (nodes[(s | 0) + 1].z - nodes[s | 0].z) * (s % 1);
  });
  scene.add(rope.mesh);
  return nodes;
}
const spot = ([x, y, z = 0]: Spot) => new Vector3(x, y, z);

const sheath = lay(picture.rope.map(spot), radius);
const forward = sheath[1].clone().sub(sheath[0]).normalize();
const sideways = new Vector3(-forward.y, forward.x, 0);
const white = cord();
/* Seats in the sheath as [across, towards the viewer], in the order of `strands`, from the top of the picture down. */
const seats = [[-0.5, 0.87], [-1, 0], [0.5, 0.87], [0, 0], [1, 0], [-0.5, -0.87], [0.5, -0.87]];
picture.strands.forEach((way, i) => {
  const [across, up] = seats[i];
  // The strands swell where they are free, so in the sheath they press into each other a little.
  const seat = (along: number, spread: number) =>
    sheath[0]
      .clone()
      .addScaledVector(forward, along)
      .addScaledVector(sideways, across * radius * 0.64 * spread)
      .add(new Vector3(0, 0, up * radius * 0.64 * spread));
  lay([...way.map(spot), seat(-radius * 1.9, 1.16), seat(-radius * 0.6, 0.98), seat(radius * 0.1, 0.98)], strand, white);
});

const cover = tape(sheath[0].clone().addScaledVector(forward, -band / 6), sheath[0], radius);
cover.scale.set(1.02, band / (radius * 3.4), 1.02);
scene.add(cover);

renderer.render(scene, camera);
requestAnimationFrame(() => {
  renderer.render(scene, camera);
  document.title = 'ok';
});
