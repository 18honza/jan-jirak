// Rebuilds the downloadable CV: node cv/build.cjs
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require(path.join(os.homedir(), '.claude/skills/playwright-skill/node_modules/playwright'));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(__dirname, 'cv.html')).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: path.join(__dirname, '../public/cv/Jan-Jirak-CV.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  });
  await browser.close();
})();
