/*
  Draws the rope through "Outside work" and "Contact". The canvas is a little higher than the window and lies on the page
  above the text, so everything scrolls with the text; only what moves is drawn again. Loaded by start.ts.
*/
import { Group } from 'three';
import { Chain, type Hanging, type Point } from './chain.ts';
import { draggable } from './drag';
import { bolt, boot, figureEight, GEAR_HEIGHT, helmet } from './gear';
import { things } from './layout.ts';
import { clamp, Press, Turn } from './motion.ts';
import { type Charm, loadCarabiner, phone, seat } from './objects';
import { Rope } from './rope';
import { type Line, route, type ThingId, thingIds } from './route-plan.ts';
import { makeView } from './view';

/** Height of the canvas in windows, and the part of it above the window. */
const TALL = 1.4;
const ABOVE = 0.2;
/** How far the boot and the bolts stand off the ground, in hundredths of the window's width. */
const DEEP = { wide: 17, phone: 20 };
const SHALLOW = 3.6;
const SOFT = 16;
/** Share of the swing the phone keeps on a small screen, where the phone number stands right beside it. */
const CALM = 0.15;

interface Piece {
  id: ThingId;
  line: Line;
  model: Charm;
  chain: Chain;
  thing: Hanging;
  /** The hanging line itself; the phone's is part of the long rope. */
  rope?: Rope;
  body: Group;
  carabiner: Group;
  turn: Turn;
  press: Press;
  handle: HTMLElement;
}

export async function start(box: HTMLElement, onLost: () => void) {
  const canvas = box.querySelector('canvas')!;
  const rows = [...box.querySelectorAll<HTMLElement>('[data-row]')];
  const words = [...box.querySelectorAll<HTMLElement>('[data-word]')];
  const handles = Object.fromEntries(
    [...box.querySelectorAll<HTMLElement>('[data-thing]')].map((o) => [o.dataset.thing, o]),
  ) as Record<ThingId, HTMLElement>;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const view = makeView(canvas);
  const { scene } = view;
  const deep = view.ground();
  const shallow = view.ground();
  const [clip, ...charms] = await Promise.all([loadCarabiner(), boot(), helmet(), phone()]);
  const models = { boot: charms[0], helmet: charms[1], phone: charms[2] };
  const heights = { boot: GEAR_HEIGHT, helmet: GEAR_HEIGHT, phone: things.phone.height };

  let [w, h, tall, high] = [0, 0, 0, 0];
  let pieces: Piece[] = [];
  let spans: Chain[] = [];
  let long: Rope;
  let knot: ReturnType<typeof figureEight>;
  let radius = 0;
  let knotLength = 0;
  /** The middle of every row. */
  let middles: number[] = [];
  let clearAll = () => {};

  function build() {
    clearAll();
    w = box.clientWidth;
    h = document.documentElement.clientHeight;
    tall = box.offsetHeight;
    high = Math.min(tall, Math.round(h * TALL));
    canvas.style.height = `${high}px`;
    view.size(w, high);

    const top = box.getBoundingClientRect().top;
    const tops = rows.map((row) => Math.round(row.getBoundingClientRect().top - top)) as [number, number, number];
    middles = rows.map((row) => row.offsetTop + row.offsetHeight / 2);
    const plan = route(w, tops);
    ({ radius } = plan);
    const unit = w / 100;
    const split = tops[2] - 6 * unit;
    // Where the grounds meet, the shadows on one fade into those on the other.
    const soft = SOFT * unit;
    deep(w, -h, split + soft / 2 + h, (w < 700 ? DEEP.phone : DEEP.wide) * unit, soft, 0.28);
    shallow(w, split - soft / 2, tall + h - split + soft / 2, SHALLOW * unit, soft);

    const all = new Group();
    scene.add(all);
    spans = plan.spans.map((s) => new Chain(s.ends, s.length, [], { count: nodesOf(s.length, unit) }));
    pieces = thingIds.map((id): Piece => {
      const line = id === 'phone' ? plan.end : plan[id];
      const loose = id === 'phone';
      const chain = new Chain(line.ends, line.length, [line.load], loose ? { count: nodesOf(line.length, unit), loose } : {});
      const model = models[id];
      const s = line.height / heights[id];
      model.hang(line.cord / s);
      const body = new Group();
      body.add(model.turn);
      const carabiner = clip();
      carabiner.scale.setScalar(line.carabiner);
      const turn = new Turn();
      turn.angle = model.yaw;
      const rope = loose ? undefined : new Rope(chain.nodes.length, radius);
      all.add(body, carabiner);
      if (rope) all.add(rope.mesh);
      return { id, line, model, chain, thing: chain.things[0], rope, body, carabiner, turn, press: new Press(), handle: handles[id] };
    });
    for (const chain of [...spans, ...pieces.map((piece) => piece.chain)]) chain.settle(2.5);

    long = new Rope(joined().length, radius);
    knotLength = plan.end.knot;
    knot = figureEight(knotLength, radius);
    all.add(long.mesh, knot.group);
    const size = plan.end.carabiner;
    for (const { x, y, pull } of plan.bolts) {
      const c = clip();
      c.scale.setScalar(size);
      // The rope lies in the carabiner's lower end; the bolt holds its upper one.
      const up = { x: x - Math.sin(pull), y: y - Math.cos(pull) };
      seat(c, { x, y }, up, size, radius);
      c.children[0].rotation.y = 0.9;
      const b = bolt((SHALLOW * unit) / size);
      b.scale.setScalar(size);
      const away = size * 0.8 + size * 0.33;
      b.position.set(x - Math.sin(pull) * away, -(y - Math.cos(pull) * away), 0);
      b.children[0].rotation.z = pull;
      all.add(c, b);
    }

    clearAll = () => {
      scene.remove(all);
      long.dispose();
      knot.dispose();
      for (const { rope } of pieces) rope?.dispose();
    };
  }

  /** The points of the long rope, over all bolts and down to the knot. */
  const joined = () => [...spans, pieces[2].chain].flatMap((chain, i) => (i ? chain.nodes.slice(1) : chain.nodes));

  let top = 0;
  let speed = 0;
  let lastScroll = scrollY;
  let pointer: (Point & { t: number }) | null = null;
  let grabbed: Piece | null = null;
  let hot: ThingId | null = null;

  /** Middle of the window on this part of the page. It is read once a frame, before anything on the page changes. */
  let middle = 0;
  const place = () => {
    const above = scrollY - box.offsetTop;
    middle = above + h / 2;
    top = Math.round(clamp(above - h * ABOVE, 0, tall - high));
    canvas.style.transform = `translateY(${top}px)`;
    view.look(top);
  };
  const inside = (y: number, more: number) => y > top - more && y < top + high + more;

  function turnPieces(dt: number) {
    let busy = 0;
    for (const { id, model, thing, turn } of pieces) {
      const away = clamp((thing.centre.y - middle) / h, -1, 1);
      let target = model.yaw + away * 0.75 + clamp(speed * 0.00022, -0.5, 0.5);
      if (pointer) target += clamp((pointer.x - thing.centre.x) / w, -0.6, 0.6) * (hot === id ? 0.9 : 0.5);
      busy = Math.max(busy, turn.step(target, dt, 60, 9));
      model.turn.rotation.y = turn.angle;
    }
    return busy;
  }

  function pose() {
    for (const { id, line, chain, thing, rope, body, carabiner, turn, press, model, handle } of pieces) {
      const { clips, centre } = thing;
      const link = chain.length / (chain.nodes.length - 1);
      rope?.update(chain.nodes, link, 0);
      let on = chain.on(line.load.at);
      if (id === 'phone') {
        // Knot and carabiner are stiff, so they point the same way.
        const roll = Math.atan2(clips[0].x - on.x, clips[0].y - on.y);
        knot.group.position.set(on.x, -on.y, 0);
        knot.group.rotation.z = roll;
        const down = knotLength - radius;
        on = { x: on.x + Math.sin(roll) * down, y: on.y + Math.cos(roll) * down };
      }
      seat(carabiner, on, clips[0], line.carabiner, radius);
      carabiner.children[0].rotation.y = 0.8 + (turn.angle - model.yaw) * 0.12;
      body.position.set(clips[0].x, -clips[0].y, 0);
      body.scale.setScalar((line.height / heights[id]) * press.scale);
      body.rotation.z = Math.atan2(centre.x - clips[0].x, centre.y - clips[0].y);
      handle.style.transform = `translate(${centre.x.toFixed(1)}px, ${centre.y.toFixed(1)}px) translate(-50%, -50%) rotate(${(-body.rotation.z).toFixed(3)}rad)`;
    }
    const nodes = joined();
    const length = spans.reduce((sum, chain) => sum + chain.length, pieces[2].chain.length);
    long.update(nodes, length / (nodes.length - 1), 0);
  }

  /** The giant words drift a little against the page and rest where the still page has them. */
  function drift() {
    words.forEach((word, i) => {
      const away = clamp((middles[i] - middle) / h, -1, 1);
      word.style.transform = `translateX(${(away * (i % 2 ? 6 : -6)).toFixed(2)}vw)`;
    });
  }

  let request = 0;
  let last = 0;
  let near = true;
  function tick(now: number) {
    request = 0;
    const real = last ? (now - last) / 1000 : 0;
    const dt = Math.min(real || 1 / 60, 1 / 24);
    last = now;
    speed += ((scrollY - lastScroll) / dt - speed) * (1 - Math.exp(-dt * 9));
    lastScroll = scrollY;
    place();
    let moving = 0;
    let pressing = false;
    for (const { id, chain, thing, press } of pieces) {
      if (press.step(dt)) pressing = true;
      if (!inside(thing.centre.y, h)) continue;
      // A fast scroll sets things swinging a little.
      const sway = id === 'phone' && w < 700 ? CALM : 1;
      if (Math.abs(speed) > 40) chain.push(thing, clamp(speed, -4000, 4000) * 0.0035 * sway, 0);
      moving = Math.max(moving, chain.step(dt));
    }
    for (const chain of spans) moving = Math.max(moving, chain.step(dt));
    const turning = turnPieces(dt);
    pose();
    drift();
    view.render(real);
    if (grabbed || pressing || moving > 5 || turning > 0.004 || Math.abs(speed) > 2) wake();
    else last = 0;
  }
  function wake() {
    if (!request && near && !document.hidden) request = requestAnimationFrame(tick);
  }

  build();
  place();
  turnPieces(0);
  pose();
  drift();
  await view.prepare();
  view.render();
  box.dataset.ready = '';
  wake();

  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    wake();
  });
  new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      last = 0;
      lastScroll = scrollY;
      wake();
    },
    { rootMargin: '30%' },
  ).observe(box);
  new ResizeObserver(() => {
    if (box.clientWidth === w && box.offsetHeight === tall && document.documentElement.clientHeight === h) return;
    grabbed = null;
    build();
    last = 0;
    wake();
  }).observe(box);
  canvas.addEventListener('webglcontextlost', () => {
    near = false;
    onLost();
  });

  // --- pointer -------------------------------------------------------------------------------------------------

  const pointOf = (e: PointerEvent) => {
    const edge = box.getBoundingClientRect();
    return { x: e.clientX - edge.left, y: e.clientY - edge.top };
  };
  if (finePointer) {
    // The mouse plucks the rope and nudges what hangs on it.
    box.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const { x, y } = pointOf(e);
      if (pointer && !grabbed) {
        const dt = Math.max(4, e.timeStamp - pointer.t) / 1000;
        const [vx, vy] = [clamp((x - pointer.x) / dt, -1500, 1500), clamp((y - pointer.y) / dt, -1500, 1500)];
        for (const chain of [...spans, ...pieces.map((piece) => piece.chain)])
          chain.brush(x, y, vx * 0.1, vy * 0.1, w * 0.05);
      }
      pointer = { x, y, t: e.timeStamp };
      wake();
    });
    box.addEventListener('pointerleave', () => {
      pointer = null;
      wake();
    });
  }
  for (const id of thingIds) {
    handles[id].addEventListener('pointerenter', () => (hot = id));
    handles[id].addEventListener('pointerleave', () => (hot = null));
    const piece = () => pieces[thingIds.indexOf(id)];
    draggable(handles[id], {
      thing: () => piece().thing,
      point: pointOf,
      reach: () => piece().line.height * 0.75,
      changed(state) {
        piece().press.down = state !== 'free';
        grabbed = state === 'held' || state === 'moved' ? piece() : null;
        box.toggleAttribute('data-grabbing', !!grabbed);
        wake();
      },
    });
  }
}

/** One point for every two hundredths of the window's width keeps the bends over the carabiners tight. */
const nodesOf = (length: number, unit: number) => Math.max(5, Math.round(length / (unit * 2)) + 1);
