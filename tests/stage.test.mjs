// The rope and its layout, checked without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chain } from '../src/stage/chain.ts';
import { charmIds, endsAt, giantWord, helloShown, introShown, plan, presence, pull, things } from '../src/stage/layout.ts';
import { Press } from '../src/stage/motion.ts';
import { route, thingIds } from '../src/stage/route-plan.ts';

/** `hello` is where the speech bubble ends in a browser, with the air it keeps below itself. */
const screen = (w, h, hello) => {
  const foot = w >= 700 && w / h >= 0.85 ? 110 : 98;
  const height = Math.min(0.27 * w, 0.45 * h) * 0.86;
  return { w, h, top: w < 700 ? 56 : 64, name: { top: h - foot - height, height }, hello };
};
const windows = {
  desktop: screen(1440, 900, 220),
  wide: screen(1920, 1080, 220),
  laptop: screen(1280, 720, 200),
  'low laptop': screen(1366, 650, 200),
  tablet: screen(820, 1180, 220),
  phone: screen(390, 844, 200),
  'short phone': screen(390, 664, 182),
  'small phone': screen(320, 640, 203),
};
/** The box of the speech bubble in the layout above. */
const bubble = ({ w, hello }) => ({ right: w < 700 ? w - 12 : 394, bottom: hello - 12 });

/** Builds the ropes of a plan and lets them come to rest. */
function hang(p, stop = 0) {
  return p.strands.map((strand) => {
    const loads = [...strand.charms.map((c) => c.load), ...strand.prints].map((load) => ({
      ...load,
      at: load.at - strand.direction * p.stops[stop],
    }));
    const chain = new Chain(endsAt(strand, stop), strand.length, loads);
    chain.settle();
    return { strand, chain };
  });
}

const boxes = (p) =>
  hang(p).flatMap(({ strand, chain }) =>
    strand.charms.map(({ id }, i) => {
      const { x, y } = chain.things[i].centre;
      const [w, h] = [things[id].width * p.scale, things[id].height * p.scale];
      return { id, left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
    }),
  );

for (const [name, size] of Object.entries(windows)) {
  test(`${name}: five things hang inside the window and none overlap`, () => {
    const all = boxes(plan(size));
    assert.deepEqual(all.map((b) => b.id).sort(), [...charmIds].sort());
    for (const b of all) {
      assert.ok(b.left >= 0 && b.right <= size.w, `${b.id} sticks out sideways: ${b.left} to ${b.right}`);
      assert.ok(b.top > size.top && b.bottom < size.name.top + size.name.height * 0.65, `${b.id} from ${b.top} to ${b.bottom}`);
      assert.ok(b.right - b.left >= 32 && b.bottom - b.top >= 44, `${b.id} is too small to tap`);
      for (const c of all) {
        if (b === c) continue;
        const apart = b.right < c.left || c.right < b.left || b.bottom < c.top || c.bottom < b.top;
        assert.ok(apart, `${b.id} overlaps ${c.id}`);
      }
    }
  });

  test(`${name}: at rest nothing hangs behind the speech bubble`, () => {
    const p = plan(size);
    const { right, bottom } = bubble(size);
    for (const b of boxes(p)) assert.ok(b.left > right || b.top > bottom + 10, `${b.id} starts at ${b.left}, ${b.top}`);
    for (const { chain } of hang(p))
      for (const { x, y } of chain.nodes) if (x >= 0 && x <= right) assert.ok(y > bottom + 6, `the rope is at ${x}, ${y}`);
  });

  test(`${name}: the rope stays under the header`, () => {
    // In a low window it comes closer, but still not to the words, which stand in the middle of the header.
    const edge = size.w >= 700 && size.h < 700 ? size.top - 14 : size.top + 2;
    for (const stop of [0, 1, 2, 3, 4])
      for (const { chain } of hang(plan(size), stop))
        for (const { x, y } of chain.nodes)
          if (x >= 0 && x <= size.w) assert.ok(y > edge, `at stop ${stop} it is at ${x}, ${y}`);
  });

  test(`${name}: at each project only its print hangs in the window`, () => {
    const p = plan(size);
    for (const stop of [1, 2, 3, 4]) {
      const [{ strand, chain }] = hang(p, stop);
      chain.things.forEach((thing, i) => {
        const print = i - strand.charms.length;
        const { x, y } = thing.centre;
        if (print === stop - 1) {
          assert.ok(Math.abs(x - p.print.x) < size.w * 0.05, `print ${stop} rests at ${x}, wanted ${p.print.x}`);
          assert.ok(y + p.print.height / 2 < size.h, `print ${stop} runs out of the window`);
        } else {
          const half = (print < 0 ? things[strand.charms[i].id].width * p.scale : p.print.width) / 2;
          assert.ok(!thing.present || x + half < 0 || x - half > size.w, `${i} shows at project ${stop}`);
        }
      });
    }
  });
}

test('the rope stays whole and calms down after a violent pull', () => {
  const [{ chain }] = hang(plan(windows.desktop));
  const head = chain.things[2];
  const home = { x: head.centre.x, y: head.centre.y };
  head.held = { x: 1400, y: 880 };
  for (let i = 0; i < 60; i++) chain.step(1 / 60);
  head.held = null;
  for (let i = 0; i < 40; i++) {
    for (const thing of chain.things) chain.push(thing, 4000, -4000);
    chain.step(1 / 60);
  }
  for (const p of chain.nodes) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  let speed = Infinity;
  let seconds = 0;
  while (speed > 3 && seconds < 20) {
    speed = chain.step(1 / 60);
    seconds += 1 / 60;
  }
  assert.ok(seconds < 15, `still moving after ${seconds} s`);
  assert.ok(Math.hypot(head.centre.x - home.x, head.centre.y - home.y) < 6, 'the head hangs where it hung before');
  const stretched = chain.nodes.slice(1).map((b, i) => Math.hypot(b.x - chain.nodes[i].x, b.y - chain.nodes[i].y));
  assert.ok(Math.max(...stretched) < (chain.length / 55) * 1.1, 'no part of the rope is stretched');
});

test('scrolling pulls the rope one way and rests at every project', () => {
  const { stops } = plan(windows.desktop);
  let last = 0;
  for (let s = 0; s <= 4.4; s += 0.01) {
    const t = pull(s, stops);
    assert.ok(t >= last);
    last = t;
  }
  for (const stop of [1, 2, 3, 4]) {
    assert.equal(pull(stop, stops), stops[stop]);
    assert.equal(presence(pull(stop, stops), stop, stops), 1);
  }
  for (let t = 0; t <= stops[4]; t += 10) {
    const shown = [0, 1, 2, 3, 4].filter((stop) => presence(t, stop, stops) > 0);
    assert.ok(shown.length < 2, 'texts of two projects never show together');
  }
  assert.equal(pull(-1, stops), 0);
  assert.equal(pull(99, stops), stops[4]);
  assert.ok(pull(0.05, stops) > 20, 'the first screen answers at once');
});

test('between two stops a giant word is always in the window, and texts never meet', () => {
  const { stops } = plan(windows.desktop);
  for (let t = 0; t <= stops[4]; t += 10) {
    const words = stops.map((stop) => giantWord((stop - t) / stops[1]));
    // A word is about as wide as the window, so one that has moved less than that still shows.
    const seen = words.filter(({ opacity, shift }) => opacity > 0.95 && Math.abs(shift) < 0.8);
    assert.ok(seen.length > 0, `no word shows with the rope at ${t}`);
    for (const { opacity, shown } of words) assert.ok(shown || opacity === 0, 'a word fades out before it is hidden');
    assert.ok(introShown(t / stops[1]) === 0 || presence(t, 1, stops) === 0, `two texts show at ${t}`);
  }
  assert.deepEqual(giantWord(0), { shift: 0, opacity: 1, shown: true });
  assert.equal(introShown(0), 1);
});

test('the bubble leaves with the first screen, before the rope rises into its place', () => {
  assert.ok(helloShown(0));
  for (const stop of [1, 2, 3, 4]) assert.ok(!helloShown(stop));
  for (const size of Object.values(windows)) {
    const [strand] = plan(size).strands;
    for (let away = 0; away <= 4; away += 0.01)
      if (helloShown(away)) assert.deepEqual(endsAt(strand, away), strand.ends);
    endsAt(strand, 1).forEach(({ y }, i) => assert.ok(Math.abs(y - strand.later[i].y) < 0.01));
  }
});

test('a pressed thing gets a little smaller within 120 ms and grows back', () => {
  const press = new Press();
  assert.equal(press.step(1 / 60), false, 'nothing to draw while nothing is pressed');
  press.down = true;
  for (let t = 0; t < 0.12; t += 1 / 60) press.step(1 / 60);
  assert.ok(Math.abs(press.scale - 0.97) < 0.003, `${press.scale}`);
  press.down = false;
  for (let t = 0; t < 0.4; t += 1 / 60) press.step(1 / 60);
  assert.equal(press.scale, 1);
});

test('no carabiner ends up standing on top of the rope, however fast the page moves', () => {
  for (const size of Object.values(windows))
    for (const frames of [3.5, 4, 12, 30, 60]) {
      const p = plan(size);
      const [{ strand, chain }] = hang(p);
      const loads = chain.things.map((thing) => ({ thing, home: thing.load.at }));
      for (let i = 0; i < 300; i++) {
        const pulled = p.stops[4] * Math.min(1, i / frames);
        for (const { thing, home } of loads) thing.load.at = home - strand.direction * pulled;
        chain.moveEnds(endsAt(strand, pulled / p.stops[1]));
        chain.step(1 / 60);
      }
      const print = chain.things.at(-1);
      const pins = [print.load.at - print.load.spread / 2, print.load.at + print.load.spread / 2];
      print.clips.forEach((clip, i) =>
        assert.ok(clip.y > chain.on(pins[i]).y + print.load.clip * 0.7, `${size.w} wide, ${frames} frames, clip ${i}`),
      );
    }
});

test('the rope drops in from above the window and hangs still within 1.6 seconds', () => {
  for (const [name, size] of Object.entries(windows)) {
    for (const { strand, chain } of hang(plan(size))) {
      const rest = chain.things.map(({ centre }) => ({ x: centre.x, y: centre.y }));
      chain.dropIn(size.h * 0.95);
      strand.charms.forEach((_, i) => assert.ok(chain.things[i].centre.y < 0, `${name}: starts out of sight`));
      for (let t = 0; t < 1.6; t += 1 / 60) chain.step(1 / 60);
      strand.charms.forEach(({ id }, i) => {
        const { x, y } = chain.things[i].centre;
        const off = Math.hypot(x - rest[i].x, y - rest[i].y);
        assert.ok(off < 8, `${name}: ${id} is still ${off.toFixed(1)}px away`);
      });
    }
  }
});

test('a rope with a loose end hangs straight down under what is tied to it', () => {
  const start = { x: 900, y: 100 };
  const chain = new Chain([start, { x: 900, y: 400 }], 300, [{ at: 300, spread: 0, clip: 200, drop: 250, mass: 1.2 }], {
    count: 14,
    loose: true,
  });
  chain.settle();
  const [tied] = chain.things;
  assert.ok(tied.present);
  assert.ok(Math.abs(tied.centre.x - 900) < 2, `hangs at ${tied.centre.x}`);
  assert.ok(Math.abs(tied.centre.y - 850) < 8, `hangs at ${tied.centre.y}`);
  // Pulled aside and let go, it swings back and comes to rest where it was.
  tied.held = { x: 500, y: 700 };
  for (let i = 0; i < 60; i++) chain.step(1 / 60);
  assert.ok(tied.centre.x < 640, `follows the hand to ${tied.centre.x}`);
  tied.held = null;
  let seconds = 0;
  while (chain.step(1 / 60) > 3 && seconds < 20) seconds += 1 / 60;
  assert.ok(seconds < 15, `still moving after ${seconds} s`);
  assert.ok(Math.abs(tied.centre.x - 900) < 4);
});

// --- the rope through "Outside work" and "Contact" --------------------------------------------------------------

/** Upper edges of the rows, from the heights in Outside.astro. The email starts below `mail`. */
function rowsOf(w) {
  const [first, second, third, beside, pad] = w < 700 ? [98, 104, 88, 74, 12] : [44, 48.5, 40, 33, 7];
  const vw = w / 100;
  const tops = [200, 200 + first * vw, 200 + (first + second) * vw];
  return { tops, mail: tops[2] + (third + pad + beside) * vw };
}

/** Lets one hanging thing of the route come to rest and returns the box around it. */
function hangLine(line, loose) {
  const chain = new Chain(line.ends, line.length, [line.load], loose ? { loose } : {});
  chain.settle();
  const { x, y } = chain.things[0].centre;
  return { chain, x, y, top: y - line.height / 2, bottom: y + line.height / 2 };
}

for (const w of [320, 390, 768, 1024, 1440, 1920]) {
  test(`${w} wide: boot, helmet and phone hang in the window, each in its own part of the page`, () => {
    const { tops, mail } = rowsOf(w);
    const plan = route(w, tops);
    const [boot, helmet, phone] = thingIds.map((id) => hangLine(id === 'phone' ? plan.end : plan[id], id === 'phone'));
    for (const [i, box] of [boot, helmet, phone].entries()) {
      // The phone is slim; the other two are three quarters as wide as they are high.
      const half = (box.bottom - box.y) * (thingIds[i] === 'phone' ? 0.45 : 0.75);
      assert.ok(box.x - half > 0 && box.x + half < w, `${thingIds[i]} sticks out at ${box.x}`);
      assert.ok(box.top > tops[i], `${thingIds[i]} starts above its row`);
    }
    // Uneven on purpose: the first hangs right of the middle, the second left of it.
    assert.ok(boot.x > w / 2 && helmet.x < w / 2);
    assert.ok(boot.bottom < tops[1] + w * 0.17, 'the boot reaches no further than the top of the second word');
    assert.ok(phone.bottom < mail, `the phone ends at ${phone.bottom}, the email starts at ${mail}`);
  });
}

test('the still pictures fit every width, because the whole route grows with it', () => {
  for (const [small, large] of [[320, 640], [768, 1536]]) {
    const [a, b] = [small, large].map((w) => route(w, [0, w, 2 * w]));
    const factor = large / small;
    a.bolts.forEach((bolt, i) => {
      assert.ok(Math.abs(bolt.x * factor - b.bolts[i].x) < 0.01 && Math.abs(bolt.y * factor - b.bolts[i].y) < 0.01);
      assert.ok(Math.abs(bolt.pull - b.bolts[i].pull) < 1e-6);
    });
    for (const id of ['boot', 'helmet']) {
      const [x, y] = [hangLine(a[id]), hangLine(b[id])];
      assert.ok(Math.abs(x.x * factor - y.x) < large * 0.01, `${id} at ${x.x * factor} and ${y.x}`);
      // A rope gives a little under the weight, and a longer one gives less for its length.
      assert.ok(Math.abs(x.y * factor - y.y) < large * 0.05, `${id} at ${x.y * factor} and ${y.y}`);
    }
  }
});

test('a dragged helmet comes back to where it hung', () => {
  const { tops } = rowsOf(1440);
  const { chain, x, y } = hangLine(route(1440, tops).helmet);
  const [helmet] = chain.things;
  helmet.held = { x: x + 400, y: y - 300 };
  for (let i = 0; i < 60; i++) chain.step(1 / 60);
  helmet.held = null;
  let seconds = 0;
  while (chain.step(1 / 60) > 3 && seconds < 20) seconds += 1 / 60;
  assert.ok(seconds < 15, `still moving after ${seconds} s`);
  assert.ok(Math.hypot(helmet.centre.x - x, helmet.centre.y - y) < 6);
});
