import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  FloatType,
  type Material,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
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
  // The pattern repeats after `size`, so every height is needed only once.
  const heights = new Float64Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = y * size + x;
      const { height, kind } = sample(x, y);
      heights[at] = height;
      const shade = 0.45 + 0.55 * height;
      for (let c = 0; c < 3; c++) colour.data[at * 4 + c] = sheath[kind][c] * shade;
      colour.data[at * 4 + 3] = 255;
    }
  const last = size - 1;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = y * size + x;
      const row = y * size;
      const dx = (heights[row + ((x + 1) & last)] - heights[row + ((x - 1) & last)]) * 5;
      const dy = (heights[((y + 1) & last) * size + x] - heights[((y - 1) & last) * size + x]) * 5;
      const l = Math.sqrt(dx * dx + dy * dy + 1);
      normal.data[at * 4] = (-dx / l) * 127 + 128;
      normal.data[at * 4 + 1] = (dy / l) * 127 + 128;
      normal.data[at * 4 + 2] = 127 / l + 128;
      normal.data[at * 4 + 3] = 255;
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

/*
  The tube is built on the graphics card: the page sends only the points of the rope, as one row of a texture with x, y
  and depth. `position` holds the number of the ring and of the corner on it.
*/
const TUBE = /* glsl */ `
uniform highp sampler2D points;
uniform float radius;
uniform float link;
uniform float run;
vec3 pointAt( int i ) { return texelFetch( points, ivec2( clamp( i, 0, textureSize( points, 0 ).x - 1 ), 0 ), 0 ).xyz; }
vec3 middleOf( float ring ) {
  int i = min( textureSize( points, 0 ).x - 2, int( ring ) / ${PER_NODE} );
  float t = ring / ${PER_NODE}.0 - float( i );
  vec3 a = pointAt( i - 1 ), b = pointAt( i ), c = pointAt( i + 1 ), d = pointAt( i + 2 );
  return b + 0.5 * t * ( c - a + t * ( 2.0 * a - 5.0 * b + 4.0 * c - d + t * ( 3.0 * ( b - c ) + d - a ) ) );
}
void main() {
  vec3 middle = middleOf( position.x );
  vec3 way = normalize( position.x > 0.0 ? middle - middleOf( position.x - 1.0 ) : pointAt( 1 ) - middle );
  // Side and up are square to the direction of the rope. The y axis turns over: the page grows down, the scene up.
  float flatWay = length( way.xy );
  vec2 up = vec2( -way.y, way.x ) / flatWay;
  float angle = position.y * ${(Math.PI * 2) / AROUND};
  vec3 out3 = vec3( -way.xy * way.z, flatWay ) * cos( angle ) + vec3( up, 0.0 ) * sin( angle );
  vec3 tubeNormal = vec3( out3.x, -out3.y, out3.z );
  vec3 tubePosition = vec3( middle.x, -middle.y, middle.z ) + tubeNormal * radius;
  vec2 tubeUv = vec2( ( position.x / ${PER_NODE}.0 * link + run ) / ( radius * ${Math.PI * 2 * 1.6} ), position.y / ${AROUND}.0 );
`;

/** Lets a material draw the tube instead of the geometry it is given. */
function tubed<T extends Material>(material: T, uniforms: Record<string, { value: unknown }>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', TUBE)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = tubeUv;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv = tubeUv;\n#endif')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tubeNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = tubePosition;');
  };
  material.customProgramCacheKey = () => 'tube';
  return material;
}

export class Rope {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly points: DataTexture;
  private readonly link = { value: 0 };
  private readonly run = { value: 0 };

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
    this.points = new DataTexture(new Float32Array(count * 4), count, 1, RGBAFormat, FloatType);
    const rings = (count - 1) * PER_NODE + 1;
    const corners = new Float32Array(rings * (AROUND + 1) * 3);
    const index: number[] = [];
    for (let r = 0; r < rings; r++)
      for (let a = 0; a <= AROUND; a++) {
        const i = r * (AROUND + 1) + a;
        const j = i + AROUND + 1;
        corners[i * 3] = r;
        corners[i * 3 + 1] = a;
        if (r < rings - 1 && a < AROUND) index.push(i, i + 1, j, j, i + 1, j + 1);
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(corners, 3));
    geometry.setIndex(index);
    const uniforms = { points: { value: this.points }, radius: { value: radius }, link: this.link, run: this.run };
    this.mesh = new Mesh(geometry, tubed((material ?? sheath!).clone(), uniforms));
    this.mesh.customDepthMaterial = tubed(new MeshDepthMaterial(), uniforms);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  /** `run` is how far the rope has been pulled; `depth` tells how far it bends towards the viewer at a distance along it. */
  update(nodes: readonly Point[], link: number, run: number, depth?: (along: number) => number) {
    const data = this.points.image.data as Float32Array;
    for (let i = 0; i < nodes.length; i++) {
      data[i * 4] = nodes[i].x;
      data[i * 4 + 1] = nodes[i].y;
      if (depth) data[i * 4 + 2] = depth(i * link);
    }
    this.points.needsUpdate = true;
    this.link.value = link;
    this.run.value = run;
  }

  dispose() {
    this.points.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.customDepthMaterial!.dispose();
  }
}
