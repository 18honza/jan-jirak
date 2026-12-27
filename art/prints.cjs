/*
  Bakes the artwork that hangs on the rope: the prints of the four projects, the screens of the laptop and the phone, the sheet on the clipboard,
  and the two sides of the keychain with its outline. Also the opened rope that runs into "About me", drawn by art/prints.ts, for which port 4874 has to be free. Needs Playwright (the copy installed with the Claude skills),
  cwebp and pdftoppm.   node art/prints.cjs, or only the opened rope: node art/prints.cjs rope
*/
const { execFileSync, spawn } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { homedir, tmpdir } = require('node:os');
const { join } = require('node:path');
const { chromium } = require(join(homedir(), '.claude/skills/playwright-skill/node_modules/playwright'));

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'prints-'));
const webp = (png, to, quality, ...more) =>
  execFileSync('cwebp', ['-quiet', '-m', '6', '-q', String(quality), ...more, png, '-o', join(root, 'src/assets', to)]);

const artwork = async () => {
  execFileSync('pdftoppm', ['-r', '110', '-png', '-singlefile', join(root, 'public/cv/Jan-Jirak-CV.pdf'), join(temp, 'cv')]);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1700, height: 1200 } });
  await page.goto(`file://${join(__dirname, 'prints.html')}`);
  const data = (file, type) => `data:image/${type};base64,${readFileSync(file).toString('base64')}`;
  await page.evaluate((src) => {
    const img = document.querySelector('#sheet img');
    img.src = src;
    return Promise.all([img.decode(), document.fonts.ready]);
  }, data(join(temp, 'cv.png'), 'png'));
  await page.waitForTimeout(300);
  for (const [id, to, quality, ...more] of [
    ['magdon', 'prints/magdon.webp', 55],
    ['magdon-phone', 'prints/magdon-phone.webp', 62, '-resize', '1100', '0'],
    ['portfolio', 'prints/portfolio.webp', 82],
    ['vending', 'prints/vending.webp', 82],
    ['vyvent', 'prints/vyvent.webp', 80],
    ['portfolio-phone', 'prints/portfolio-phone.webp', 82, '-resize', '1100', '0'],
    ['vending-phone', 'prints/vending-phone.webp', 82, '-resize', '1100', '0'],
    ['vyvent-phone', 'prints/vyvent-phone.webp', 82, '-resize', '1100', '0'],
    ['screen', 'stage/laptop-screen.webp', 78],
    ['display', 'stage/phone-display.webp', 80],
    ['sheet', 'stage/clipboard-sheet.webp', 60],
  ]) {
    const png = join(temp, `${id}.png`);
    await page.locator(`#${id}`).screenshot({ path: png });
    webp(png, to, quality, ...more);
  }

  // The keychain: the head with a pale rim, a round tab for the ring, and the outline to cut it by.
  const heads = ['head-plain.webp', 'head-glasses.webp'].map((f) => data(join(__dirname, 'source', f), 'webp'));
  const { sides, outline } = await page.evaluate(async (sources) => {
    const W = 1000;
    const H = 1100;
    const rim = 24;
    const [ox, oy] = [50, 160];
    const load = async (src) => {
      const image = Object.assign(new Image(), { src });
      await image.decode();
      return image;
    };
    const images = await Promise.all(sources.map(load));
    const canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
    // Both sides are cut by the same shape, so it covers both pictures.
    const mask = canvas();
    const m = mask.getContext('2d');
    for (const image of images)
      for (let a = 0; a < 72; a++) {
        const t = (a / 72) * Math.PI * 2;
        for (const r of [rim, rim / 2]) m.drawImage(image, ox + Math.cos(t) * r, oy + Math.sin(t) * r);
      }
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = '#f3f2ee';
    m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'source-over';
    // tab
    const px = m.getImageData(0, 0, W, H).data;
    let top = 0;
    while (px[(top * W + W / 2) * 4 + 3] < 128) top++;
    const tab = { x: W / 2, y: top - 18, r: 56, hole: 25 };
    m.beginPath();
    m.arc(tab.x, tab.y, tab.r, 0, 7);
    m.rect(tab.x - tab.r, tab.y, tab.r * 2, 110);
    m.fill();
    // Outline by walking the boundary (Moore neighbours), then thinned out.
    const a = m.getImageData(0, 0, W, H).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 127;
    let start;
    for (let y = 0; y < H && !start; y++) for (let x = 0; x < W; x++) if (on(x, y)) { start = [x, y]; break; }
    const ring = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
    const points = [start];
    let [x, y] = start;
    let dir = 0;
    do {
      for (let k = 0; k < 8; k++) {
        const j = (dir + k) % 8;
        if (on(x + ring[j][0], y + ring[j][1])) {
          x += ring[j][0];
          y += ring[j][1];
          dir = (j + 6) % 8;
          break;
        }
      }
      points.push([x, y]);
    } while ((x !== start[0] || y !== start[1]) && points.length < 20000);
    // Smooth, then keep every 14th pixel.
    const n = points.length;
    const outline = [];
    for (let i = 0; i < n; i += 14) {
      let [sx, sy] = [0, 0];
      for (let k = -9; k <= 9; k++) {
        const p = points[(i + k + n) % n];
        sx += p[0];
        sy += p[1];
      }
      outline.push([Math.round(sx / 1.9) / 10, Math.round(sy / 1.9) / 10]);
    }
    // The rim colour fills the whole picture, so no dark seam can show at the cut.
    const sides = images.map((image) => {
      const c = canvas();
      const g = c.getContext('2d');
      g.fillStyle = '#f3f2ee';
      g.fillRect(0, 0, W, H);
      g.drawImage(image, ox, oy);
      return c.toDataURL('image/png');
    });
    return { sides, outline: { width: W, height: H, tab, points: outline } };
  }, heads);
  const save = (url, name) => {
    const png = join(temp, name);
    writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
    return png;
  };
  webp(save(sides[0], 'a.png'), 'stage/head-front.webp', 84, '-resize', '820', '0');
  webp(save(sides[1], 'b.png'), 'stage/head-back.webp', 82, '-resize', '820', '0');
  writeFileSync(join(root, 'src/assets/stage/head-outline.json'), JSON.stringify(outline));
  console.log('outline points', outline.points.length, outline.tab);
  await browser.close();
};

const openedRope = async () => {
  // Needs a browser that draws with the graphics card.
  mkdirSync(join(root, 'src/assets/build'), { recursive: true });
  const vite = spawn('npx', ['vite', '--port', '4874', '--strictPort', '--bypass-lock'], { cwd: root, detached: true });
  await new Promise((ready) => vite.stdout.on('data', (text) => /localhost/.test(text) && ready()));
  const studio = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  // The browser draws at most about 33 million pixels, and the wide picture would have more at a density of 3.
  for (const [name, width, height, out] of [
    ['build-wide', 1640, 2560, 2460],
    ['build-middle', 1640, 1560, 2200],
    ['build-phone', 450, 930, 1200],
  ]) {
    const page = await studio.newPage({ viewport: { width, height }, deviceScaleFactor: name === 'build-wide' ? 2 : 3 });
    page.on('pageerror', (e) => console.log(name, e.message));
    await page.goto(`http://localhost:4874/art/prints.opened.html?${name}`);
    await page.waitForFunction(() => document.title === 'ok');
    const png = join(temp, `${name}.png`);
    await page.screenshot({ path: png, omitBackground: true });
    webp(png, `build/${name}.webp`, 70, '-alpha_q', '70', '-resize', String(out), '0');
  }
  process.kill(-vite.pid);
  await studio.close();
};

(async () => {
  if (process.argv[2] !== 'rope') await artwork();
  await openedRope();
})();
