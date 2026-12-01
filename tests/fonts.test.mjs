// The self-hosted font subsets (scripts/subset-fonts.py, src/styles/fonts.css): they exist, are small,
// are the files the pages preload, and cover every character the built pages show.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const css = fs.readFileSync('src/styles/fonts.css', 'utf8');
const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body]) => ({
  family: body.match(/font-family:\s*'([^']+)'/)[1],
  file: body.match(/url\('\.\.\/assets\/fonts\/([^']+)'\)/)[1],
  ranges: body.match(/unicode-range:\s*([^;]+);/)[1].split(',').map((r) => {
    const [a, b = a] = r.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b, 16)];
  }),
}));

// Pure: is a code point inside a list of [from, to] ranges?
export const covered = (cp, ranges) => ranges.some(([a, b]) => cp >= a && cp <= b);

test('covered() reads unicode ranges', () => {
  const r = [[0x20, 0x7e], [0x141, 0x142]];
  assert.equal(covered('A'.codePointAt(0), r), true);
  assert.equal(covered('ł'.codePointAt(0), r), true);
  assert.equal(covered('ŋ'.codePointAt(0), r), false);
});

test('every @font-face file exists, is WOFF2, and the subsets stay small', () => {
  assert.ok(faces.length >= 4, `${faces.length} faces`);
  let total = 0;
  for (const f of faces) {
    const buf = fs.readFileSync(path.join('src/assets/fonts', f.file));
    assert.equal(buf.subarray(0, 4).toString('latin1'), 'wOF2', f.file);
    assert.ok(buf.length < 80 * 1024, `${f.file}: ${buf.length} bytes`);
    total += buf.length;
  }
  assert.ok(total < 260 * 1024, `all faces ${total} bytes`);
});

test('fonts are not preloaded (they would race the LCP photograph) and the built faces are the subsets', () => {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /as="font"/);
  const built = fs.readdirSync(path.join(DIST, '_astro')).filter((f) => /^(tiktok-sans|newsreader)-.*\.woff2$/.test(f));
  assert.deepEqual(built.map((f) => f.replace(/\.[\w-]+\.woff2$/, '')).sort(), faces.map((f) => f.file.replace('.woff2', '')).sort());
  for (const f of built) assert.ok(fs.statSync(path.join(DIST, '_astro', f)).size < 64 * 1024, f);
});

// Visible text of a built page: tags, scripts, styles and entities out. Code blocks use JetBrains Mono.
const text = (html) => html
  .replace(/<(script|style|pre|code)[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&[a-z]+;/g, ' ');
const EMOJI = /\p{Extended_Pictographic}|\uFE0F|\u200D/u; // drawn by the system emoji face, by design

test('the subsets cover every character on every built page', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const ranges = { 'TikTok Sans Variable': [], 'Newsreader Variable': [] };
  for (const f of faces) ranges[f.family].push(...f.ranges);
  const missing = new Map();
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    for (const ch of new Set(text(fs.readFileSync(file, 'utf8')))) {
      const cp = ch.codePointAt(0);
      if (cp < 0x20 || EMOJI.test(ch)) continue;
      for (const [family, r] of Object.entries(ranges)) if (!covered(cp, r)) missing.set(`${family} U+${cp.toString(16).toUpperCase()} ${ch}`, path.relative(DIST, file));
    }
  }
  assert.deepEqual([...missing], []);
});
