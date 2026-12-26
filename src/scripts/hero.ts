import { finePointer, reducedMotion } from './env';
import { loop, Spring } from './spring';

const rig = document.querySelector<HTMLElement>('[data-machine]')!;
const face = rig.querySelector<HTMLElement>('.face')!;
const canvas = rig.querySelector('canvas')!;
const perSchool = rig.querySelector<HTMLInputElement>('input[value="per-school"]')!;

const columns = [...rig.querySelectorAll<HTMLElement>('.column')].map((el) => ({
  sinks: Number(el.dataset.sinks),
  spring: new Spring(0, 170, 24),
}));
const look = { x: new Spring(0, 60, 16), y: new Spring(0, 60, 16) };

let machine: Awaited<ReturnType<typeof load>> | undefined;
let live = false; // the canvas is showing and its context is healthy
let visible = true;
let rest = 0; // resting turn of the cabinet in radians, set in CSS

async function load() {
  const { createMachine } = await import('./machine');
  return createMachine(rig, canvas);
}

function draw() {
  if (!machine || !live) return;
  const x = look.y.value * 0.05;
  const y = rest + look.x.value * 0.17;
  face.style.transform = `rotateX(${-x}rad) rotateY(${y}rad)`;
  machine.draw(
    columns.map((c) => c.spring.value),
    { x, y },
  );
}

const wake = loop((dt) => {
  const moving = [...columns.map((c) => c.spring), look.x, look.y].filter((s) => s.step(dt)).length > 0;
  if (visible) draw();
  return moving && visible;
});

function answer(instant = reducedMotion.matches) {
  columns.forEach(({ sinks, spring }, i) => {
    const target = perSchool.checked ? sinks : 0;
    if (instant) spring.jump(target);
    else spring.to(target, i * 0.04);
  });
  wake();
}

rig.addEventListener('change', () => answer());

addEventListener('pointermove', (event) => {
  if (!visible || !finePointer.matches || reducedMotion.matches) return;
  look.x.to((event.clientX / innerWidth) * 2 - 1);
  look.y.to((event.clientY / innerHeight) * 2 - 1);
  wake();
});
document.documentElement.addEventListener('pointerleave', () => {
  look.x.to(0);
  look.y.to(0);
  wake();
});
reducedMotion.addEventListener('change', () => {
  look.x.jump(0);
  look.y.jump(0);
  answer(true);
});

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) wake();
}).observe(rig);

/* The two keys: the cap travels onto its slab and tips toward the pointer. */
for (const key of rig.querySelectorAll<HTMLElement>('.key')) {
  const cap = key.querySelector<HTMLElement>('.cap')!;
  const input = key.querySelector('input')!;
  const travel = new Spring(input.checked ? 1 : 0, 520, 34, 0.45);
  const tiltX = new Spring(0, 520, 34, 0.45);
  const tiltY = new Spring(0, 520, 34, 0.45);
  let held = false;
  const move = loop((dt) => {
    const moving = [travel, tiltX, tiltY].filter((s) => s.step(dt)).length > 0;
    cap.style.transform = `translateY(calc(var(--travel) * ${travel.value})) rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`;
    return moving;
  });
  const update = () => {
    const target = held || input.checked ? 1 : 0;
    if (reducedMotion.matches) travel.jump(target);
    else travel.to(target);
    move();
  };
  const release = () => {
    held = false;
    tiltX.to(0);
    tiltY.to(0);
    update();
  };
  key.addEventListener('pointerdown', () => {
    held = true;
    update();
  });
  key.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reducedMotion.matches) return;
    const box = key.getBoundingClientRect();
    tiltX.to(-((event.clientY - box.top) / box.height - 0.5) * 14);
    tiltY.to(((event.clientX - box.left) / box.width - 0.5) * 14);
    move();
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) key.addEventListener(type, release);
  rig.addEventListener('change', update);
  update();
}

/* Swap the CSS cabinet for the 3D one once its first frame is drawn. Any failure leaves the CSS version in place. */
function show() {
  live = true;
  rest = parseFloat(getComputedStyle(rig).getPropertyValue('--rest'));
  machine!.layout();
  draw();
  rig.classList.add('is-3d');
}
function hide() {
  live = false;
  rig.classList.remove('is-3d');
  face.style.removeProperty('transform');
}

async function start() {
  try {
    await document.fonts.ready;
    machine = await load();
    answer(true);
    show();
  } catch {
    hide();
    return;
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    hide();
  });
  canvas.addEventListener('webglcontextrestored', show);

  let timer = 0;
  let first = true;
  new ResizeObserver(() => {
    if (first) {
      first = false;
      return;
    }
    clearTimeout(timer);
    timer = window.setTimeout(() => live && show(), 100);
  }).observe(rig);
}
start();
