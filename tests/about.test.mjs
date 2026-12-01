// The About page (owner-approved rewrite, Nov 2026) and the site-v1 branch rules: the Kiro/Qwen post is not on this branch,
// the AWS certificate is marked expired everywhere, and the field-report link lands on the HurricaneOS section.
// Needs a build (dist/).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';

const DIST = path.resolve('dist');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const page = (p) => fs.readFileSync(path.join(DIST, p, 'index.html'), 'utf8');
const text = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').replace(/ ([:.,)])/g, '$1').trim();
const about = page('about');
// The part of the About page between one h2 and the next.
const section = (title) => about.match(new RegExp(`<h2 id="[^"]*">${title}</h2>([\\s\\S]*?)(?=<h2 |<a class="about-voyage"|<section class="about-hello")`))?.[1] ?? '';

test('the Kiro/Qwen post is not on this branch: no source, no page, no sitemap or feed entry, no link', () => {
  const slug = 'local-qwen-as-the-implementation-model';
  assert.ok(!fs.existsSync(`src/content/posts/${slug}`), 'source folder is gone');
  assert.ok(!fs.existsSync(path.join(DIST, slug)), 'no built page');
  for (const f of walk(DIST).filter((f) => /\.(html|xml|txt)$/.test(f))) assert.ok(!fs.readFileSync(f, 'utf8').includes(slug), `${path.relative(DIST, f)} mentions it`);
});

test('About: h1, then one portrait (the hero photo at the wheel, credited) beside a tag row of facts (work first, then life); no doodle banner', () => {
  assert.equal((about.match(/<h1\b/g) || []).length, 1);
  assert.doesNotMatch(about, /Hand-drawn doodles|holding a trophy/);
  assert.equal((about.match(/<figure class="photo about-portrait"/g) || []).length, 1, 'one portrait');
  assert.match(about, /<figure class="photo about-portrait"[\s\S]*?alt="Wojciech at the wheel of a sailing ship at sea"[\s\S]*?Anna Samuła/);
  const facts = [...about.matchAll(/<li class="(work|life)">([^<]*)<\/li>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(facts, [
    ['work', 'Cloud and IoT expert'],
    ['work', 'Runs Global Storm and Neritic AI'],
    ['work', '2nd officer, STS Fryderyk Chopin'],
    ['work', 'AWS Certified AI Practitioner'],
    ['life', 'Serverless fan'],
    ['life', 'Gamer'],
    ['life', 'Foodie'],
  ]);
  assert.ok(about.indexOf('class="about-intro"') < about.indexOf('If you work with Global Storm'), 'the intro comes before the first section');
});

test('About: sections in order, ending with Say hello (LinkedIn + CV)', () => {
  const h2 = [...about.matchAll(/<h2 id="[^"]*">([^<]*)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(h2, ['If you work with Global Storm', 'If you are hiring', 'If you read the posts', 'At sea', 'Away from work', 'Say hello']);
  const hello = about.match(/<section class="about-hello"[\s\S]*?<\/section>/)[0];
  assert.match(hello, /<a class="button button-large" href="https:\/\/www\.linkedin\.com\/in\/wojciech-zydecki\/"[^>]*>LinkedIn<\/a>/);
  assert.match(hello, /<a class="button button-large" href="\/cv\.pdf" download[^>]*>Download the CV<\/a>/);
  assert.ok(about.indexOf('about-hello') > about.indexOf('Away from work'), 'Say hello is last');
});

test('About: Global Storm builds two products, one short line each; Neritic AI links to neritic.ai; the EU-vendor facts stay', () => {
  const s = section('If you work with Global Storm');
  assert.match(text(s), /Global Storm builds two products:/);
  const items = [...s.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]));
  assert.equal(items.length, 2);
  assert.match(items[0], /^HurricaneOS: a fully operated edge OS for x86 and ARM fleets\./);
  assert.match(items[1], /^Neritic AI: machine-health monitoring that learns each machine['’]s normal from its own data and flags drift early \(live on STS Kapitan Głowacki: CAN, vibration, NMEA\)\.$/);
  assert.match(s, /<a href="https:\/\/neritic\.ai">Neritic AI<\/a>/);
  assert.match(text(s), /EU vendor, built and operated from Poland/);
  assert.match(s, /<a href="https:\/\/globalstorm\.cloud">globalstorm\.cloud<\/a>/);
});

test('About: "If you are hiring" is four short bullets plus a Download the CV button, and no repeated hands-on line', () => {
  const s = section('If you are hiring');
  const items = [...s.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]));
  assert.equal(items.length, 4);
  assert.deepEqual(items.map((i) => i.split(':')[0]), ['Experience', 'Cloud and AWS', 'International', 'Problem first']);
  assert.match(items[0], /three years in IoT.*more than seven years of professional experience in banking, industrial, telecom and protocol work/);
  assert.match(items[2], /Berlin, South Korea, Gran Canaria/);
  assert.match(s, /<a class="button" href="\/cv\.pdf" download>Download the CV<\/a>/);
  assert.doesNotMatch(text(s), /hands-on/);
  assert.equal((text(about).match(/hands-on/g) || []).length, 1, 'said once, in the Global Storm section');
});

test('About: At sea says five months and 9,850 nautical miles; Away from work is unchanged', () => {
  assert.match(text(section('At sea')), /for five months as a volunteer teacher in the Blue School, teaching maths, IT and physics to middle and high school students\. In that time we sailed 9,850 nautical miles, and I wrote up the route and the photos\./);
  assert.match(section('At sea'), /<a href="\/blue-school-voyage\/">the route and the photos<\/a>/);
  assert.match(about, /<a class="about-voyage" href="\/blue-school-voyage\/">[\s\S]*?<img[^>]+alt="STS Fryderyk Chopin heeling/, 'a card for the voyage post, with its cover photo');
  assert.equal(text(section('Away from work')), 'I spend my free time with friends, learning new things, playing video games and working on private projects. Since 2012 I have helped count the funds raised for the Great Orchestra of Christmas Charity.');
});

test('the AWS Solutions Architect certificate is marked (expired 2025) on About, the CV, the PDF and the home bio', () => {
  const pdf = spawnSync('pdftotext', [path.join(DIST, 'cv.pdf'), '-']);
  const places = { about: text(about), cv: text(page('cv')), home: text(page('.')), ...(pdf.status === 0 ? { 'cv.pdf': pdf.stdout.toString().replace(/\s+/g, ' ') } : {}) };
  for (const [name, t] of Object.entries(places)) {
    assert.match(t, /Solutions Architect – Associate/, `${name} mentions the certificate`);
    // every mention is followed by (expired 2025), straight away or after the word "certification"
    assert.doesNotMatch(t, /Solutions Architect – Associate(?! certification \(expired 2025\)| \(expired 2025\))/, `${name}: unmarked mention`);
  }
});

test('the field report link goes straight to the HurricaneOS section on the home page, and that anchor exists', () => {
  const link = about.match(/<a href="([^"]*)">field report<\/a>/)?.[1];
  assert.equal(link, '/#hurricaneos');
  assert.match(page('.'), /<section class="h-hurricane wrap" id="hurricaneos"/);
});

let srv, browser;
before(async () => { srv = await serve(DIST); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.close(); });

for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
  test(`About layout at ${w}px: title, portrait, tags and text share one left edge; nothing overflows`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(srv.url + '/about/', { waitUntil: 'load' });
    const g = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const prose = r('.article-about .prose');
      return {
        left: { title: r('.article-title').left, portrait: r('.about-portrait').left, prose: prose.left, hello: r('.about-hello').left },
        scrollW: document.documentElement.scrollWidth,
        tags: [...document.querySelectorAll('.about-facts li')].map((li) => { const b = li.getBoundingClientRect(); return { right: b.right, left: b.left, text: li.textContent, h: b.height }; }),
        container: r('.about-facts').right,
        portraitSide: r('.about-portrait').right <= r('.about-facts').left + 1,
        portraitTop: r('.about-portrait').top, factsTop: r('.about-facts').top, factsBottom: r('.about-facts').bottom,
        vw: innerWidth,
      };
    });
    for (const [k, v] of Object.entries(g.left)) assert.ok(Math.abs(v - g.left.prose) <= 2, `${k} left ${v} vs text column ${g.left.prose}`);
    assert.ok(g.scrollW <= g.vw, `no sideways scroll (${g.scrollW} > ${g.vw})`);
    for (const t of g.tags) assert.ok(t.right <= g.container + 1, `tag "${t.text}" stays inside the row`);
    if (w >= 640) assert.ok(g.portraitSide && Math.abs(g.portraitTop - g.factsTop) <= 2, 'the portrait sits beside the tag row');
    else assert.ok(g.factsTop >= g.portraitTop, 'on a phone the tags follow the portrait');
    await ctx.close();
  });
}
