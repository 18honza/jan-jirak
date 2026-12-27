// Checks the built site. `npm test` builds twice: as it is now, and with a domain and analytics switched on.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const URL_SET = 'https://example.cz';
const TOKEN = 'test-token';
const temp = mkdtempSync(join(tmpdir(), 'muj-web-'));
after(() => rmSync(temp, { recursive: true, force: true }));

function build(name, env) {
  const outDir = join(temp, name);
  execFileSync(join('node_modules', '.bin', 'astro'), ['build', '--outDir', outDir], {
    env: { ...process.env, PUBLIC_SITE_URL: '', PUBLIC_CF_ANALYTICS_TOKEN: '', ...env },
    stdio: 'pipe',
  });
  return outDir;
}
const plain = build('plain', {});
const launched = build('launched', { PUBLIC_SITE_URL: URL_SET, PUBLIC_CF_ANALYTICS_TOKEN: TOKEN });

const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const files = (dir, end) => readdirSync(dir, { recursive: true }).filter((file) => file.endsWith(end));
const pages = files(plain, '.html');
const css = files(plain, '.css').map((file) => read(plain, file)).join('');

test('all five pages are built', () => {
  assert.deepEqual(pages.sort(), [
    '404.html',
    'index.html',
    'legal/index.html',
    'privacy/cs/index.html',
    'privacy/index.html',
  ]);
});

test('no page needs inline code, which the security policy blocks', () => {
  for (const dir of [plain, launched]) {
    for (const page of pages) {
      const html = read(dir, page);
      assert.doesNotMatch(html, /\sstyle="/, page);
      assert.doesNotMatch(html, /<style/, page);
      assert.doesNotMatch(html, /\son\w+="/, page);
      for (const [tag] of html.matchAll(/<script[^>]*>/g)) assert.match(tag, /src=/, page);
    }
  }
  assert.doesNotMatch(css, /url\(["']?data:/);
});

test('every internal link and asset exists', () => {
  for (const page of pages) {
    for (const [, target] of read(plain, page).matchAll(/(?:href|src)="(\/[^"]*|#[^"]*)"/g)) {
      const [path, id] = target.split('#');
      const file = path === '' ? page : path.endsWith('/') ? `${path}index.html` : path;
      assert.ok(existsSync(join(plain, file)), `${page} links to ${target}`);
      if (id) assert.match(read(plain, file), new RegExp(`id="${id}"`), `${page} links to ${target}`);
    }
  }
});

test('contact details are right', () => {
  const html = read(plain, 'index.html');
  for (const link of [
    'mailto:honzajirak18@gmail.com',
    'tel:+420730811665',
    'https://www.linkedin.com/in/jan-jirak-134535270',
    'https://github.com/18honza',
    '/cv/Jan-Jirak-CV.pdf',
  ]) {
    assert.ok(html.includes(`href="${link}"`), link);
  }
});

test('the facts read as written, with no words run together', () => {
  // Tags are removed without adding spaces, so a space lost in the build shows up here.
  const text = read(plain, 'index.html')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&#39;', "'")
    .replace(/\s+/g, ' ');
  for (const words of [
    "I've already run client work in a marketing agency I co-founded.",
    'finished with the maturita (school-leaving exam). Foundations',
    "I'm 20, I study applied informatics in Ostrava, and I'm looking for my first full job as a business or data analyst.",
    'Sample portfolio, not my account.',
    'AI-assisted: daily research runs through Claude Code.',
    'Sample data. Claude was my tutor and helped draft the write-up.',
    'Mock data. It is not a live product.',
    "The photos and printed work on it are the studio's.",
    'Prototype with mock data, not a live product.',
    'Agents from OpenAI and Anthropic, on one rope.',
  ]) {
    assert.ok(text.includes(words), words);
  }
});

test('without scripts the first screen is a heading and five labelled links', () => {
  const html = read(plain, 'index.html');
  assert.deepEqual([...html.matchAll(/<h1[^>]*>([^<]+)</g)].map((m) => m[1]), ['Jan Jirák']);
  const links = [...html.matchAll(/<a href="([^"]+)"[^>]*data-charm="\w+"[^>]*>\s*<span>([^<]+)</g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(links, [
    ['Projects', '#projects'],
    ['Outside work', '#outside'],
    ['About me', '#about'],
    ['Contact', '#contact'],
    ['Download CV', '/cv/Jan-Jirak-CV.pdf'],
  ]);
});

test('the first screen says who Jan is once, in the bubble, with the two actions under it', () => {
  const frame = read(plain, 'index.html').match(/data-frame[\s\S]*?class="passage"/)[0];
  const [, bubble] = frame.match(/<div class="hello" data-hello[^>]*>([\s\S]*?)<div class="scene"/);
  assert.match(bubble, />Hi, I(?:'|&#39;)m Jan\.</);
  assert.match(bubble.replace(/<[^>]+>/g, ''), /looking for my first full job as a business or data analyst\./);
  const [, intro] = frame.match(/data-intro[^>]*>([\s\S]*)/);
  assert.doesNotMatch(intro, /<p/);
  assert.deepEqual([...intro.matchAll(/<a[^>]*>([^<]+)</g)].map((m) => m[1]), ['Email Jan', 'Download CV']);
});

test('without scripts every project has a name, a described picture and its link', () => {
  const projects = [...read(plain, 'index.html').matchAll(/<article data-project[\s\S]*?<\/article>/g)].map((m) => m[0]);
  const expected = [
    ['Magdon Design', 'https://magdon.cz'],
    ['Portfolio Command Center', 'https://github.com/18honza/Portfolio'],
    ['Vending machine database', 'https://github.com/18honza/Vending-Machine-Business-Database'],
    ['Vyvent', 'https://github.com/18honza/vyvent'],
  ];
  assert.equal(projects.length, expected.length);
  projects.forEach((html, i) => {
    assert.match(html, new RegExp(`<h3[^>]*>${expected[i][0]}</h3>`));
    assert.ok(html.includes(`href="${expected[i][1]}"`), expected[i][1]);
    assert.match(html, /<img[^>]*alt="[^"]{40,}"/);
  });
});

test('where the rope moves, the pictures of the projects load nothing new but keep their descriptions', () => {
  const html = read(plain, 'index.html');
  const sources = [...html.matchAll(/<source[^>]*data-moving[^>]*>/g)].map(([tag]) => tag);
  assert.equal(sources.length, 4);
  for (const tag of sources) {
    const [, file] = tag.match(/srcset="([^"]+)"/);
    assert.ok(css.includes(file), `${file} is the background the page already has`);
    // The same condition as in stage.css, where the rope starts to move.
    const [, media] = tag.match(/media="([^"]+)"/);
    const short = media.replace(/\s/g, '').replace('min-height:', 'height>=');
    assert.ok(css.replace(/\s/g, '').includes(`@media${short}`), media);
  }
});

test('the skills take three rows, and the way to write or read on follows them', () => {
  const skills = read(plain, 'index.html').match(/id="skills-title"[\s\S]*?<\/section>/)[0];
  assert.deepEqual([...skills.matchAll(/<b[^>]*>([^<]+)</g)].map((m) => m[1]), ['SQL', 'Also', 'Languages']);
  assert.match(skills, /Excel data modelling, Python, market and competitor analysis, AI tooling, websites and apps/);
  assert.match(skills, /class="button"[^>]*href="mailto:honzajirak18@gmail\.com"[^>]*>Email Jan</);
  assert.match(skills, /class="link"[^>]*href="\/cv\/Jan-Jirak-CV\.pdf"[^>]*download[^>]*>Download CV</);
});

test('the part for websites and apps follows the projects, with a way to write or call', () => {
  const html = read(plain, 'index.html');
  assert.ok(html.lastIndexOf('data-project') < html.indexOf('id="build"'));
  assert.ok(html.indexOf('id="build"') < html.indexOf('id="about"'));
  const build = html.match(/<section id="build"[\s\S]*?<\/section>/)[0];
  assert.deepEqual([...build.matchAll(/<h3 class="name"[^>]*>([^<]+)</g)].map((m) => m[1]), ['Websites', 'Web apps', 'Mobile and desktop apps']);
  assert.match(build, /href="https:\/\/magdon\.cz"/);
  assert.match(build, /class="button"[^>]*href="mailto:honzajirak18@gmail\.com\?subject=[^" ]+"/);
  assert.match(build, /href="tel:\+420730811665"/);
});

test('without scripts the interests, the experience and the contact details are all there', () => {
  const html = read(plain, 'index.html');
  const part = (id) => html.match(new RegExp(`<section id="${id}"[\\s\\S]*?(?=<section id="|</main>)`))?.[0] ?? '';
  const headings = (id, level) =>
    [...part(id).matchAll(new RegExp(`<h${level}[^>]*>([\\s\\S]*?)</h${level}>`, 'g'))].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.deepEqual(headings('about', 3), ['Experience', 'Education', 'Certifications', 'Skills']);
  assert.deepEqual(headings('outside', 3), ['Mountaineering', 'Motorsport', 'Investing']);
  assert.match(part('contact'), /\+420 730 811 665/);
  assert.match(part('contact'), />honzajirak18@gmail\.com</);
  // Copying needs a script, so the button stays hidden until there is one.
  assert.match(part('contact'), /<button[^>]*data-copy[^>]*hidden/);
  assert.match(css, /\[hidden\]\{display:none!important\}/);
});

test('what a visitor downloads stays small: 2.5 MB for the first screen, 1.5 MB more for the rest', () => {
  const all = ['.glb', '.js', '.webp', '.woff2'].flatMap((end) => files(plain, end));
  // Still pictures are only loaded where the rope cannot move, on the 404 page or, for the opened rope, on the way down.
  const still = /(rope|route)-(wide|phone|low|side|short)|loose/;
  // So are the copies of the project pictures in the list, which stand aside where the rope moves (data-moving).
  const list = [...read(plain, 'index.html').matchAll(/<picture[^>]*><source[^>]*data-moving[\s\S]*?<img[^>]*src="\/([^"]+)"/g)].map((m) => m[1]);
  assert.equal(list.length, 4);
  const later = /boot|helmet|build-/;
  const size = (list) => list.reduce((sum, file) => sum + readFileSync(join(plain, file)).length, 0);
  const moving = all.filter((file) => !still.test(file) && !list.includes(file));
  const first = size(moving.filter((file) => !later.test(file)));
  const rest = size(moving.filter((file) => later.test(file)));
  assert.equal(files(plain, '.glb').length, 7);
  assert.ok(first < 2.5e6, `first screen: ${first} bytes`);
  assert.ok(rest > 0 && rest < 1.5e6, `the rest: ${rest} bytes`);
  assert.deepEqual(files(plain, '.wasm'), []);
});

test('the privacy notice is available in both languages', () => {
  assert.match(read(plain, 'privacy/index.html'), /<html lang="en"[\s\S]*href="\/privacy\/cs\/"/);
  assert.match(read(plain, 'privacy/cs/index.html'), /<html lang="cs"[\s\S]*href="\/privacy\/"/);
});

test('without a domain and token nothing points to an address or loads statistics', () => {
  for (const page of pages) {
    const html = read(plain, page);
    assert.doesNotMatch(html, /canonical|og:url|og:image|cloudflareinsights/, page);
  }
});

test('one setting each adds the address and the statistics', () => {
  const html = read(launched, 'privacy/cs/index.html');
  assert.ok(html.includes(`<link rel="canonical" href="${URL_SET}/privacy/cs/">`));
  assert.ok(html.includes(`content="${URL_SET}/social.png"`));
  assert.match(html, /hreflang="en" href="https:\/\/example\.cz\/privacy\/"/);
  for (const page of pages) {
    const page_ = read(launched, page);
    assert.match(page_, /src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"/, page);
    assert.ok(page_.includes(TOKEN), page);
  }
  const policy = read(launched, '_headers');
  assert.match(policy, /script-src[^;]*https:\/\/static\.cloudflareinsights\.com/);
  assert.match(policy, /connect-src[^;]*https:\/\/cloudflareinsights\.com/);
});
