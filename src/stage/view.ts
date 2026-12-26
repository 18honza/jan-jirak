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
  WebGLRenderer,
} from 'three';
import { studio } from './objects';

const FOV = 28;

export function makeView(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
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
  return {
    scene,
    /** Fits the camera to a canvas of this size. */
    size(width: number, height: number) {
      [w, h] = [width, height];
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
    render: () => renderer.render(scene, camera),
    compile: () => renderer.compileAsync(scene, camera),
  };
}
