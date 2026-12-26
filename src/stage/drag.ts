/* Lets people grab a hanging thing by the element that lies over it. A press that hardly moves stays a click. */
import type { Hanging, Point } from './chain.ts';

const CLICK = 6;

interface Grab {
  thing(): Hanging;
  /** Where the pointer is, in the units of the rope. */
  point(e: PointerEvent): Point;
  /** How far a thing may be dragged from where it hangs. */
  reach(): number;
  /** Runs when the thing is pressed, picked up, moved and let go. */
  changed(state: 'pressed' | 'held' | 'moved' | 'free'): void;
}

export function draggable(handle: HTMLElement, { thing, point, reach, changed }: Grab) {
  let grab: { dx: number; dy: number; id: number; x: number; y: number; far: boolean } | null = null;
  let dragged = false;

  handle.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (grab || e.button) return;
    const { x, y } = point(e);
    const { centre } = thing();
    grab = { dx: centre.x - x, dy: centre.y - y, id: e.pointerId, x, y, far: false };
    handle.setPointerCapture(e.pointerId);
    changed('pressed');
  });
  handle.addEventListener('pointermove', (e) => {
    if (grab?.id !== e.pointerId) return;
    const { x, y } = point(e);
    if (!grab.far && Math.hypot(x - grab.x, y - grab.y) >= CLICK) {
      grab.far = true;
      changed('held');
    }
    if (!grab.far) return;
    const home = thing().clips[0];
    const [px, py] = [x + grab.dx - home.x, y + grab.dy - home.y];
    const d = Math.hypot(px, py) || 1;
    // The further it is pulled, the less it follows.
    const most = d < reach() ? d : reach() + (d - reach()) * 0.25;
    thing().held = { x: home.x + (px / d) * most, y: home.y + (py / d) * most };
    changed('moved');
  });
  const release = (e: PointerEvent) => {
    if (grab?.id !== e.pointerId) return;
    dragged = grab.far;
    grab = null;
    thing().held = null;
    changed('free');
  };
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);
  handle.addEventListener('dragstart', (e) => e.preventDefault());
  handle.addEventListener('click', (e) => {
    if (dragged) e.preventDefault();
    dragged = false;
  });
}
