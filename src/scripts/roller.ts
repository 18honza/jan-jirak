import { loop, Spring } from './spring';

const run = document.querySelector<HTMLElement>('[data-run]')!;
const channel = run.querySelector<HTMLElement>('[data-channel]')!;
const tray = run.querySelector<HTMLElement>('[data-tray]')!;
const canvas = run.querySelector<HTMLCanvasElement>('[data-roller]')!;
const wide = matchMedia('(min-width: 1200px) and (prefers-reduced-motion: no-preference)');

const LENGTH = 90;
const RADIUS = 22;
const FLOOR = 28; // height of the tray's lip
const BOX = { w: 120, h: 64 };

async function start() {
  const [can] = await Promise.all([
    import('./can'),
    document.fonts.load('40px "Tilt Warp"'),
  ]);
  const { DirectionalLight, Group, Mesh } = can;
  const stage = can.pixelStage(canvas, 14);
  stage.resize(BOX.w, BOX.h);
  const light = new DirectionalLight('#fff', 2.1);
  light.position.set(-60, 160, 200);
  const roll = new Group();
  const body = new Mesh(
    can.canGeometry(RADIUS, LENGTH, 48),
    can.labelMaterial({ orange: true, title: '1,000 CZK', ratio: LENGTH / 2 / RADIUS, repeat: true }),
  );
  body.rotation.copy(can.LYING);
  roll.add(body);
  roll.position.set(BOX.w / 2, -BOX.h / 2, -RADIUS);
  stage.scene.add(light, roll);

  let from = 0; // top and bottom positions of the can, in px from the top of the run
  let to = 0;
  let begin = 0; // scroll positions at which it starts and has arrived
  let end = 1;
  let placed = false;
  const fall = new Spring(0, 210, 30);

  function draw() {
    canvas.style.transform = `translate(${x}px, ${fall.value - BOX.h / 2}px)`;
    roll.rotation.x = (fall.value - to) / RADIUS; // one turn per circumference, lettering upright at rest
    stage.render();
  }
  let x = 0;
  const wake = loop((dt) => {
    const moving = fall.step(dt);
    draw();
    return moving;
  });
  function follow() {
    const progress = Math.min(1, Math.max(0, (scrollY - begin) / (end - begin)));
    const y = from + (to - from) * progress;
    if (placed) {
      // After a long jump the can continues from just out of sight, so it is never missing from the tray.
      const reach = innerHeight * 0.5;
      fall.value = Math.min(y + reach, Math.max(y - reach, fall.value));
      fall.to(y);
    } else fall.jump(y);
    placed = true;
    wake();
  }
  function layout() {
    if (!wide.matches) return;
    const top = run.getBoundingClientRect().top + scrollY;
    const slot = tray.getBoundingClientRect();
    const slotTop = slot.top + scrollY - top;
    channel.style.height = `${slotTop - channel.offsetTop + 1}px`;
    x = channel.offsetLeft + (channel.offsetWidth - BOX.w) / 2;
    from = channel.offsetTop + RADIUS + 12;
    to = slotTop + slot.height - FLOOR - RADIUS;
    begin = top + from - innerHeight * 0.6;
    end = Math.max(begin + 1, document.documentElement.scrollHeight - innerHeight - 40);
    placed = false;
    follow();
  }

  const toggle = () => {
    document.documentElement.classList.toggle('rolls', wide.matches);
    layout();
  };
  toggle();
  wide.addEventListener('change', toggle);
  new ResizeObserver(layout).observe(run);
  addEventListener('resize', layout);
  addEventListener('scroll', () => wide.matches && follow(), { passive: true });
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('rolls'));
}

// Without the can there is no channel: narrow screens, reduced motion and browsers without WebGL see it resting.
function begin() {
  if (!wide.matches) return;
  wide.removeEventListener('change', begin);
  start().catch(() => document.documentElement.classList.remove('rolls'));
}
wide.addEventListener('change', begin);
begin();
