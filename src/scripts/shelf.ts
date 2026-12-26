import { finePointer, reducedMotion } from './env';
import { loop, Spring } from './spring';

const shelf = document.querySelector<HTMLElement>('[data-shelf]')!;
const canvas = shelf.querySelector('canvas')!;
const items = [...shelf.querySelectorAll<HTMLElement>('li')];
const TURN = Math.PI * 2;

async function start() {
  const [can] = await Promise.all([
    import('./can'),
    document.fonts.load('40px "Tilt Warp"'),
  ]);
  const { DirectionalLight, Group, Mesh, MeshStandardMaterial } = can;
  const stage = can.pixelStage(canvas, 5);
  const light = new DirectionalLight('#fff', 2.1);
  stage.scene.add(light, light.target);
  const metal = new MeshStandardMaterial({ color: '#C4CBD6', roughness: 0.35, metalness: 0.4 });

  const turned = -0.42;
  const cans = items.map((item) => {
    const material = can.labelMaterial({
      orange: item.classList.contains('orange'),
      title: item.dataset.title!,
      detail: item.dataset.detail,
      ratio: 3,
    });
    // place: position and yaw. spin: the roll around the can's own axis.
    const place = new Group();
    const spin = new Group();
    const body = new Mesh(can.canGeometry(1, 6, 72), material);
    const tab = new Mesh(can.tabGeometry(1), metal);
    body.rotation.copy(can.LYING);
    tab.rotation.set(0, Math.PI / 2, 0);
    tab.position.x = 2.86;
    spin.add(body, tab);
    place.add(spin);
    stage.scene.add(place);
    return { item, place, spin, facing: 0, roll: new Spring(0, 38, 7.5), yaw: new Spring(0, 90, 9) };
  });

  function layout() {
    const frame = canvas.getBoundingClientRect();
    const distance = stage.resize(canvas.offsetWidth, canvas.offsetHeight);
    for (const can of cans) {
      const { item, place } = can;
      const box = item.getBoundingClientRect();
      const radius = box.height / 2;
      place.position.set(box.left - frame.left + box.width / 2, -(box.top - frame.top + radius), -radius);
      // Cans away from the middle are seen at an angle; turn them so all three show the same side.
      can.facing = turned - Math.atan((place.position.x - canvas.offsetWidth / 2) / distance);
      place.scale.setScalar(radius * 0.985);
    }
    light.target.position.set(canvas.offsetWidth / 2, -canvas.offsetHeight / 2, 0);
    light.position.set(canvas.offsetWidth * 0.2, 500, 900);
  }

  function draw() {
    for (const { place, spin, facing, roll, yaw } of cans) {
      place.rotation.set(0.06, facing + yaw.value, 0);
      spin.rotation.x = roll.value;
    }
    stage.render();
  }
  const wake = loop((dt) => {
    const moving = cans.flatMap((c) => [c.roll, c.yaw]).filter((s) => s.step(dt)).length > 0;
    draw();
    return moving;
  });

  for (const { item, roll, yaw } of cans) {
    // A pointer passing over gives a nudge; a press sends the can round once.
    item.addEventListener('pointerenter', (event) => {
      if (!finePointer.matches || reducedMotion.matches) return;
      const box = item.getBoundingClientRect();
      roll.velocity += event.clientY < box.top + box.height / 2 ? 2.2 : -2.2;
      yaw.velocity += event.clientX < box.left + box.width / 2 ? -1 : 1;
      wake();
    });
    item.addEventListener('pointerdown', (event) => {
      if (reducedMotion.matches || event.button !== 0) return;
      const box = item.getBoundingClientRect();
      roll.to(roll.target + (event.clientY < box.top + box.height / 2 ? -TURN : TURN));
      yaw.velocity += event.clientX < box.left + box.width / 2 ? -1.6 : 1.6;
      wake();
    });
  }

  const show = () => {
    layout();
    draw();
    shelf.classList.add('is-3d');
  };
  show();
  new ResizeObserver(() => shelf.classList.contains('is-3d') && show()).observe(shelf);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    shelf.classList.remove('is-3d');
  });
  canvas.addEventListener('webglcontextrestored', show);
}

// The cans are far down the page, so they are built only when they come close. Any failure keeps the printed ones.
new IntersectionObserver(
  ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    start().catch(() => shelf.classList.remove('is-3d'));
  },
  { rootMargin: '600px' },
).observe(shelf);
