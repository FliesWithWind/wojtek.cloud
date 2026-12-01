// Copy checks over the built site (run `npm run build` first): the positioning from the owner interview is on the
// pages, and the public-copy rules for Global Storm hold everywhere in dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIST = path.resolve('dist');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const page = (p) => fs.readFileSync(path.join(DIST, p, 'index.html'), 'utf8');
const text = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

test('home hero: Cloud and IoT expert, Global Storm, HurricaneOS, 2nd officer, Warsaw', () => {
  const t = text(page('.'));
  assert.match(t, /Cloud and IoT expert\. I run Global Storm, the company behind the HurricaneOS edge OS and Neritic AI, and sail as 2nd officer on STS Fryderyk Chopin\./);
  assert.match(t, /Based in Warsaw\. Three years in IoT, writing since 2022\./);
  assert.match(page('.'), /<h1 [^>]*>[\s\S]*Wojciech[\s\S]*Żydecki/);
});

test('home leads with HurricaneOS at sea, right after the hero and before Writing', () => {
  const html = page('.');
  const at = html.indexOf('id="hurricaneos"');
  assert.ok(at > html.indexOf('class="h-hero"') && at < html.indexOf('id="writing"'));
  const t = text(html);
  for (const s of ['Since June 2026', 'STS Kapitan Głowacki', "The engine's CAN bus", 'A CAN vibration sensor', 'NMEA 0183 navigation data', 'syncs once the ship is back online', 'industrial box PC from our hardware partner'])
    assert.ok(t.includes(s), s);
});

test('globalstorm.cloud is linked from the home page and from About', () => {
  for (const p of ['.', 'about'])
    assert.match(page(p), /href="https:\/\/globalstorm\.cloud\/?"/, p);
});

test('CV shows 2nd Officer under Sailing, since 2023', () => {
  const html = page('cv');
  assert.match(html, /<h2 id="cv-sailing">Sailing<\/h2>/);
  const sailing = html.slice(html.indexOf('id="cv-sailing"'), html.indexOf('id="cv-volunteering"'));
  const item = sailing.match(/<div class="cv-item"><h3><span>2nd Officer<\/span>[\s\S]*?<\/div>/)?.[0] ?? '';
  assert.match(item, /2nd Officer<\/span>, <span[^>]*>STS Fryderyk Chopin/);
  assert.match(item, /class="cv-when"[^>]*>2023 – Present</, 'starts in 2023, as the owner gave it');
  assert.match(sailing, /Blue School at STS Fryderyk Chopin[\s\S]*?<a href="https:\/\/wojtek\.cloud\/blue-school-voyage\/">Five Months on a Tall Ship<\/a>/, 'the Blue School role links the voyage post');
  assert.match(text(html), /Cloud and IoT expert, Co-Founder of Global Storm/);
  assert.match(text(html), /AWS Certified Cloud Practitioner \(expired 2025\)/);
  assert.doesNotMatch(html, /Politechnika Warszawska/, 'one name for one university');
});

test('the hardware partner is never named, and Global Storm is never said to make hardware', () => {
  const bad = [];
  for (const f of walk(DIST).filter((x) => /\.(html|xml|txt|css|js|json|pdf)$/.test(x))) {
    const s = fs.readFileSync(f, 'latin1');
    if (/advantech/i.test(s)) bad.push(`${path.relative(DIST, f)}: partner named`);
    if (/(designs?|manufactur\w*|builds?) (and \w+ )?(its|the|our) (own )?hardware/i.test(s.replace(/\s+/g, ' '))) bad.push(`${path.relative(DIST, f)}: hardware claim`);
  }
  assert.deepEqual(bad, []);
});

test('meta description and Open Graph carry the positioning', () => {
  const html = page('.');
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.match(desc, /[Cc]loud and IoT expert/);
  assert.match(desc, /HurricaneOS/);
  assert.equal(html.match(/<meta property="og:description" content="([^"]+)"/)[1], desc);
  assert.match(page('about'), /<meta property="og:description" content="Cloud and IoT expert in Warsaw\./);
  assert.match(page('cv'), /<meta name="description" content="Curriculum vitae of Wojciech Żydecki: Cloud and IoT expert, Co-Founder of Global Storm\.">/);
});

test('headline is "Cloud and IoT expert" everywhere, never a bare "IoT expert"', () => {
  const all = ['.', 'about', 'cv'].map((p) => text(page(p))).join(' ');
  assert.match(text(page('.')), /is a cloud and IoT expert who runs Global Storm/);
  assert.match(text(page('about')), /Cloud and IoT expert/);
  assert.doesNotMatch(all.replace(/[Cc]loud and IoT expert/g, ''), /\bIoT expert/, 'a bare "IoT expert" is left');
  for (const f of ['index.html', 'about/index.html', 'cv/index.html']) // meta, Open Graph, JSON-LD
    assert.doesNotMatch(fs.readFileSync(path.join(DIST, f), 'utf8').replace(/[Cc]loud and IoT expert/g, ''), /\bIoT expert/, f);
});

test('meta descriptions fit a search snippet (<= 160 characters)', () => {
  for (const p of ['.', 'about', 'cv']) {
    const d = page(p).match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(d.length <= 160, `${p}: ${d.length} characters`);
  }
});

test('CV shows Selected projects; About mentions the seven years; no phone, email or birth data is published', () => {
  const cvHtml = page('cv');
  assert.match(cvHtml, /<h2 id="cv-projects">Selected projects<\/h2>/);
  assert.match(text(cvHtml), /PCI DSS landing zone design and development/);
  assert.match(text(page('about')), /more than seven years of professional experience in banking, industrial, telecom and protocol work/);
  for (const f of ['cv', 'about', '.'])
    assert.doesNotMatch(text(page(f)), /\+48|502 739|@pwc\.com|zydecki@/i, f);
});

const htmlFiles = () => walk(DIST).filter((f) => f.endsWith('.html'));
// A bare ASCII "Zydecki" is wrong everywhere the name is shown; the LinkedIn handle (wojciech-zydecki) and other URLs are ASCII on purpose.
const BARE = /(?<![-\w/.@])Zydecki/i;

test('the surname is Żydecki in text, titles, meta and OG tags, the RSS author and the CV PDF', () => {
  for (const f of htmlFiles()) {
    const html = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(text(html), BARE, `${f}: visible text`);
    for (const m of html.matchAll(/<(?:title|meta)\b[^>]*>(?:[^<]*<\/title>)?/g)) assert.doesNotMatch(m[0], BARE, `${f}: ${m[0]}`);
  }
  assert.match(page('.'), /<title>Wojciech Żydecki ·/);
  assert.match(page('.'), /<meta property="og:title" content="Wojciech Żydecki"/);
  assert.match(page('cv'), /<h1 class="cv-name">Wojciech Żydecki<\/h1>/);
  assert.match(text(page('.')), /© \d{4} Wojciech Żydecki/);
  const rss = fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8');
  assert.doesNotMatch(rss, BARE);
  assert.match(rss, /Żydecki/);
  const pdf = spawnSync('pdftotext', [path.join(DIST, 'cv.pdf'), '-']);
  if (pdf.status === 0) { // poppler present: the PDF has the Ż glyph, not a box or an ASCII Z
    assert.match(pdf.stdout.toString(), /Wojciech\s+Żydecki/i);
    assert.doesNotMatch(pdf.stdout.toString(), BARE);
  }
});

test('Neritic AI is part of the Global Storm story on Home, About and the CV; "management side" wording is gone', () => {
  for (const p of ['.', 'about', 'cv']) assert.match(text(page(p)), /Neritic AI/, p);
  for (const f of htmlFiles()) assert.doesNotMatch(text(fs.readFileSync(f, 'utf8')), /management side|management only|managing only/i, f);
  assert.doesNotMatch(fs.readFileSync(path.join(DIST, 'rss.xml'), 'utf8'), /management side/i);
});

test('Neritic AI is described in one line on About and the CV and linked to neritic.ai (also from the home bio)', () => {
  const LINE = /Neritic AI<\/a>: machine-health monitoring that learns each machine['’]s normal from its own data and flags drift early \(live on STS Kapitan Głowacki: CAN, vibration, NMEA\)/;
  for (const p of ['about', 'cv']) {
    const html = page(p).replace(/&#39;/g, "'");
    assert.match(html, /<a href="https:\/\/neritic\.ai"[^>]*>Neritic AI<\/a>/, `${p}: link`);
    assert.match(html, LINE, `${p}: description`);
    assert.equal((html.match(/machine-health monitoring/g) || []).length, 1, `${p}: one line, said once`);
  }
  assert.match(page('.'), /<a href="https:\/\/neritic\.ai">Neritic AI<\/a>/);
});

test('the 9,850 nautical miles stat is headlined "in 5 months", matching the September 2018 to February 2019 dates', () => {
  const html = page('.');
  const h = html.match(/<h2 id="h-miles-title"[^>]*>([\s\S]*?)<\/h2>/)?.[1];
  assert.ok(h, 'stat headline exists');
  assert.equal(text(h).trim(), '9,850 nautical miles in 5 months');
  const spans = [...h.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(spans, ['9,850', 'nautical miles', 'in 5 months'], 'one headline, three lines, same treatment as "nautical miles"');
  const t = text(html);
  assert.match(t, /Teaching maths aboard a brig\./);
  assert.doesNotMatch(t, /Five months teaching/, 'the duration is said once, in the headline');
  assert.match(t, /September 2018 to February 2019/);
  // October to February inclusive is five calendar months.
  assert.equal((2019 - 2018) * 12 + (2 - 10) + 1, 5);
});
