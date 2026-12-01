// Checks over the built site in dist/ (run `npm run build` first).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST = path.resolve('dist');
const SITE = 'https://wojtek.cloud';
assert.ok(fs.existsSync(DIST), 'dist/ missing: run `npm run build` first');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html') && !f.endsWith(`rss${path.sep}index.html`));

// Resolve a site path the way GitHub Pages does: /x/ -> /x/index.html.
function existsOnSite(p) {
  const clean = decodeURIComponent(p.split('#')[0].split('?')[0]);
  const file = path.join(DIST, clean);
  if (!file.startsWith(DIST)) return false;
  if (clean.endsWith('/')) return fs.existsSync(path.join(file, 'index.html'));
  return fs.existsSync(file) && fs.statSync(file).isFile();
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

test('no broken internal links, images or assets', () => {
  const broken = [];
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    const refs = [
      ...[...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]),
      ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+/)[0])),
    ];
    for (let ref of refs) {
      if (ref.startsWith(SITE)) ref = ref.slice(SITE.length) || '/';
      if (!ref.startsWith('/') || ref.startsWith('//')) continue; // external, mailto:, #fragment
      if (!existsOnSite(ref)) broken.push(`${path.relative(DIST, f)} -> ${ref}`);
    }
  }
  assert.deepEqual(broken, []);
});

const POSTS = ['serverless-at-sea', 'api-versioning-on-aws-api-gateway', 'blue-school-voyage'];
const REDIRECTS = { '/coming-soon/': '/', '/tag/news/': '/', '/author/wojtek/': '/about/' };
const read = (p) => fs.readFileSync(path.join(DIST, p, 'index.html'), 'utf8');

test('old Ghost URLs still resolve: 2 posts, about, rss', () => {
  for (const p of [...POSTS.map((s) => `/${s}/`), '/about/', '/rss/']) {
    assert.ok(existsOnSite(p), p);
    if (p !== '/rss/') assert.doesNotMatch(read(p), /http-equiv="refresh"/, `${p} must be a real page`);
  }
});

test('removed URLs are static redirects (meta refresh + canonical)', () => {
  for (const [from, to] of Object.entries(REDIRECTS)) {
    assert.ok(existsOnSite(from), from);
    const html = read(from);
    assert.match(html, new RegExp(`<meta http-equiv="refresh" content="0;url=${to}"`), from);
    assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}${to}"`), from);
  }
});

test('Coming soon is gone from content, home, feed and sitemap', () => {
  assert.ok(!fs.existsSync('src/content/posts/coming-soon'));
  assert.doesNotMatch(fs.readFileSync(path.join(DIST, 'index.html'), 'utf8'), /Coming soon/);
  for (const f of ['rss.xml', 'rss/index.html', 'sitemap-0.xml'])
    assert.doesNotMatch(fs.readFileSync(path.join(DIST, f), 'utf8'), /coming-soon|tag\/news/, f);
});

test('internal links use trailing slashes (no redirect hops on Pages)', () => {
  const bad = [];
  for (const f of htmlFiles) {
    for (const [, ref] of fs.readFileSync(f, 'utf8').matchAll(/\shref="(\/[^"#?]*)"/g))
      if (!ref.endsWith('/') && !path.extname(ref)) bad.push(`${path.relative(DIST, f)} -> ${ref}`);
  }
  assert.deepEqual(bad, []);
});

test('/rss/ and /rss.xml are valid RSS with all posts', async () => {
  const page = await browser.newPage();
  for (const f of ['rss/index.html', 'rss.xml']) {
    const xml = fs.readFileSync(path.join(DIST, f), 'utf8');
    const r = await page.evaluate((x) => {
      const d = new DOMParser().parseFromString(x, 'application/xml');
      return { err: d.querySelector('parsererror')?.textContent ?? null, root: d.documentElement.nodeName,
        links: [...d.querySelectorAll('item > link')].map((l) => l.textContent) };
    }, xml);
    assert.equal(r.err, null, f);
    assert.equal(r.root, 'rss', f);
    assert.deepEqual([...r.links].sort(), POSTS.map((s) => `${SITE}/${s}/`).sort(), f);
  }
  await page.close();
});

test('/cv.pdf exists and is a 1-2 page PDF', () => {
  const pdf = fs.readFileSync(path.join(DIST, 'cv.pdf'));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.ok(pages >= 1 && pages <= 2, `${pages} pages`);
});

test('every page has title, description, canonical and Open Graph tags', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    if (/http-equiv="refresh"/.test(html)) continue; // redirect stub
    const rel = path.relative(DIST, f);
    if (rel === '404.html') { assert.match(html, /<meta name="robots" content="noindex"/); continue; }
    for (const re of [/<title>[^<]+<\/title>/, /<meta name="description" content="[^"]+"/, /<link rel="canonical" href="https:\/\/wojtek\.cloud\/[^"]*"/,
      /<meta property="og:title"/, /<meta property="og:image" content="https:\/\/wojtek\.cloud\//, /<html lang="en"/])
      assert.match(html, re, rel);
  }
});

test('every image has an alt attribute', () => {
  for (const f of htmlFiles)
    for (const [img] of fs.readFileSync(f, 'utf8').matchAll(/<img\b[^>]*>/g))
      assert.match(img, /\salt(="|[\s>])/, `${path.relative(DIST, f)}: ${img.slice(0, 80)}`); // bare alt = decorative
});

test('no third-party scripts, stylesheets or fonts', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(html, /<script[^>]+src="(https?:)?\/\//, path.relative(DIST, f));
    assert.doesNotMatch(html, /<link[^>]+rel="(stylesheet|preconnect|dns-prefetch)"[^>]+href="(https?:)?\/\//, path.relative(DIST, f));
  }
  for (const f of files.filter((x) => x.endsWith('.css')))
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /url\((["']?)(https?:)?\/\//, f);
});

test('no email or phone published on any page', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(html, /href="(mailto|tel):/, path.relative(DIST, f));
    assert.doesNotMatch(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''), /[\w.+-]+@[\w-]+\.(com|pl|cloud|net|org)\b/, path.relative(DIST, f));
  }
});

test('public build shows no TODO placeholder on any page or feed', () => {
  const bad = files.filter((f) => /\.(html|xml|txt)$/.test(f)).filter((f) => /TODO|class="todo"/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map((f) => path.relative(DIST, f)), []);
});

test('repo carries no design screenshots (they live in ../wojtek-mockups/)', () => {
  assert.ok(!fs.existsSync('docs/mockups'));
});

test('Pages basics: CNAME, robots, sitemap; no project-site path shadowed', () => {
  assert.equal(fs.readFileSync(path.join(DIST, 'CNAME'), 'utf8').trim(), 'wojtek.cloud');
  assert.match(fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/wojtek\.cloud\/sitemap-index\.xml/);
  assert.ok(fs.existsSync(path.join(DIST, 'sitemap-index.xml')));
  // flieswithwind.github.io/inkterface-screens/ is a separate project site; the user site must not own that path.
  assert.ok(!fs.existsSync(path.join(DIST, 'inkterface-screens')));
});

// Posts marked `draft: true` in their frontmatter must not reach the build: no page, no sitemap or feed entry, no tag page.
test('draft posts are left out of the build output', () => {
  const dir = path.resolve('src/content/posts');
  const drafts = fs.readdirSync(dir).filter((s) => /^draft:\s*true\s*$/m.test(fs.readFileSync(path.join(dir, s, 'index.md'), 'utf8').split(/^---\s*$/m)[1] ?? ''));
  for (const slug of drafts) {
    assert.equal(fs.existsSync(path.join(DIST, slug)), false, `/${slug}/ must not be built`);
    for (const f of files.filter((f) => /\.(html|xml|txt)$/.test(f)))
      assert.ok(!fs.readFileSync(f, 'utf8').includes(slug), `${path.relative(DIST, f)} mentions draft ${slug}`);
  }
});
