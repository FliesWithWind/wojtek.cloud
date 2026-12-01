// Home page behaviour in a real browser (run `npm run build` first): hero layout, the gallery's
// buttons and keyboard, the watch board's day strip, and no sideways overflow.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';

let srv, browser;
before(async () => { srv = await serve(path.resolve('dist')); browser = await chromium.launch(); });
after(async () => { await browser?.close(); srv?.close(); });

async function open(ctxOptions = {}, url = '/') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...ctxOptions });
  const page = await ctx.newPage();
  await page.goto(srv.url + url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}

// Scroll position of the strip and the snap position of each photograph in it.
const stripState = (page) => page.evaluate(async () => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // let scroll events land
  const s = document.querySelector('[data-gallery-strip]');
  const first = s.children[0].offsetLeft;
  return {
    left: Math.round(s.scrollLeft),
    max: s.scrollWidth - s.clientWidth,
    stops: [...s.children].map((li) => Math.round(Math.min(s.scrollWidth - s.clientWidth, li.offsetLeft - first))),
    prev: document.querySelector('[data-gallery-prev]').disabled,
    next: document.querySelector('[data-gallery-next]').disabled,
  };
});
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 2, `${msg}: ${a} vs ${b}`);

const NARROW = { viewport: { width: 1100, height: 900 } }; // the three gallery photographs fit in 1440, so the strip scrolls only below that

test('gallery: previous/next buttons move one photograph and disable at the ends', async () => {
  const { ctx, page } = await open(NARROW);
  assert.equal(await page.locator('[data-gallery-controls]').isVisible(), true, 'controls shown when the strip overflows');
  let s = await stripState(page);
  assert.ok(s.max > 0, 'strip overflows at 1100');
  assert.deepEqual([s.left, s.prev, s.next], [0, true, false], 'starts at the first photograph');
  await page.click('[data-gallery-next]');
  s = await stripState(page);
  near(s.left, s.stops[1], 'next -> second photograph');
  assert.equal(s.prev, false, 'previous enabled after moving');
  await page.click('[data-gallery-prev]');
  s = await stripState(page);
  near(s.left, 0, 'previous -> back to the first');
  assert.equal(s.prev, true);
  for (let i = 0; i < s.stops.length + 2; i++) if (!(await stripState(page)).next) await page.click('[data-gallery-next]');
  s = await stripState(page);
  near(s.left, s.max, 'clicking next repeatedly reaches the end');
  assert.equal(s.next, true, 'next disabled at the end');
  await ctx.close();
});

test('gallery: arrow keys, Home and End move the focused strip; other keys are left alone', async () => {
  const { ctx, page } = await open(NARROW);
  await page.focus('[data-gallery-strip]');
  await page.keyboard.press('ArrowRight');
  let s = await stripState(page);
  near(s.left, s.stops[1], 'ArrowRight');
  await page.keyboard.press('ArrowRight');
  s = await stripState(page);
  near(s.left, Math.min(s.stops[2], s.max), 'ArrowRight again (the last stops clamp to the end of a short strip)');
  const before = s.left;
  await page.keyboard.press('ArrowLeft');
  s = await stripState(page);
  assert.ok(s.left < before - 2 && s.stops.some((stop) => Math.abs(stop - s.left) <= 2), `ArrowLeft moves back to a photograph's stop (${before} -> ${s.left})`);
  await page.keyboard.press('End');
  s = await stripState(page);
  near(s.left, s.max, 'End');
  assert.equal(s.next, true);
  await page.keyboard.press('Home');
  s = await stripState(page);
  near(s.left, 0, 'Home');
  assert.equal(s.prev, true);
  const y = await page.evaluate(() => scrollY);
  await page.keyboard.press('ArrowDown'); // not ours: the page may scroll, the strip must not move
  near((await stripState(page)).left, 0, 'ArrowDown leaves the strip');
  assert.ok((await page.evaluate(() => scrollY)) >= y);
  await ctx.close();
});

test('gallery: with motion allowed the buttons scroll smoothly to the same stop', async () => {
  const { ctx, page } = await open({ ...NARROW, reducedMotion: 'no-preference' });
  await page.click('[data-gallery-next]');
  await page.waitForFunction(() => { const s = document.querySelector('[data-gallery-strip]'); return s.scrollLeft > 0; });
  await page.waitForTimeout(900);
  const s = await stripState(page);
  near(s.left, s.stops[1], 'smooth next settles on the second photograph');
  await ctx.close();
});

test('gallery: without script the strip still scrolls and the buttons stay hidden', async () => {
  const { ctx, page } = await open({ javaScriptEnabled: false });
  assert.equal(await page.locator('[data-gallery-controls]').isVisible(), false);
  assert.equal(await page.locator('[data-gallery-strip]').getAttribute('tabindex'), '0', 'keyboard-scrollable natively');
  await ctx.close();
});

test('watch board: the current watch is lit and the mark sits at the Warsaw minute', async () => {
  // 13:30 Warsaw time (CET, UTC+1 in January) is the 1st watch's day span, 12:00-16:00.
  const { ctx, page } = await open({ timezoneId: 'UTC' });
  await page.clock.setFixedTime(new Date('2026-01-15T12:30:00Z'));
  await page.reload({ waitUntil: 'load' });
  const r = await page.evaluate(() => {
    const day = document.querySelector('.watch-day').getBoundingClientRect();
    const mark = document.querySelector('[data-watch-mark]');
    const m = mark.getBoundingClientRect();
    return {
      now: [...document.querySelectorAll('[data-watch-seg][data-current="now"]')].map((e) => e.dataset.watchSeg),
      later: [...document.querySelectorAll('[data-watch-seg][data-current="later"]')].map((e) => e.dataset.watchSeg),
      line: document.querySelector('[data-watch-line]').textContent,
      label: mark.textContent, hidden: mark.hidden, at: (m.left + m.width / 2 - day.left) / day.width,
      row: document.querySelector('tr[data-current]')?.dataset.watchRow,
    };
  });
  assert.deepEqual(r.now, ['12']);
  assert.deepEqual(r.later, ['0']);
  assert.equal(r.row, '0');
  assert.equal(r.label, '13:30');
  assert.equal(r.hidden, false);
  assert.ok(Math.abs(r.at - 810 / 1440) < 0.01, `mark at ${r.at}`);
  assert.match(r.line, /It is 13:30 in Warsaw\. Aboard, the 1st watch has the deck for another 2 h 30 min\./);
  await ctx.close();
});

test('hero: the frame holds the first screen and the name fits on two lines', async () => {
  for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await open({ viewport: vp });
    const r = await page.evaluate(() => {
      const f = document.querySelector('[data-hero-motion]').getBoundingClientRect();
      const name = document.querySelector('.h-name');
      const fs = parseFloat(getComputedStyle(name).fontSize);
      const cta = document.querySelector('.h-actions .button').getBoundingClientRect();
      return { area: (f.width * Math.min(f.bottom, innerHeight)) / (innerWidth * innerHeight), lines: Math.round(name.getBoundingClientRect().height / (fs * 0.9)),
        fits: name.scrollWidth <= name.clientWidth + 1, ctaBottom: cta.bottom, sw: document.documentElement.scrollWidth };
    });
    assert.equal(r.lines, 2, `${vp.width}: name on two lines`);
    assert.ok(r.fits, `${vp.width}: name inside its column`);
    assert.ok(r.area >= (vp.width < 900 ? 0.4 : 0.38), `${vp.width}: frame covers ${Math.round(r.area * 100)}% of the first screen`);
    if (vp.width >= 1024) assert.ok(r.ctaBottom <= vp.height, `${vp.width}: primary action on the first screen`);
    assert.equal(r.sw, vp.width, `${vp.width}: no sideways overflow`);
    await ctx.close();
  }
});

test('no sideways overflow on the main pages at 390 and 1440', async () => {
  for (const url of ['/', '/serverless-at-sea/', '/api-versioning-on-aws-api-gateway/', '/about/', '/cv/']) {
    for (const width of [390, 1440]) {
      const { ctx, page } = await open({ viewport: { width, height: 900 } }, url);
      // Clipped overflow still widens a full-page capture, so check every box, not only scrollWidth.
      const wide = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter((e) => !e.closest('[data-gallery-strip], pre, .prose table, .visually-hidden') && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .map((e) => `${e.tagName}.${e.className}`));
      assert.deepEqual(wide, [], `${url} at ${width}`);
      await ctx.close();
    }
  }
});

// A photograph is identified by the file stem of its built image (hashes and sizes dropped); the two hero
// crops are the at-the-helm photograph.
const ALIAS = { 'helm-wide': 'at-the-helm', 'helm-phone': 'at-the-helm' };
for (const scheme of ['light', 'dark']) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`home: no photograph is shown twice (${scheme}, ${viewport.width} px)`, async () => {
      const { ctx, page } = await open({ viewport, colorScheme: scheme });
      const ids = await page.evaluate(() => [...document.querySelectorAll('main img')]
        .filter((i) => i.checkVisibility())
        .map((i) => new URL(i.currentSrc || i.src).pathname.split('/').pop().split('.')[0]));
      await ctx.close();
      const named = ids.map((id) => ALIAS[id] ?? id);
      assert.ok(named.length >= 8, `found ${named.length} photographs: ${named}`);
      const dup = named.filter((id, n) => named.indexOf(id) !== n);
      assert.deepEqual(dup, [], `photographs shown twice: ${dup}`);
    });
  }
}
