// The Blue School voyage post: a draft with photos and route maps. Checks the source folder; the draft-left-out-of-build
// check also needs a build (dist/), like tests/site.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SLUG = 'blue-school-voyage';
const DIR = path.resolve('src/content/posts', SLUG);
const DIST = path.resolve('dist');
const md = fs.readFileSync(path.join(DIR, 'index.md'), 'utf8');
const [, front, body] = md.split(/^---\s*$/m);
const files = fs.readdirSync(DIR);
const photos = files.filter((f) => /\.jpe?g$/i.test(f));
const maps = files.filter((f) => /^route-.*\.svg$/.test(f));
// ![alt](./file) in the body, plus the cover image from the frontmatter.
const inBody = [...body.matchAll(/!\[([^\]]*)\]\(\.\/([^)]+)\)/g)].map((m) => ({ alt: m[1], file: m[2] }));
const cover = front.match(/^feature:\s*"\.\/([^"]+)"/m)?.[1];
const coverAlt = front.match(/^featureAlt:\s*"([^"]+)"/m)?.[1];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test('the voyage post is published, with no [OWNER: ...] gaps left', () => {
  assert.match(front, /^draft:\s*false\s*$/m);
  assert.doesNotMatch(md, /\[OWNER:/);
});

test('the post is built and listed in the sitemap and the feed', { skip: !fs.existsSync(DIST) && 'needs `npm run build`' }, () => {
  assert.ok(fs.existsSync(path.join(DIST, SLUG, 'index.html')), `/${SLUG}/ is built`);
  const sitemap = walk(DIST).filter((f) => /sitemap.*\.xml$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('');
  assert.ok(sitemap.includes(`/${SLUG}/`), 'in the sitemap');
  assert.ok(fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8').includes(`/${SLUG}/`), 'in the feed');
});

test('every image in the post has alt text that describes it', () => {
  assert.ok(inBody.length >= 10, `expected at least 10 images, got ${inBody.length}`);
  for (const { alt, file } of inBody) assert.ok(alt.trim().length >= 20, `alt text for ${file} is too short: "${alt}"`);
  assert.ok(coverAlt && coverAlt.length >= 20, 'the cover image needs alt text');
});

test('every image the post uses exists, and no image in the folder is left unused', () => {
  const used = new Set([...inBody.map((i) => i.file), cover]);
  for (const f of used) assert.ok(files.includes(f), `${f} is referenced but missing`);
  for (const f of [...photos, ...maps]) assert.ok(used.has(f), `${f} is in the folder but not used in the post`);
});

test('photos carry no EXIF, XMP or GPS', () => {
  assert.ok(photos.length >= 10);
  for (const f of photos) {
    const buf = fs.readFileSync(path.join(DIR, f));
    const s = buf.toString('latin1');
    assert.ok(!s.includes('Exif\0\0'), `${f} has an EXIF block`);
    assert.ok(!s.includes('http://ns.adobe.com/xap'), `${f} has XMP`);
    assert.ok(!s.includes('GPSLatitude'), `${f} has GPS`);
  }
});

test('route maps exist, are referenced, and are text-only SVG (no third-party embeds, scripts or images)', () => {
  assert.ok(maps.includes('route-overview.svg'));
  for (const f of maps) {
    assert.ok(inBody.some((i) => i.file === f), `${f} is not referenced by the post`);
    const svg = fs.readFileSync(path.join(DIR, f), 'utf8');
    assert.match(svg, /<title id="t">.+<\/title>/, `${f} needs a title`);
    assert.match(svg, /<desc id="d">.{80,}<\/desc>/, `${f} needs a description`);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|<iframe|@import|on\w+=/i, `${f} pulls in something it should not`);
    assert.deepEqual([...svg.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#')), [], `${f} has a non-local href`);
    assert.deepEqual([...svg.matchAll(/url\(([^)]{0,30})/g)].map((m) => m[1]).filter((u) => !/^#|^data:font\/woff2;base64,/.test(u)), [], `${f} has an external url()`);
    assert.deepEqual([...svg.matchAll(/https?:\/\/[^"'\s)<]+/g)].map((m) => m[0]), ['http://www.w3.org/2000/svg'], `${f} mentions another URL`);
  }
});

test('a route map is a map: land, a route and the stops', () => {
  const svg = fs.readFileSync(path.join(DIR, 'route-caribbean.svg'), 'utf8');
  assert.match(svg, /<path id="land" class="land" d="M/);
  assert.match(svg, /<polyline class="route"/);
  assert.equal([...svg.matchAll(/<g class="port">/g)].length, 13, 'Barbados (12) to Dominica (24) are the 13 numbered stops in the Caribbean map');
});

// ---- the nautical-chart furniture --------------------------------------------------------------------------------
const svgOf = (n) => fs.readFileSync(path.join(DIR, `route-${n}.svg`), 'utf8');
const portList = [...body.matchAll(/^(\d+)\. ([^(\[\n]+?)(?: \(| \[|$)/gm)].map((m) => ({ n: Number(m[1]), name: m[2].trim() }));

test('every map has a graticule with degree labels, a compass rose, a scale bar in nautical miles and a legend', () => {
  for (const n of ['overview', 'europe', 'atlantic', 'caribbean']) {
    const svg = svgOf(n);
    const grat = svg.match(/<path class="grat" d="([^"]+)"/)?.[1] ?? '';
    assert.ok((grat.match(/V/g) ?? []).length >= 3 && (grat.match(/H/g) ?? []).length >= 3, `${n}: graticule needs meridians and parallels`);
    assert.ok([...svg.matchAll(/class="dl"[^>]*>\d+(?:\.\d+)?°[NSEW]?</g)].length >= 12, `${n}: degree labels on the frame`);
    assert.match(svg, /<g id="compass">[\s\S]*?>N<\/text>/, `${n}: compass rose with N`);
    const scale = svg.match(/<g id="scale"[\s\S]*?<\/g>/)?.[0] ?? '';
    assert.ok((scale.match(/<rect /g) ?? []).length >= 2 && /\d+ nm</.test(scale) && /Nautical miles, at \d+°[NS]/.test(scale), `${n}: scale bar in nautical miles`);
    assert.match(svg, /<g id="legend"[\s\S]*Track between ports/, `${n}: legend`);
    assert.match(svg, /<use href="#land" class="halo2"\/>/, `${n}: coastal halo`);
  }
  assert.match(svgOf('overview'), /<use href="#ship"/);
  assert.match(svgOf('europe'), /<use href="#ship"/);
});

test('every port has its label and its number on the detail maps, in the order of the list', () => {
  assert.equal(portList.length, 24);
  const expect = { europe: portList.slice(0, 10), atlantic: portList.slice(9, 12), caribbean: portList.slice(11) };
  for (const [n, ports] of Object.entries(expect)) {
    const svg = svgOf(n);
    const labels = [...svg.matchAll(/<text class="pl" data-port="([^"]+)"[^>]*>([^<]+)<\/text>/g)].map((m) => { assert.equal(m[1], m[2]); return m[1]; });
    const wanted = ports.map((p) => p.name).filter((x, i, a) => a.indexOf(x) === i);
    assert.deepEqual([...labels].sort(), [...wanted].sort(), `${n}: port labels`);
    const nums = [...svg.matchAll(/<g class="port"><circle class="pin"[^>]*\/><text class="num"[^>]*>(\d+)<\/text>/g)].map((m) => Number(m[1]));
    assert.deepEqual([...nums].sort((a, b) => a - b), ports.map((p) => p.n).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a - b), `${n}: numbered markers`);
  }
  const ov = [...svgOf('overview').matchAll(/data-port="([^"]+)"/g)].map((m) => m[1]);
  for (const name of ['Ostende', 'Gibraltar', 'Las Palmas', 'Mindelo', 'Fernando de Noronha', 'Barbados']) assert.ok(ov.includes(name), `overview label ${name}`);
});

// WCAG contrast of the chart's own text and track colours on the sheet (the chart is one sheet for both site modes).
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test('chart text and track colours are readable on the chart sheet (WCAG 4.5:1 text, 3:1 line)', () => {
  const css = svgOf('overview').match(/<style>([\s\S]*?)<\/style>/)[1];
  const fill = (cls, prop = 'fill') => css.match(new RegExp(`\\.${cls}\\{[^}]*?${prop}:(#[0-9a-f]{6})`, 'i'))?.[1];
  const ink = css.match(/text\{[^}]*fill:(#[0-9a-f]{6})/i)[1];
  const [paper, sea, land, brass, ink2] = [fill('paper'), fill('sea'), fill('land'), fill('route', 'stroke'), fill('dl')];
  for (const [fg, bg, min, what] of [[ink, paper, 4.5, 'labels on paper'], [ink, sea, 4.5, 'labels on sea'], [ink, land, 4.5, 'labels on land'], [ink2, paper, 4.5, 'degree labels and legend'],
    [ink2, sea, 4.5, 'sea names'], [fill('num'), brass, 4.5, 'numbers on buoys'], [brass, sea, 3, 'track on sea'], [brass, land, 3, 'track on land']])
    assert.ok(ratio(fg, bg) >= min, `${what}: ${fg} on ${bg} is ${ratio(fg, bg).toFixed(2)}:1`);
});

test('the chart embeds its label font (an SVG shown as an image cannot use the page fonts)', () => {
  for (const n of ['overview', 'europe', 'atlantic', 'caribbean']) {
    const m = svgOf(n).match(/@font-face\{font-family:"Chart";src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/);
    assert.ok(m && Buffer.from(m[1], 'base64').subarray(0, 4).toString() === 'wOF2', `${n}: embedded woff2`);
    assert.ok(m[1].length < 30000, `${n}: font subset stays small`);
  }
});

test('the stops list matches the numbers on the maps', () => {
  const list = [...body.matchAll(/^(\d+)\. (.+)$/gm)].map((m) => Number(m[1]));
  assert.deepEqual(list, Array.from({ length: 24 }, (_, i) => i + 1));
});

test('no em dashes in the text (owner style guide)', () => {
  assert.ok(!md.includes('\u2014'));
});

// The dashed route must stay over water. Checked on the drawn SVG itself: every segment of the polyline is sampled every
// half pixel against the land path of the same file (even-odd). Land is allowed only within ~5 km of a port marker
// (`data-port-px` on the polyline is 5 km in px for that map).
function landRings(svg) {
  const d = svg.match(/<path id="land" class="land" d="([^"]+)"/)[1];
  return d.split('M').filter(Boolean).map((r) => {
    const n = r.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const pts = [];
    for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
}
function onLand(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
    for (let i = 0, j = r.pts.length - 1; i < r.pts.length; j = i++) {
      const [xi, yi] = r.pts[i], [xj, yj] = r.pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
function landHits(svg) {
  const rings = landRings(svg);
  const portPx = Number(svg.match(/data-port-px="([\d.]+)"/)[1]);
  const pins = [...svg.split('<g id="scale"')[0].matchAll(/<circle class="(?:pin|dot)" cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const pts = svg.match(/<polyline class="route"[^>]* points="([^"]+)"/)[1].split(' ').map((p) => p.split(',').map(Number));
  const [w, h] = svg.match(/<clipPath id="clip"><rect width="(\d+)" height="(\d+)"/).slice(1).map(Number);
  const hits = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5));
    for (let t = 0; t <= n; t++) {
      const x = ax + ((bx - ax) * t) / n, y = ay + ((by - ay) * t) / n;
      if (x < 0 || x > w || y < 0 || y > h) continue; // only the visible part is drawn
      if (onLand(rings, x, y) && !pins.some(([px, py]) => Math.hypot(px - x, py - y) <= portPx)) hits.push([+x.toFixed(1), +y.toFixed(1)]);
    }
  }
  return hits;
}

test('no dashed leg crosses land (except within 5 km of a port) on any of the four maps', () => {
  assert.equal(maps.length, 4);
  for (const f of maps) assert.deepEqual(landHits(fs.readFileSync(path.join(DIR, f), 'utf8')).slice(0, 5), [], `${f}: route over land`);
});

test('the land check does catch a leg over land', () => {
  const svg = fs.readFileSync(path.join(DIR, 'route-europe.svg'), 'utf8');
  // Málaga (8) straight to Las Palmas (9) in the old drawing ran over Morocco: put the line straight between the two pins.
  const pin = (n) => svg.match(new RegExp(`<circle class="pin" cx="([\\d.]+)" cy="([\\d.]+)" r="\\d+"/><text[^>]*>${n}</text>`)).slice(1);
  const bad = svg.replace(/(<polyline class="route"[^>]* points=")[^"]+/, `$1${pin(8).join(',')} ${pin(9).join(',')}`);
  assert.ok(landHits(bad).length > 20, 'a straight Málaga to Las Palmas line must be flagged');
});

// The maps come from scripts/make-maps.py (Natural Earth coastlines, public domain). Regenerating must give the committed files.
import { spawnSync } from 'node:child_process';
import os from 'node:os';
const haveDeps = spawnSync('python3', ['-c', 'import numpy, PIL, fontTools, brotli']).status === 0;
test('the committed maps are what scripts/make-maps.py draws', { skip: !haveDeps && 'needs python3 with numpy, pillow, fonttools, brotli' }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maps-'));
  try {
    const r = spawnSync('python3', ['scripts/make-maps.py', tmp], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /route check ok/);
    for (const f of maps) assert.equal(fs.readFileSync(path.join(tmp, f), 'utf8'), fs.readFileSync(path.join(DIR, f), 'utf8'), `${f} differs from the generator output`);
  } finally { fs.rmSync(tmp, { recursive: true }); }
});
