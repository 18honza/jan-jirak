/* The light, the camera and the ground behind the rope. One unit is one CSS pixel; y grows upwards. */
import {
  AmbientLight,
  DirectionalLight,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Texture,
  WebGLRenderer,
} from 'three';
import { studio } from './objects';

const FOV = 28;
/** Frames longer than this many seconds are slow. After `count` of them in a row the picture is drawn at `ratio`. */
const SLOW = { frame: 0.025, count: 24, ratio: 1.25 };

export function makeView(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // Asking for errors makes the page wait for every shader.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.62;
  scene.add(new AmbientLight('#ffffff', 0.12));
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);
  const key = new DirectionalLight('#fff4e6', 2.5);
  key.castShadow = true;
  key.shadow.radius = 7;
  key.shadow.normalBias = 0.8;
  key.shadow.bias = -0.0008;
  scene.add(key, key.target);

  let distance = 0;
  let [w, h] = [0, 0];
  const sharp = () => Math.min(devicePixelRatio, 2);
  let ratio = Infinity;
  let state: 'watching' | 'trying' | 'settled' = 'watching';
  let [frames, time, slowTime] = [0, 0, 0];

  /**
    Draws fewer pixels where the graphics card cannot keep up. If that does not help, something else holds the page back,
    for example a phone saving its battery, and the picture stays sharp for good.
  */
  function watch(dt: number) {
    if (state === 'settled' || sharp() <= SLOW.ratio) return;
    frames++;
    time += dt;
    if (state === 'watching' && dt < SLOW.frame) frames = time = 0;
    if (frames < SLOW.count) return;
    if (state === 'watching') {
      state = 'trying';
      slowTime = time;
      ratio = SLOW.ratio;
    } else {
      state = 'settled';
      if (time > slowTime * 0.8) ratio = Infinity;
    }
    frames = time = 0;
    renderer.setPixelRatio(Math.min(sharp(), ratio));
  }

  return {
    scene,
    /** Fits the camera to a canvas of this size. */
    size(width: number, height: number) {
      [w, h] = [width, height];
      renderer.setPixelRatio(Math.min(sharp(), ratio));
      renderer.setSize(w, h, false);
      distance = h / 2 / Math.tan((FOV * Math.PI) / 360);
      Object.assign(camera, { aspect: w / h, near: distance - 700, far: distance + 700 });
      camera.updateProjectionMatrix();
      const half = [w / 2 + 420, h / 2 + 360];
      Object.assign(key.shadow.camera, {
        left: -half[0], right: half[0], top: half[1], bottom: -half[1], near: 100, far: 2600,
      });
      key.shadow.camera.updateProjectionMatrix();
      const map = w < 700 ? 1024 : 2048;
      if (key.shadow.mapSize.x !== map) {
        key.shadow.mapSize.set(map, map);
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
    },
    /** Puts the upper edge of the picture this far down the page. */
    look(top: number) {
      camera.position.set(w / 2, -top - h / 2, distance);
      key.target.position.set(w / 2, -top - h / 2, 0);
      key.position.set(w / 2 - 420, -top - h / 2 + 760, 1000);
    },
    /** An invisible ground behind the rope that shows only the shadows on it, fading out over `soft` at both ends. */
    ground() {
      const material = new ShadowMaterial();
      const share = { value: 0 };
      material.onBeforeCompile = (shader) => {
        shader.uniforms.share = share;
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', 'varying float vAlong;\nvoid main() {\nvAlong = uv.y;');
        shader.fragmentShader = shader.fragmentShader
          .replace('void main() {', 'uniform float share;\nvarying float vAlong;\nvoid main() {')
          .replace('getShadowMask() )', 'getShadowMask() ) * smoothstep( 0.0, share, min( vAlong, 1.0 - vAlong ) )');
      };
      const plane = new Mesh(new PlaneGeometry(1, 1), material);
      plane.receiveShadow = true;
      scene.add(plane);
      return (width: number, top: number, height: number, depth: number, soft = 1, dark = 0.5) => {
        material.opacity = dark;
        plane.scale.set(width * 1.6, height, 1);
        plane.position.set(width / 2, -top - height / 2, -depth);
        share.value = soft / height;
      };
    },
    /** `dt` is the time since the last frame in seconds, or 0 for the first one after a rest. */
    render(dt = 0) {
      if (dt) watch(dt);
      renderer.render(scene, camera);
    },
    upload: (texture: Texture) => renderer.initTexture(texture),
    /** Compiles the shaders and sends the pictures to the graphics card, a few milliseconds at a time. */
    async prepare() {
      await renderer.compileAsync(scene, camera);
      const pictures = new Set<Texture>();
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        for (const material of [o.material].flat())
          for (const value of Object.values(material)) if (value instanceof Texture) pictures.add(value);
      });
      let from = performance.now();
      for (const texture of pictures) {
        renderer.initTexture(texture);
        if (performance.now() - from < 8) continue;
        await new Promise((done) => setTimeout(done));
        from = performance.now();
      }
    },
  };
}
