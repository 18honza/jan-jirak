// Checks the built site. `npm test` builds twice: as it is now, and with a domain and analytics switched on.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { drinks } from '../src/data/drinks.ts';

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

test('the columns show the figures from the database', () => {
  // name, total, per school, cans in total, cans that sink. Worked out with SQL on the sample database.
  const expected = [
    ['Gorilla', 18816, 6272, 19, 13],
    ['Reign', 18270, 9135, 18, 9],
    ['Ghost', 18205, 9103, 18, 9],
    ['Prime', 17380, 8690, 17, 8],
    ['Celsius', 16300, 8150, 16, 8],
    ['Nocco', 6768, 6768, 7, 0],
  ];
  assert.deepEqual(
    drinks.map((d) => [d.name, d.total, d.perSchool, d.cans, d.sinks]),
    expected,
  );
});

test('every column height in the page has its CSS rule', () => {
  const html = read(plain, 'index.html');
  for (const name of ['cans', 'sinks']) {
    const values = [...html.matchAll(new RegExp(`data-${name}="(\\d+)"`, 'g'))].map((m) => m[1]);
    assert.equal(values.length, 6);
    for (const value of values) assert.match(css, new RegExp(`\\[data-${name}=["']?${value}["']?\\][^}]*--${name}:\\s*${value}`));
  }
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
    'Sample data from my vending machine project. 1 can = 1,000 CZK, rounded.',
    'Optimizer tab with a sample portfolio, not my account.',
    'It has four screens: catalogue, event detail, checkout and sign-up.',
    'Mock data',
  ]) {
    assert.ok(text.includes(words), words);
  }
});

test('the dashboard lists its six tabs in order', () => {
  const tabs = [...read(plain, 'index.html').matchAll(/<dt[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(tabs, [
    'Overview',
    'Positions and signals',
    'Orders and history',
    'Plays and research',
    'Optimizer',
    'Risk',
  ]);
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
