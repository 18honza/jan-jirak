import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Path,
  PCFShadowMap,
  Quaternion,
  Shape,
} from 'three';
import { drinks } from '../data/drinks';
import { canGeometry, canMaterial, LYING, pixelStage } from './can';

type Rect = { x: number; y: number; w: number; h: number };

const rect = (el: HTMLElement): Rect => ({
  x: el.offsetLeft,
  y: el.offsetTop,
  w: el.offsetWidth,
  h: el.offsetHeight,
});

function rounded<T extends Path>(path: T, { x, y, w, h }: Rect, r: number) {
  path.moveTo(x + r, -y);
  path.lineTo(x + w - r, -y);
  path.quadraticCurveTo(x + w, -y, x + w, -y - r);
  path.lineTo(x + w, -y - h + r);
  path.quadraticCurveTo(x + w, -y - h, x + w - r, -y - h);
  path.lineTo(x + r, -y - h);
  path.quadraticCurveTo(x, -y - h, x, -y - h + r);
  path.lineTo(x, -y - r);
  path.quadraticCurveTo(x, -y, x + r, -y);
  return path;
}

/**
 * Draws the cabinet and its cans at the exact position of the CSS version in `rig`.
 * Every size is read from the page, so CSS stays the only place where the layout is defined.
 */
export function createMachine(rig: HTMLElement, canvas: HTMLCanvasElement) {
  const find = (selector: string) => rig.querySelector<HTMLElement>(selector)!;
  const face = find('.face');
  const pane = find('.pane');
  const tray = find('.vend');
  const slots = [...rig.querySelectorAll<HTMLElement>('.slot')];

  const stage = pixelStage(canvas, 20);
  const { renderer, scene } = stage;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const light = new DirectionalLight('#fff', 2.1);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 4;
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.6;
  scene.add(light, light.target);

  const canMaterials = drinks.map((d, i) => canMaterial({ color: d.color, full: i === 0 }));
  const enamel = new MeshStandardMaterial({ color: '#14173D', roughness: 0.72, envMapIntensity: 0.3 });
  const interior = (color: string, glow: number) =>
    new MeshStandardMaterial({ color, side: BackSide, roughness: 0.9, emissive: color, emissiveIntensity: glow });
  const paneMaterial = interior('#EAF1FD', 0.2);
  const trayMaterial = interior('#4A4F7D', 0);

  const pivot = new Group();
  scene.add(pivot);
  let geometries: BufferGeometry[] = [];
  let columns: InstancedMesh[] = [];
  let place = (_column: number, _can: number, _sunk: number, _object: Object3D) => {};

  function layout() {
    const style = getComputedStyle(rig);
    const compact = style.getPropertyValue('--compact').trim() === '1';
    const F = rect(face);
    const P = rect(pane);
    const T = rect(tray);
    const u = F.w / (compact ? 350 : 640);
    const depth = (compact ? 150 : 300) * u;
    stage.resize(rig.offsetWidth, rig.offsetHeight);

    pivot.clear();
    geometries.forEach((g) => g.dispose());
    columns.forEach((c) => c.dispose());
    geometries = [];
    const own = <T extends BufferGeometry>(geometry: T) => (geometries.push(geometry), geometry);
    const body = new Group();
    pivot.position.set(F.x + F.w / 2, -(F.y + F.h / 2), -depth / 2);
    body.position.set(-F.w / 2, F.h / 2, depth / 2);
    pivot.add(body);
    const add = (geometry: BufferGeometry, material: Material) => {
      const mesh = new Mesh(own(geometry), material);
      mesh.castShadow = mesh.receiveShadow = true;
      body.add(mesh);
      return mesh;
    };

    // The cabinet: one extruded front with a hole for the window and one for the tray.
    const bevel = (compact ? 3 : 5) * u;
    const shell = rounded(
      new Shape(),
      { x: bevel, y: bevel, w: F.w - 2 * bevel, h: F.h - 2 * bevel },
      (compact ? 16 : 26) * u,
    );
    const hole = (compact ? 8 : 12) * u;
    shell.holes.push(rounded(new Path(), P, hole), rounded(new Path(), T, hole));
    add(
      new ExtrudeGeometry(shell, {
        depth: depth - 2 * bevel,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 5,
        curveSegments: 14,
      }),
      enamel,
    ).position.z = -depth + bevel;

    const recess = (r: Rect, z: number, material: Material) => {
      const box = add(new BoxGeometry(r.w - 1, r.h - 1, z), material);
      box.castShadow = false;
      box.position.set(r.x + r.w / 2, -(r.y + r.h / 2), -z / 2 - bevel);
    };
    recess(P, (compact ? 34 : 64) * u, paneMaterial);
    recess(T, depth * 0.4, trayMaterial);

    // The cans.
    const pitch = (P.h - (compact ? 8 : 14) * u) / 19;
    const radius = (pitch / 2) * 0.985;
    const can = own(canGeometry(radius, (compact ? 44 : 78) * u));
    columns = drinks.map((d, k) => {
      const mesh = new InstancedMesh(can, canMaterials[k], d.cans);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      body.add(mesh);
      return mesh;
    });
    const centres = slots.map((s) => P.x + s.offsetLeft + s.offsetWidth / 2);
    const z = -bevel * 2 - radius - (compact ? 2 : 6) * u;
    place = (column, i, sunk, object) => {
      const level = i - sunk;
      object.position.set(centres[column], -(P.y + P.h) + radius + level * pitch, z);
      object.scale.setScalar(level <= -1 ? 0 : 1); // fully below the window: gone
    };

    // One can is already in the tray.
    const r = T.h * 0.34;
    const vended = add(canGeometry(r, Math.min(r * 5, T.w * 0.78)), canMaterials[0]);
    vended.rotation.set(0, 0.12, -Math.PI / 2);
    vended.position.set(T.x + T.w / 2, -(T.y + T.h - r - 1), -r - bevel * 2 - 4 * u);

    const span = Math.max(F.w, F.h) * 0.75;
    const cx = F.x + F.w / 2;
    const cy = -(F.y + F.h / 2);
    light.target.position.set(cx, cy, 0);
    light.position.set(cx - span * 0.55, cy + span * 0.75, span * 1.6);
    Object.assign(light.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: span * 5,
    });
    light.shadow.camera.updateProjectionMatrix();
  }

  const object = new Object3D();
  const lying = new Quaternion().setFromEuler(LYING);

  return {
    layout,
    /** @param sunk cans hidden below the window, per column  @param turn cabinet rotation in radians */
    draw(sunk: number[], turn: { x: number; y: number }) {
      pivot.rotation.set(turn.x, turn.y, 0);
      columns.forEach((mesh, k) => {
        for (let i = 0; i < mesh.count; i++) {
          place(k, i, sunk[k], object);
          object.quaternion.copy(lying);
          object.updateMatrix();
          mesh.setMatrixAt(i, object.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
      stage.render();
    },
  };
}
