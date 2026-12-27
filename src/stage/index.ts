/* Draws the rope, moves it with the page and lets people grab what hangs on it. Loaded by start.ts. */
import { Group } from 'three';
import magdonSmall from '../assets/prints/magdon-phone.webp?url';
import magdon from '../assets/prints/magdon.webp?url';
import portfolioSmall from '../assets/prints/portfolio-phone.webp?url';
import portfolio from '../assets/prints/portfolio.webp?url';
import vendingSmall from '../assets/prints/vending-phone.webp?url';
import vending from '../assets/prints/vending.webp?url';
import vyventSmall from '../assets/prints/vyvent-phone.webp?url';
import vyvent from '../assets/prints/vyvent.webp?url';
import { Chain, type Hanging, type Load } from './chain.ts';
import {
  type CharmId, endsAt, giantWord, helloShown, introShown, type Plan, plan, presence, PRINTS, pull, type Strand, things,
} from './layout.ts';
import { draggable } from './drag';
import { clamp, Press, smooth, Turn } from './motion.ts';
import { type Charm, loadCarabiner, loadCharms, makePrint, type Print, PRINT_WIDTH, seat } from './objects';
import { Rope } from './rope';
import { makeView } from './view';

/** How far a thing may be dragged from where it hangs, in pixels. */
const REACH = 260;
/** The projects' pictures, and those with one panel in large type for prints narrower than this. */
const PICTURES = [magdon, portfolio, vending, vyvent];
const SMALL_PICTURES = [magdonSmall, portfolioSmall, vendingSmall, vyventSmall];
const SMALL = 500;

interface Piece {
  thing: Hanging;
  load: Load;
  /** Place on the rope before any scrolling. */
  home: number;
  strand: number;
  body: Group;
  /** Scale of the body at rest. */
  size: number;
  carabiners: Group[];
  turn: Turn;
  press: Press;
  charm?: { id: CharmId; model: Charm; link: HTMLAnchorElement };
  print?: { model: Print; index: number };
}

export async function start(stage: HTMLElement, onLost: () => void) {
  const frame = stage.querySelector<HTMLElement>('[data-frame]')!;
  const canvas = stage.querySelector('canvas')!;
  const name = stage.querySelector<HTMLElement>('[data-name]')!;
  const hello = stage.querySelector<HTMLElement>('[data-hello]')!;
  const intro = stage.querySelector<HTMLElement>('[data-intro]')!;
  const links = [...stage.querySelectorAll<HTMLAnchorElement>('[data-charm]')];
  const giants = [...stage.querySelectorAll<HTMLElement>('[data-giant]')];
  const texts = [...stage.querySelectorAll<HTMLElement>('[data-project]')];
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const view = makeView(canvas);
  const { scene } = view;
  const ground = view.ground();

  const [clip, charms] = await Promise.all([loadCarabiner(), loadCharms()]);
  const prints = Array.from({ length: PRINTS }, makePrint);
  const linkOf = (id: CharmId) => links.find((link) => link.dataset.charm === id)!;

  let layout: Plan;
  let chains: Chain[] = [];
  let ropes: Rope[] = [];
  let pieces: Piece[] = [];
  let [w, h] = [0, 0];
  let under = 0;
  let pulled = 0;
  let speed = 0;

  const wanted = () => pull((scrollY - stage.offsetTop) / h, layout.stops);

  function build() {
    w = frame.clientWidth;
    h = frame.clientHeight;
    view.size(w, h);
    view.look(0);
    for (const o of [name, ...giants]) o.style.transform = '';
    const letters = { top: name.offsetTop, height: name.offsetHeight };
    const top = Number.parseFloat(getComputedStyle(frame).getPropertyValue('--bar'));
    under = hello.offsetTop + hello.offsetHeight;
    layout = plan({ w, h, top, name: letters, hello: under });
    frame.style.setProperty('--print-bottom', `${Math.round(layout.print.bottom)}px`);

    for (const rope of ropes) {
      scene.remove(rope.mesh);
      rope.dispose();
    }
    for (const piece of pieces) scene.remove(piece.body, ...piece.carabiners);
    chains = layout.strands.map((s) => new Chain(s.ends, s.length, [...s.charms.map((c) => c.load), ...s.prints]));
    ropes = chains.map((chain) => new Rope(chain.nodes.length, clamp(5.6 * layout.scale, 4.4, 7)));
    for (const rope of ropes) scene.add(rope.mesh);

    pieces = layout.strands.flatMap((s, strand) =>
      chains[strand].things.map((thing, i): Piece => {
        const hung = s.charms[i];
        const index = i - s.charms.length;
        const size = hung ? layout.carabiner : layout.print.carabiner;
        const carabiners = thing.clips.map(() => {
          const c = clip();
          c.scale.setScalar(size);
          return c;
        });
        const body = new Group();
        const scale = hung ? layout.scale : layout.print.width / PRINT_WIDTH;
        const turn = new Turn();
        const piece: Piece = { thing, load: thing.load, home: thing.load.at, strand, body, size: scale, carabiners, turn, press: new Press() };
        if (hung) {
          const model = charms[hung.id];
          model.hang(hung.load.drop / layout.scale - things[hung.id].height / 2);
          body.add(model.turn);
          turn.angle = model.yaw;
          const link = linkOf(hung.id);
          const { width, height } = things[hung.id];
          link.style.width = `${Math.max(44, width * layout.scale)}px`;
          link.style.height = `${height * layout.scale}px`;
          piece.charm = { id: hung.id, model, link };
        } else {
          const model = prints[index];
          body.add(model.turn);
          piece.print = { model, index };
        }
        scene.add(body, ...carabiners);
        return piece;
      }),
    );
    pulled = wanted();
    speed = 0;
    place();
    for (const chain of chains) chain.settle(2.5);
  }

  /** Moves the things along the rope to where the page's scroll puts them. */
  function place() {
    // On a phone things hang right in front of the words, so shadows are lighter there, most of all under the wide prints.
    const dark = layout.tall ? 0.28 - 0.16 * clamp(pulled / layout.stops[1], 0, 1) : 0.5;
    ground(w, h * -0.3, h * 1.6, 90, 1, dark);
    for (const piece of pieces) piece.load.at = piece.home - layout.strands[piece.strand].direction * pulled;
    chains[0].moveEnds(endsAt(layout.strands[0], pulled / layout.stops[1]));
    // On a phone the second rope leaves through the top while its things slide off to the right.
    if (chains[1]) {
      const up = smooth(pulled / (w * 0.9)) * (h * 0.75);
      chains[1].moveEnds(layout.strands[1].ends.map(({ x, y }) => ({ x, y: y - up })) as Strand['ends']);
    }
  }

  let pointer: { x: number; y: number; t: number } | null = null;
  let grabbed: Piece | null = null;
  let hot: Element | null = null;

  function turnPieces(dt: number) {
    let busy = 0;
    for (const piece of pieces) {
      const lean = clamp(speed * 0.00032, -0.75, 0.75);
      if (piece.charm) {
        const { model, link, id } = piece.charm;
        const active = hot === link || grabbed === piece;
        let target = model.yaw * (active ? 0.35 : 1);
        if (pointer && !active) target += clamp((pointer.x - piece.thing.centre.x) / w, -0.5, 0.5) * 0.34;
        if (id === 'head' && active) target += Math.PI;
        busy = Math.max(busy, piece.turn.step(target + lean, dt));
        model.turn.rotation.y = piece.turn.angle;
      } else if (piece.print) {
        const away = (piece.thing.centre.x - layout.print.x) / w;
        const target = -0.16 + clamp(away * 0.75, -0.7, 0.7) + lean * 0.5;
        if (piece.thing.present) busy = Math.max(busy, piece.turn.step(target, dt, 90, 13));
        const { angle } = piece.turn;
        piece.print.model.turn.rotation.y = angle;
        piece.print.model.curl(clamp(Math.abs(speed) / 5200, 0, 0.8));
        piece.load.spread = layout.print.width * 0.72 * Math.cos(angle);
      }
    }
    return busy;
  }

  /** Puts every object where the simulation says it is. */
  function pose() {
    layout.strands.forEach((_, s) => {
      const chain = chains[s];
      const bends: [number, number][] = [];
      for (const { strand, print, turn, load, thing } of pieces) {
        if (strand !== s || !print || !thing.present) continue;
        const z = Math.sin(turn.angle) * layout.print.width * 0.36;
        bends.push([load.at - load.spread / 2, z], [load.at + load.spread / 2, -z]);
      }
      bends.sort((a, b) => a[0] - b[0]);
      const link = chain.length / (chain.nodes.length - 1);
      ropes[s].update(chain.nodes, link, -layout.strands[s].direction * pulled, (along) => depth(bends, along));
    });
    for (const { thing, load, strand, body, size: rest, press, carabiners, turn, charm, print } of pieces) {
      const { clips, centre, present } = thing;
      const seen = present && centre.x > -layout.print.width && centre.x < w + layout.print.width;
      body.visible = seen;
      for (const c of carabiners) c.visible = seen;
      if (charm) charm.link.style.visibility = seen ? '' : 'hidden';
      if (!seen) continue;
      const radius = ropes[strand].radius;
      const size = charm ? layout.carabiner : layout.print.carabiner;
      const pins = load.spread ? [load.at - load.spread / 2, load.at + load.spread / 2] : [load.at];
      const depths = load.spread
        ? [1, -1].map((side) => side * Math.sin(turn.angle) * layout.print.width * 0.36)
        : [0];
      pins.forEach((at, i) => {
        const c = carabiners[i];
        seat(c, chains[strand].on(at), clips[i], size, radius, depths[i]);
        // Seen half from the side, so its loop and gate both read.
        c.children[0].rotation.y = charm ? 0.72 + (turn.angle - charm.model.yaw) * 0.12 : 0.86 - i * 0.24;
      });
      const middle = { x: 0, y: 0 };
      for (const p of clips) {
        middle.x += p.x / clips.length;
        middle.y += p.y / clips.length;
      }
      body.position.set(middle.x, -middle.y, 0);
      body.scale.setScalar(rest * press.scale);
      body.rotation.z = print
        ? -Math.atan2(clips[1].y - clips[0].y, clips[1].x - clips[0].x)
        : Math.atan2(centre.x - middle.x, centre.y - middle.y);
      if (charm) {
        charm.link.style.transform = `translate(${centre.x.toFixed(1)}px, ${centre.y.toFixed(1)}px) translate(-50%, -50%) rotate(${(-body.rotation.z).toFixed(3)}rad)`;
      }
    }
  }

  /** The words move with the rope, at their own speed. */
  function words() {
    const gap = layout.stops[1];
    [name, ...giants].forEach((word, i) => {
      const away = (layout.stops[i] - pulled) / gap;
      const { shift, opacity, shown } = giantWord(away);
      word.style.transform = `translateX(${(shift * gap).toFixed(1)}px)`;
      word.style.opacity = `${opacity}`;
      word.style.visibility = shown ? 'visible' : 'hidden';
    });
    hello.toggleAttribute('data-gone', !helloShown(pulled / gap));
    const here = introShown(pulled / gap);
    intro.style.opacity = `${here}`;
    intro.style.pointerEvents = here > 0.5 ? '' : 'none';
    texts.forEach((text, i) => {
      const shown = presence(pulled, i + 1, layout.stops);
      text.style.opacity = `${shown}`;
      text.style.transform = `translateX(${(((layout.stops[i + 1] - pulled) / gap) * 160).toFixed(1)}px)`;
      text.style.pointerEvents = shown > 0.5 ? 'auto' : 'none';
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
    const target = wanted();
    const before = pulled;
    pulled += (target - pulled) * (1 - Math.exp(-dt * 10));
    if (Math.abs(target - pulled) < 0.3) pulled = target;
    speed += ((before - pulled) / dt - speed) * (1 - Math.exp(-dt * 12));

    place();
    const turning = turnPieces(dt);
    const pressing = pieces.map(({ press }) => press.step(dt)).includes(true);
    const moving = Math.max(...chains.map((chain) => chain.step(dt)));
    pose();
    words();
    view.render(real);
    if (grabbed || pressing || pulled !== target || moving > 5 || turning > 0.004 || Math.abs(speed) > 2) wake();
    else last = 0;
  }
  function wake() {
    if (!request && near && !document.hidden) request = requestAnimationFrame(tick);
  }

  build();
  await view.prepare();
  // Whoever already sees the still picture of the rope gets this one in its place; for the others it drops in.
  const waited = 'preview' in stage.dataset;
  if (!waited && scrollY < h * 0.4) chains.forEach((chain, i) => chain.dropIn(h * (0.95 + i * 0.2)));
  turnPieces(0);
  pose();
  words();
  view.render();
  stage.dataset.ready = '';
  wake();
  if (waited) setTimeout(() => delete stage.dataset.preview, 700);

  /** Loads the set of pictures that fits the size of the prints; called again when the window changes. */
  let shown: string[] | null = null;
  function picture() {
    const set = layout.print.width < SMALL ? SMALL_PICTURES : PICTURES;
    if (set === shown) return;
    shown = set;
    set.forEach((url, i) => void prints[i].show(url, view.upload).then(wake));
  }
  // They wait until the first screen is ready.
  picture();

  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    wake();
  });
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    last = 0;
    wake();
  }).observe(stage);
  const resized = new ResizeObserver(() => {
    if (frame.clientWidth === w && frame.clientHeight === h && hello.offsetTop + hello.offsetHeight === under) return;
    grabbed = null;
    build();
    picture();
    last = 0;
    wake();
  });
  resized.observe(frame);
  resized.observe(hello);
  canvas.addEventListener('webglcontextlost', () => {
    near = false;
    onLost();
  });

  // --- pointer -------------------------------------------------------------------------------------------------

  const pieceOf = (link: Element) => pieces.find((piece) => piece.charm?.link === link)!;
  const pointOf = (e: PointerEvent) => {
    const box = frame.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  frame.addEventListener('pointermove', (e) => {
    const { x, y } = pointOf(e);
    if (grabbed || !finePointer || e.pointerType !== 'mouse') return;
    if (pointer) {
      const dt = Math.max(1, e.timeStamp - pointer.t) / 1000;
      const [vx, vy] = [clamp((x - pointer.x) / dt, -1800, 1800), clamp((y - pointer.y) / dt, -1800, 1800)];
      for (const { charm, thing, strand } of pieces) {
        if (!charm || !thing.present) continue;
        const { width, height } = things[charm.id];
        const [ax, ay] = [Math.abs(x - thing.centre.x) / width, Math.abs(y - thing.centre.y) / height];
        if (ax < 0.55 * layout.scale && ay < 0.55 * layout.scale)
          chains[strand].push(thing, vx * 0.05, vy * 0.02);
      }
    }
    pointer = { x, y, t: e.timeStamp };
    wake();
  });
  frame.addEventListener('pointerleave', () => {
    pointer = null;
    wake();
  });

  for (const link of links) {
    draggable(link, {
      thing: () => pieceOf(link).thing,
      point: pointOf,
      reach: () => REACH,
      changed(state) {
        pieceOf(link).press.down = state !== 'free';
        grabbed = state === 'held' || state === 'moved' ? pieceOf(link) : null;
        stage.toggleAttribute('data-grabbing', !!grabbed);
        wake();
      },
    });
    const enter = () => {
      hot = link;
      wake();
    };
    const leave = () => {
      if (hot === link) hot = null;
      wake();
    };
    link.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && enter());
    link.addEventListener('pointerleave', leave);
    link.addEventListener('focus', () => link.matches(':focus-visible') && enter());
    link.addEventListener('blur', leave);
  }

  // --- keyboard ------------------------------------------------------------------------------------------------

  /** Focus inside the stage brings its stop into view at once. */
  frame.addEventListener('focusin', (e) => {
    const target = e.target as HTMLElement;
    if (!target.matches(':focus-visible')) return;
    const stop = texts.findIndex((text) => text.contains(target)) + 1;
    if (Math.abs((scrollY - stage.offsetTop) / h - stop) > 0.1)
      scrollTo({ top: stage.offsetTop + stop * h + 1, behavior: 'instant' });
    pulled = wanted();
    wake();
  });
}

/** How far the rope bends towards the viewer: straight between the bends, and back to zero over a short stretch. */
function depth(bends: [number, number][], along: number) {
  if (!bends.length) return 0;
  const ease = 260;
  const [first, final] = [bends[0], bends[bends.length - 1]];
  if (along <= first[0]) return first[1] * smooth(1 - (first[0] - along) / ease);
  if (along >= final[0]) return final[1] * smooth(1 - (along - final[0]) / ease);
  for (let i = 1; i < bends.length; i++) {
    const [a, b] = [bends[i - 1], bends[i]];
    if (along <= b[0]) return a[1] + (b[1] - a[1]) * smooth((along - a[0]) / (b[0] - a[0] || 1));
  }
  return 0;
}
