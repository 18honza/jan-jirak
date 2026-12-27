/*
  Photographs both ropes for people who get no moving ones (no script, no WebGL, reduced motion), and the rope
  that lies still for everyone on the 404 page. Prints where each thing hangs, in percent of the scene, for stage.css.
    npx astro build --outDir /tmp/site && npx astro preview --outDir /tmp/site --port 4872
    node art/stills.cjs http://localhost:4872
*/
const { execFileSync, spawn } = require('node:child_process');
const { mkdtempSync } = require('node:fs');
const { homedir, tmpdir } = require('node:os');
const { join } = require('node:path');
const { chromium } = require(join(homedir(), '.claude/skills/playwright-skill/node_modules/playwright'));

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'stills-'));
const save = async (page, name, width, clip) => {
  const png = join(temp, `${name}.png`);
  await page.screenshot({ path: png, omitBackground: true, clip });
  execFileSync('cwebp', ['-quiet', '-m', '6', '-q', '80', '-alpha_q', '70', '-resize', String(width), '0', png, '-o', join(root, `src/assets/stills/${name}.webp`)]);
};
/** Leaves only the drawing on the page. */
const only = (page, selector) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector(selector);
    for (const o of document.querySelectorAll('body, body *')) {
      o.style.background = 'none';
      if (!o.contains(canvas)) o.style.visibility = 'hidden';
    }
    document.documentElement.style.background = 'none';
  }, selector);

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [name, width, height, foot, out] of [
    ['rope-wide', 1440, 900, 110, 2400],
    ['rope-low', 1440, 679, 110, 2400],
    ['rope-side', 1440, 534, 110, 2400],
    ['rope-phone', 390, 844, 98, 960],
    ['rope-short', 390, 664, 98, 960],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 3 });
    await page.goto(process.argv[2]);
    await page.waitForSelector('[data-stage][data-ready]', { state: 'attached' });
    // On a phone on its side the picture stands under the speech bubble, so its rope hangs level.
    if (name === 'rope-side') await page.addStyleTag({ content: '.hello { height: 64px; padding: 0 !important; overflow: hidden }' });
    await page.waitForTimeout(7000);
    console.log(name, 'the bubble ends at', await page.evaluate(() => document.querySelector('[data-hello]').offsetHeight));
    const places = await page.evaluate(
      ([w, h]) =>
        [...document.querySelectorAll('[data-charm]')].map((a) => {
          const [x, y] = a.style.transform.match(/-?[\d.]+/g).map(Number);
          const part = (n, of) => `${((n / of) * 100).toFixed(1)}%`;
          const [aw, ah] = [Number.parseFloat(a.style.width), Number.parseFloat(a.style.height)];
          return `${a.dataset.charm}: ${part(y - ah / 2, h)} auto auto ${part(x - aw / 2, w)}; ${part(aw, w)} x ${part(ah, h)}`;
        }),
      [width, height - foot],
    );
    console.log(name, places);
    await only(page, '[data-stage] canvas');
    await save(page, name, out);
    await page.close();
  }

  // `long` is the height from the first row down to the end of the phone, as a share of the width.
  for (const [name, width, height, long, out] of [
    ['route-wide', 1440, 1900, 1.7, 2160],
    ['route-phone', 390, 1200, 3.72, 960],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: Math.max(height, Math.ceil(width * long)) }, deviceScaleFactor: 2.5 });
    await page.goto(process.argv[2]);
    await page.waitForSelector('[data-stage][data-ready]', { state: 'attached' });
    await page.evaluate(() => {
      const row = document.querySelector('[data-row]');
      scrollTo({ top: row.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    });
    await page.waitForSelector('[data-route][data-ready]', { state: 'attached' });
    await page.waitForTimeout(7000);
    await only(page, '[data-route] canvas');
    const y = await page.evaluate(() => document.querySelector('[data-row]').getBoundingClientRect().top);
    await save(page, name, out, { x: 0, y, width, height: Math.round(width * long) });
    await page.close();
  }

  const vite = spawn('npx', ['vite', '--port', '4875', '--strictPort'], { cwd: root, detached: true });
  await new Promise((ready) => vite.stdout.on('data', (text) => /localhost/.test(text) && ready()));
  for (const [name, out] of [['loose', 1200]]) {
    const page = await browser.newPage({ viewport: { width: 700, height: 2100 }, deviceScaleFactor: 3 });
    page.on('pageerror', (e) => console.log(e.message));
    await page.goto(`http://localhost:4875/art/ropes.html?${name}`);
    await page.waitForFunction(() => document.title === 'ok');
    const size = await page.evaluate(() => document.querySelector('canvas').getBoundingClientRect().toJSON());
    await save(page, name, out, { x: 0, y: 0, width: size.width, height: size.height });
  }
  process.kill(-vite.pid);
  await browser.close();
})();
