/*
  Makes the preview image for shared links and the raster icons from public/favicon.svg.
    npx astro build --outDir /tmp/site && npx astro preview --outDir /tmp/site --port 4872
    node art/share.cjs http://localhost:4872
*/
const { readFileSync, writeFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');
const sharp = require('sharp');
const { chromium } = require(join(homedir(), '.claude/skills/playwright-skill/node_modules/playwright'));

const out = join(__dirname, '../public');

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(process.argv[2]);
  await page.waitForSelector('[data-ready]', { state: 'attached' });
  await page.evaluate(() => {
    document.querySelector('.rail nav').style.display = 'none';
    document.querySelector('.actions').style.display = 'none';
    document.querySelector('.frame').style.setProperty('--foot', '34px');
    // The picture is shown small, so the bubble is larger here than on the page. The rope makes room by itself.
    document.querySelector('.bubble').style.maxWidth = '820px';
    for (const text of document.querySelectorAll('.bubble p')) text.style.fontSize = text.matches('.entry') ? '36px' : '25px';
    document.querySelector('.brand').style.fontSize = '25px';
    for (const label of document.querySelectorAll('.charms span')) label.style.display = 'none';
  });
  await page.waitForTimeout(7000);
  await sharp(await page.screenshot()).png({ palette: true, quality: 92 }).toFile(join(out, 'social.png'));

  const icon = readFileSync(join(out, 'favicon.svg'), 'utf8');
  const blank = await browser.newPage();
  const raster = async (size) => {
    await blank.setViewportSize({ width: size, height: size });
    // Phones round the corners themselves.
    await blank.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${size > 32 ? icon.replace('rx="5" ', '') : icon}`);
    return blank.screenshot({ omitBackground: true });
  };
  writeFileSync(join(out, 'apple-touch-icon.png'), await raster(180));
  const png = await raster(32);
  const head = Buffer.alloc(22);
  head.set([0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0]);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  writeFileSync(join(out, 'favicon.ico'), Buffer.concat([head, png]));
  await browser.close();
})();
