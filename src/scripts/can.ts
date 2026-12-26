import {
  CanvasTexture,
  Euler,
  ExtrudeGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  Path,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  Shape,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Passed on so that lazy scripts import one module, and unused parts of three.js are left out of the build.
export { DirectionalLight, Group, Mesh, MeshStandardMaterial } from 'three';

export const INK = '#1B1F4B';
export const ORANGE = '#FF8A00';

/** Turns a can from its own axis (y) onto its side, lid to the right. */
export const LYING = new Euler(0, 0, -Math.PI / 2);

/** One lathe profile: base, body, neck, rim, recessed lid. The lid is at +y. */
export function canGeometry(radius: number, length: number, segments = 32) {
  const R = radius;
  const L = length;
  const h = L / 2;
  const profile = [
    [0, -h + 0.06 * L],
    [R * 0.62, -h + 0.05 * L],
    [R * 0.76, -h],
    [R * 0.82, -h],
    [R * 0.98, -h + 0.07 * L],
    [R, -h + 0.09 * L],
    [R, h - 0.13 * L],
    [R * 0.985, h - 0.11 * L],
    [R * 0.84, h - 0.045 * L],
    [R * 0.83, h - 0.03 * L],
    [R * 0.89, h - 0.022 * L],
    [R * 0.9, h - 0.006 * L],
    [R * 0.87, h],
    [R * 0.83, h - 0.004 * L],
    [R * 0.79, h - 0.03 * L],
    [0, h - 0.03 * L],
  ];
  const crisp = new Set([3, 8, 12, 14]);
  const points = profile.flatMap(([x, y], i) =>
    crisp.has(i) ? [new Vector2(x, y), new Vector2(x + 1e-4, y + 1e-4)] : [new Vector2(x, y)],
  );
  const geometry = new LatheGeometry(points, segments);
  const { position, uv } = geometry.attributes;
  // Texture height follows real height, so bands land where they are drawn.
  for (let i = 0; i < position.count; i++) uv.setY(i, (position.getY(i) + h) / L);
  return geometry;
}

/** The ring pull, flat, facing +z. */
export function tabGeometry(R: number) {
  const w = R * 0.2;
  const a = R * 0.16;
  const b = -R * 0.56;
  const shape = new Shape();
  shape.moveTo(-w, a);
  shape.quadraticCurveTo(0, a + R * 0.16, w, a);
  shape.lineTo(w * 1.1, b + w);
  shape.quadraticCurveTo(w * 1.1, b, 0, b);
  shape.quadraticCurveTo(-w * 1.1, b, -w * 1.1, b + w);
  shape.closePath();
  const hole = new Path();
  hole.absellipse(0, b + w * 1.15, w * 0.55, w * 0.7, 0, Math.PI * 2);
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, {
    depth: R * 0.08,
    bevelSize: R * 0.025,
    bevelThickness: R * 0.025,
    bevelSegments: 2,
    curveSegments: 10,
  });
}

function texture(canvas: HTMLCanvasElement) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

type Paint = { color: string; full?: boolean };

function paintBands(ctx: CanvasRenderingContext2D, w: number, h: number, { color, full }: Paint) {
  const band = (from: number, to: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, h * (1 - to), w, h * (to - from));
  };
  band(0, 1, full ? '#C9D0DA' : '#BFC7D2');
  band(0, 0.075, '#9AA3B0');
  band(0.9, 1, '#AEB6C2');
  if (full) band(0.075, 0.9, color);
  else band(0.33, 0.63, color);
}

export function canMaterial(paint: Paint) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 512;
  paintBands(canvas.getContext('2d')!, 8, 512, paint);
  return new MeshStandardMaterial({
    map: texture(canvas),
    roughness: 0.35,
    metalness: paint.full ? 0.12 : 0.35,
  });
}

/** A can with lettering that runs along its length. With `repeat` the lettering is printed twice around. */
export function labelMaterial(options: {
  orange: boolean;
  title: string;
  detail?: string;
  ratio: number;
  repeat?: boolean;
}) {
  const { orange, title, detail, ratio, repeat } = options;
  const h = 2048;
  const w = Math.round((h * Math.PI) / ratio); // circumference to length, so letters keep their shape
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  paintBands(ctx, w, h, { color: orange ? ORANGE : '#D5DBE3', full: true });
  if (!orange) {
    ctx.fillStyle = INK;
    for (const y of [0.125, 0.905]) ctx.fillRect(0, h * y, w, h * 0.012);
  }
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const room = h * 0.72;
  let size = repeat ? 420 : 252;
  ctx.font = `${size}px "Tilt Warp"`;
  size = Math.min(size, (size * room) / ctx.measureText(title).width);
  for (const at of repeat ? [0.5, 0] : [0.5]) {
    for (const wrap of at === 0 ? [0, w] : [w * at]) {
      ctx.save();
      ctx.translate(wrap, h * 0.515);
      ctx.rotate(-Math.PI / 2);
      ctx.font = `${size}px "Tilt Warp"`;
      ctx.fillText(title, 0, detail ? size * 0.14 : size * 0.35);
      if (detail) {
        ctx.font = '500 104px "Golos Text Variable"';
        ctx.fillText(detail, 0, size * 0.14 + 150);
      }
      ctx.restore();
    }
  }
  const map = texture(canvas);
  map.wrapS = RepeatWrapping;
  map.offset.x = 0.5; // the lathe seam faces the viewer; move the lettering there instead
  return new MeshStandardMaterial({ map, roughness: 0.38, metalness: orange ? 0.12 : 0.3 });
}

/**
 * A renderer whose world unit is one CSS pixel on the z = 0 plane.
 * The origin is the canvas's top left corner and y grows upwards, so page positions map to (x, -y).
 */
export function pixelStage(canvas: HTMLCanvasElement, fov: number) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new Scene();
  const light = () => {
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
  };
  light();
  scene.environmentIntensity = 0.5;
  // The light map exists only on the GPU, so a restored context needs a new one before the next frame.
  canvas.addEventListener('webglcontextrestored', light);
  const camera = new PerspectiveCamera(fov);

  return {
    renderer,
    scene,
    camera,
    resize(width: number, height: number) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      const distance = height / 2 / Math.tan((fov * Math.PI) / 360);
      camera.aspect = width / height;
      camera.near = distance * 0.4;
      camera.far = distance * 2.2;
      camera.position.set(width / 2, -height / 2, distance);
      camera.updateProjectionMatrix();
      return distance;
    },
    render: () => renderer.render(scene, camera),
  };
}
