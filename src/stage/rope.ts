import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import type { Point } from './chain';

const AROUND = 12;
const PER_NODE = 5;

/** The woven sheath of a climbing rope: red strands crossing both ways, with single black and white ones. */
function weave() {
  const size = 256;
  const strands = 8;
  const colour = new ImageData(size, size);
  const normal = new ImageData(size, size);
  const fract = (n: number) => n - Math.floor(n);
  const sheath = [new Color('#e5371f'), new Color('#d42c17'), new Color('#19191a'), new Color('#f1efe9')].map((c) =>
    c.convertLinearToSRGB().toArray().map((n) => n * 255),
  );
  const sample = (x: number, y: number) => {
    const p = ((x + y) / size) * strands;
    const q = ((x - y) / size) * strands;
    // Every strand passes over two others, then under two.
    const over = (((Math.floor(p) + Math.floor(q)) % 4) + 4) % 4 < 2;
    const across = fract(over ? p : q);
    const along = fract((over ? q : p) / 2);
    const height = Math.sin(Math.PI * across) ** 0.7 * (0.65 + 0.35 * Math.sin(Math.PI * along));
    const id = ((Math.floor(over ? p : q) % strands) + strands) % strands;
    const kind = over && id === 0 ? 2 : !over && id === 3 ? 3 : id % 2;
    return { height, kind };
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const { height, kind } = sample(x, y);
      const shade = 0.45 + 0.55 * height;
      const [r, g, b] = sheath[kind];
      colour.data.set([r * shade, g * shade, b * shade, 255], i);
      const dx = (sample(x + 1, y).height - sample(x - 1, y).height) * 5;
      const dy = (sample(x, y + 1).height - sample(x, y - 1).height) * 5;
      const l = Math.hypot(dx, dy, 1);
      normal.data.set([(-dx / l) * 127 + 128, (dy / l) * 127 + 128, (1 / l) * 127 + 128, 255], i);
    }
  return [colour, normal].map((data) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d')!.putImageData(data, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });
}

let sheath: MeshStandardMaterial | undefined;

export class Rope {
  readonly mesh: Mesh;
  private readonly rings: number;
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly uv: BufferAttribute;

  constructor(
    count: number,
    readonly radius: number,
    material?: MeshStandardMaterial,
  ) {
    if (!material && !sheath) {
      const [map, normalMap] = weave();
      map.colorSpace = SRGBColorSpace;
      sheath = new MeshStandardMaterial({ map, normalMap, roughness: 0.72, envMapIntensity: 0.75 });
    }
    this.rings = (count - 1) * PER_NODE + 1;
    const geometry = new BufferGeometry();
    const vertices = this.rings * (AROUND + 1);
    const attribute = (size: number) => new BufferAttribute(new Float32Array(vertices * size), size).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', (this.position = attribute(3)));
    geometry.setAttribute('normal', (this.normal = attribute(3)));
    geometry.setAttribute('uv', (this.uv = attribute(2)));
    const index: number[] = [];
    for (let r = 0; r < this.rings - 1; r++)
      for (let a = 0; a < AROUND; a++) {
        const i = r * (AROUND + 1) + a;
        const j = i + AROUND + 1;
        index.push(i, i + 1, j, j, i + 1, j + 1);
      }
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, material ?? sheath);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  /** `run` is how far the rope has been pulled; `depth` tells how far it bends towards the viewer at a distance along it. */
  update(nodes: Point[], link: number, run: number, depth: (along: number) => number) {
    const { rings, radius, position, normal, uv } = this;
    const turn = Math.PI * 2 * radius;
    const at = (i: number) => nodes[Math.min(nodes.length - 1, Math.max(0, i))];
    let [lastX, lastY, lastZ] = [nodes[0].x, nodes[0].y, 0];
    for (let r = 0; r < rings; r++) {
      const i = Math.min(nodes.length - 2, (r / PER_NODE) | 0);
      const t = r / PER_NODE - i;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const curve = (p0: number, p1: number, p2: number, p3: number) =>
        p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
      const along = (r / PER_NODE) * link;
      const x = curve(a.x, b.x, c.x, d.x);
      const y = curve(a.y, b.y, c.y, d.y);
      const z = depth(along);
      let [dx, dy, dz] = [x - lastX, y - lastY, z - lastZ];
      if (!r) [dx, dy, dz] = [nodes[1].x - x, nodes[1].y - y, depth(link) - z];
      const l = Math.hypot(dx, dy, dz) || 1;
      [dx, dy, dz] = [dx / l, dy / l, dz / l];
      // Side and up are square to the direction of the rope. The y axis turns over: the page grows down, the scene up.
      const flat = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [-dy / flat, dx / flat];
      const [sx, sy, sz] = [-dx * dz, -dy * dz, flat];
      for (let k = 0; k <= AROUND; k++) {
        const v = r * (AROUND + 1) + k;
        const angle = (k / AROUND) * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const nx = sx * cos + ux * sin;
        const ny = sy * cos + uy * sin;
        const nz = sz * cos;
        position.setXYZ(v, x + nx * radius, -(y + ny * radius), z + nz * radius);
        normal.setXYZ(v, nx, -ny, nz);
        uv.setXY(v, (along + run) / turn / 1.6, k / AROUND);
      }
      [lastX, lastY, lastZ] = [x, y, z];
    }
    position.needsUpdate = normal.needsUpdate = uv.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
  }
}
