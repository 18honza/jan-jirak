/* Decides whether the ropes are drawn. Without them the page is a plain, still version of the same content. */
const stage = document.querySelector<HTMLElement>('[data-stage]')!;
const frame = stage.querySelector('[data-frame]')!;
const route = document.querySelector<HTMLElement>('[data-route]')!;
// stage.css pins the frame only where the rope may move: motion allowed and a window that is high enough.
const pinned = () => getComputedStyle(frame).position === 'sticky';
const moving = pinned();
let failed = false;

const still = () => {
  failed = true;
  // The projects get their real pictures back.
  for (const source of stage.querySelectorAll('source[data-moving]')) source.remove();
  document.documentElement.classList.add('still');
};
const stillRoute = () => route.classList.add('still');

/** On a slow connection the still picture of the rope stands in, with the same links on it, until the real one is ready. */
async function preview() {
  if ('ready' in stage.dataset || failed || scrollY > innerHeight * 0.4) return;
  const picture = stage.querySelector<HTMLImageElement>('[data-still] img')!;
  picture.fetchPriority = 'high';
  picture.loading = 'eager';
  await picture.decode();
  if (!('ready' in stage.dataset)) stage.dataset.preview = '';
}
let picture: Promise<void> | undefined;
const showPicture = () => (picture ??= preview().catch(() => {}));

if (moving) {
  let arrived = false;
  // Code that takes this long means a slow connection: the picture goes first and the models wait for it.
  setTimeout(() => arrived || showPicture(), 700);
  setTimeout(showPicture, 1400);
  import('./index')
    .then(async ({ start }) => {
      arrived = true;
      await picture;
      return start(stage, still);
    })
    .catch(still);
  // The second rope waits until someone comes near it.
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      if (failed) return;
      import('./route').then(({ start }) => start(route, stillRoute)).catch(stillRoute);
    },
    { rootMargin: '150%' },
  );
  near.observe(route);
}

// The two versions lay the page out differently, so crossing between them starts it again.
const check = () => {
  if (!failed && pinned() !== moving) location.reload();
};
addEventListener('resize', check);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', check);
