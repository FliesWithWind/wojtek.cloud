// Media checks: privacy (no EXIF/GPS in anything published), the hero video, and its motion rules.
// Needs a build (dist/). Video checks parse the containers directly, so no ffprobe is needed in CI.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';

const DIST = path.resolve('dist');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const IMG = /\.(jpe?g|png|webp|avif|gif)$/i;

// True when an image file carries an EXIF block (JPEG APP1, PNG eXIf, WebP EXIF chunk, AVIF/HEIF Exif item) or XMP.
function metadataIn(buf, file) {
  const found = [];
  if (/\.jpe?g$/i.test(file)) {
    for (let i = 2; i < buf.length - 4 && buf[i] === 0xff; ) {
      const marker = buf[i + 1];
      if (marker === 0xda) break; // start of scan: no more headers
      const len = buf.readUInt16BE(i + 2);
      const body = buf.subarray(i + 4, i + 2 + len);
      if (marker === 0xe1 && body.subarray(0, 6).toString('latin1') === 'Exif\0\0') found.push('EXIF');
      if (marker === 0xe1 && body.toString('latin1').startsWith('http://ns.adobe.com/xap/')) found.push('XMP');
      i += 2 + len;
    }
  } else {
    const s = buf.toString('latin1');
    if (/\.png$/i.test(file) && s.includes('eXIf')) found.push('EXIF');
    if (/\.webp$/i.test(file) && (s.includes('EXIF') || s.includes('XMP '))) found.push('EXIF/XMP');
    if (/\.avif$/i.test(file) && (s.includes('Exif') || s.includes('mime\0application/rdf+xml'))) found.push('EXIF/XMP');
  }
  if (buf.toString('latin1').includes('GPSLatitude')) found.push('GPS');
  return found;
}

// Optional local sanity check: set EXIF_SAMPLE to a photo that still has EXIF and GPS.
const ORIGINAL = process.env.EXIF_SAMPLE || '';

test('the EXIF detector really detects EXIF and GPS', { skip: !(ORIGINAL && fs.existsSync(ORIGINAL)) && 'set EXIF_SAMPLE to a photo with EXIF to run' }, () => {
  assert.ok(metadataIn(fs.readFileSync(ORIGINAL), ORIGINAL).includes('EXIF'));
});

test('no EXIF, XMP or GPS in any built image', () => {
  const bad = walk(DIST).filter((f) => IMG.test(f)).map((f) => [path.relative(DIST, f), metadataIn(fs.readFileSync(f), f)]).filter(([, m]) => m.length);
  assert.deepEqual(bad, []);
});

test('no EXIF, XMP or GPS in the source photos either', () => {
  const bad = walk('src').filter((f) => IMG.test(f)).map((f) => [f, metadataIn(fs.readFileSync(f), f)]).filter(([, m]) => m.length);
  assert.deepEqual(bad, []);
});

const MEDIA = ['public/media/heeling-deck.av1.webm', 'public/media/heeling-deck.mp4'];

test('hero video files exist, are published, and fit in 2 MB together', () => {
  let total = 0;
  for (const f of MEDIA) {
    assert.ok(fs.existsSync(f), f);
    assert.ok(fs.existsSync(path.join(DIST, 'media', path.basename(f))), `dist/media/${path.basename(f)}`);
    total += fs.statSync(f).size;
  }
  assert.ok(total < 2 * 1024 * 1024, `${(total / 1048576).toFixed(2)} MB`);
});

test('hero video has no audio stream and no location metadata', () => {
  const mp4 = fs.readFileSync(MEDIA[1]).toString('latin1');
  assert.ok(mp4.includes('hdlrvide') || /hdlr[\s\S]{8}vide/.test(mp4), 'mp4 has a video track');
  assert.doesNotMatch(mp4, /hdlr[\s\S]{8}soun/, 'mp4 has no sound handler');
  assert.ok(!mp4.includes('\u00a9xyz'), 'mp4 carries no ©xyz GPS atom');
  const webm = fs.readFileSync(MEDIA[0]).toString('latin1');
  assert.ok(webm.includes('V_AV1'), 'webm is AV1');
  assert.doesNotMatch(webm, /A_(OPUS|VORBIS|AAC|PCM)/, 'webm has no audio track');
});

let srv, browser;
before(async () => { srv = await serve(DIST); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.close(); });

test('hero markup: LCP image is the owner portrait, credit is visible, no video in the hero frame', () => {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  // Two shape-specific preloads matching the hero <source>s
  const preloads = [...html.matchAll(/<link rel="preload" as="image" type="image\/avif" media="([^"]+)" imagesrcset="([^"]+)"/g)];
  assert.equal(preloads.length, 2, 'phone and wide preloads');
  const sources = [...html.matchAll(/<source( media="[^"]+")? type="image\/avif" srcset="([^"]+)"/g)].map((m) => m[2]);
  for (const [, media, set] of preloads) assert.ok(sources.includes(set), `preload ${media} matches a hero <source>`);
  assert.notEqual(preloads[0][2], preloads[1][2], 'two different cuts');
  assert.match(html, /<img [^>]*fetchpriority="high"[^>]*>/);
  // The hero frame contains no <video> element — the deck loop moved to the deck band below
  const heroSectionEnd = html.indexOf('data-deck-band');
  assert.ok(heroSectionEnd > 0, 'deck band exists on the page');
  assert.doesNotMatch(html.slice(0, heroSectionEnd), /<video\b/, 'no <video> element in the hero section');
  // The photographer credit for the at-the-helm portrait is in the hero caption
  assert.match(html, /Anna\s+Samu[lł]a/, 'hero photo credit (Anna Samuła) is shown');
});

test('deck band markup: video is muted, looping and lazy, pause control exists', () => {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const video = html.match(/<video[^>]*data-deck-video[^>]*>/)?.[0];
  assert.ok(video, 'deck band video exists');
  for (const a of ['muted', 'loop', 'playsinline', 'preload="none"']) assert.ok(video.includes(a), a);
  assert.ok(!/\sautoplay/.test(video), 'no autoplay');
  assert.match(html, /data-deck-toggle/, 'pause control exists');
});

async function deckBand(ctxOptions, init) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...ctxOptions });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const fetched = [];
  page.on('request', (r) => { if (r.url().includes('/media/')) fetched.push(path.basename(new URL(r.url()).pathname)); });
  await page.goto(srv.url + '/', { waitUntil: 'load' });
  // Scroll the deck band into view to trigger the IntersectionObserver
  await page.evaluate(() => document.querySelector('[data-deck-band]')?.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(4500);
  const state = await page.evaluate(() => {
    const v = document.querySelector('[data-deck-video]');
    const fig = document.querySelector('[data-deck-band]');
    return { paused: v?.paused ?? true, playing: fig?.hasAttribute('data-playing') ?? false };
  });
  return { ctx, page, state: { ...state, fetched: [...new Set(fetched)] } };
}

test('deck band: AV1 loop plays when scrolled into view and pauses when scrolled away', async () => {
  const { ctx, page, state } = await deckBand({});
  assert.equal(state.paused, false);
  assert.deepEqual(state.fetched, ['heeling-deck.av1.webm'], 'only the AV1 file is downloaded');
  assert.ok(state.playing);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => document.querySelector('[data-deck-video]').paused), true, 'paused off screen');
  await ctx.close();
});

test('deck band: prefers-reduced-motion — still only, video never loads', async () => {
  const { ctx, state } = await deckBand({ reducedMotion: 'reduce' });
  assert.deepEqual(state, { paused: true, playing: false, fetched: [] });
  await ctx.close();
});

test('deck band: Save-Data — still only, video never loads', async () => {
  const { ctx, state } = await deckBand({}, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  assert.deepEqual(state, { paused: true, playing: false, fetched: [] });
  await ctx.close();
});

// The recording is portrait (Instagram-style). The deck band shows it in a frame with the file's own ratio, never
// stretched to a wide strip: the frame, the still and the video box all have the file's width / height (within 2%)
// at every width, the frame is inside the viewport, and nothing is cropped (object-fit cover on a same-ratio box).
const probe = (f) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', f]);
  return r.status === 0 ? r.stdout.toString().trim().split('x').map(Number) : null;
};
const clip = probe('public/media/heeling-deck.mp4');
const FILE_RATIO = clip ? clip[0] / clip[1] : 540 / 720; // 3:4 when ffprobe is missing (tests/photos.test.ts pins the files to 3:4)

for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
  for (const scheme of ['light', 'dark']) {
    test(`deck band shows the portrait clip at its true ratio at ${w}px, ${scheme}`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto(srv.url + '/', { waitUntil: 'load' });
      await page.evaluate(() => document.querySelector('[data-deck-band]').scrollIntoView({ behavior: 'instant' }));
      await page.waitForFunction(() => { const i = document.querySelector('[data-deck-frame] img'); return i.complete && i.naturalWidth > 0; }); // the still is lazy
      const g = await page.evaluate(() => {
        const box = (s) => { const el = document.querySelector(s); const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, fit: getComputedStyle(el).objectFit }; };
        const img = document.querySelector('[data-deck-frame] img');
        return { frame: box('[data-deck-frame]'), img: box('[data-deck-frame] img'), video: box('[data-deck-video]'), natural: img.naturalWidth / img.naturalHeight, vw: innerWidth, vh: innerHeight };
      });
      for (const k of ['frame', 'img', 'video']) {
        assert.ok(Math.abs(g[k].w / g[k].h / FILE_RATIO - 1) <= 0.02, `${k} box ${g[k].w}x${g[k].h} is not ${FILE_RATIO.toFixed(3)}`);
      }
      assert.ok(Math.abs(g.natural / FILE_RATIO - 1) <= 0.02, 'the still has the clip\'s ratio too, so the poster does not jump');
      assert.equal(g.img.fit, 'cover'); assert.equal(g.video.fit, 'cover');
      assert.ok(g.frame.x >= 0 && g.frame.x + g.frame.w <= g.vw + 1, 'frame inside the viewport width');
      assert.ok(g.frame.h <= g.vh * 0.82 + 1, `frame ${g.frame.h}px fits the screen height ${g.vh}`);
      assert.ok(g.frame.w >= Math.min(g.vw * 0.3, 300), `frame is not a thumbnail (${g.frame.w}px)`);
      await ctx.close();
    });
  }
}

// Layout: a portrait clip centred alone in a wide band looked wrong. From 1024px the video and its text share one row:
// title, date, copy and link are ONE group (no hole between them), centred against the video, copy at most ~42ch wide.
// Below 56rem the order is title + date, video, copy.
for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
  test(`deck band layout at ${w}px: ${w >= 1024 ? 'one text group beside the video' : 'title, video, copy stacked'}`, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(srv.url + '/', { waitUntil: 'load' });
    const g = await page.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x0: b.left, x1: b.right, y0: b.top + scrollY, y1: b.bottom + scrollY, w: b.width }; };
      const ps = [...document.querySelectorAll('.h-deck-body p')].map((p) => { const c = getComputedStyle(p); return p.getBoundingClientRect().width / parseFloat(c.fontSize); }); // em; 42ch is about 26em
      return { frame: r('[data-deck-frame]'), head: r('.h-deck-head'), body: r('.h-deck-body'), wrap: r('.h-deck'), h2: document.querySelectorAll('.h-deck h2').length, maxCh: Math.max(...ps) };
    });
    assert.equal(g.h2, 1, 'the title is the section heading');
    assert.ok(g.maxCh <= 42 * 0.65, `copy is at most ~42ch wide (${g.maxCh.toFixed(1)}em)`);
    if (w >= 1024) {
      assert.ok(g.body.x1 <= g.frame.x0 + 1 && g.head.x1 <= g.frame.x0 + 1, 'text is left of the video, not over it');
      const [top, bottom] = [g.head.y0, g.body.y1];
      assert.ok(top >= g.frame.y0 - 1 && bottom <= g.frame.y1 + 1, 'the text group sits within the video\'s height: one row');
      assert.ok(g.body.y0 - g.head.y1 <= 48, `no hole between title and copy (${(g.body.y0 - g.head.y1).toFixed(0)}px)`);
      const off = Math.abs((top + bottom) / 2 - (g.frame.y0 + g.frame.y1) / 2);
      assert.ok(off <= 24, `the text group is centred against the video (off by ${off.toFixed(0)}px)`);
      assert.ok(g.frame.w <= g.wrap.w * 0.45, 'the video takes about 5/12 of the row, not the whole band');
    } else {
      assert.ok(g.head.y1 <= g.frame.y0 + 1, 'title and date are above the video');
      assert.ok(g.body.y0 >= g.frame.y1 - 1, 'the copy is below the video');
    }
    await ctx.close();
  });
}

test('deck band: no dead pause button when motion is off (reduced motion) or without script', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(srv.url + '/', { waitUntil: 'load' });
  assert.equal(await page.locator('[data-deck-toggle]').isVisible(), false);
  await ctx.close();
  const noJs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const p2 = await noJs.newPage();
  await p2.goto(srv.url + '/', { waitUntil: 'load' });
  assert.equal(await p2.locator('[data-deck-toggle]').isVisible(), false);
  await noJs.close();
});
