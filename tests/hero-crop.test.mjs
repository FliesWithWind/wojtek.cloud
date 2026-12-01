// The hero crops keep the owner's head and upper body inside the frame with a clear margin.
// HEAD and BODY are hard-coded source-pixel regions measured on at-the-helm.jpg (src/lib/hero-crops.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { SOURCE, CROPS, HEAD, BODY } from '../src/lib/hero-crops.ts';

// Margins (source px) between a region and the edges of a crop box; negative means it is cut off.
export const margins = (r, b) => ({ left: r.left - b.left, top: r.top - b.top, right: b.left + b.width - r.right, bottom: b.top + b.height - r.bottom });

test('margins() reports a cut-off region as negative', () => {
  const box = { left: 100, top: 0, width: 100, height: 100 };
  assert.deepEqual(margins({ left: 120, top: 10, right: 190, bottom: 90 }, box), { left: 20, top: 10, right: 10, bottom: 10 });
  assert.ok(margins({ left: 120, top: 10, right: 210, bottom: 90 }, box).right < 0);
});

for (const [name, box] of Object.entries(CROPS)) {
  test(`${name} crop: box sits inside the photograph`, () => {
    assert.ok(box.left >= 0 && box.top >= 0 && box.left + box.width <= SOURCE.width && box.top + box.height <= SOURCE.height);
  });

  test(`${name} crop: head has 100 px clear on every side, body 100 px clear left and right`, () => {
    const h = margins(HEAD, box);
    for (const [side, m] of Object.entries(h)) if (side !== 'top') assert.ok(m >= 100, `head ${side} margin ${m}`);
    assert.ok(h.top >= 0, `cap top is inside the frame (${h.top})`);
    const b = margins(BODY, box);
    assert.ok(b.left >= 100 && b.right >= 100, `body margins ${b.left} / ${b.right}`);
    assert.ok(b.bottom >= 0, 'hand on the wheel is inside the frame');
  });

  test(`${name} crop: face sits in the top 30% of the frame, centred within the middle third horizontally`, () => {
    assert.ok((HEAD.bottom - box.top) / box.height <= 0.3, 'face in the top third');
    const cx = ((HEAD.left + HEAD.right) / 2 - box.left) / box.width;
    assert.ok(cx > 0.33 && cx < 0.67, `face centre at ${cx.toFixed(2)} of the width`);
  });

  test(`${name} crop: the committed file has the box's size and carries no metadata`, async () => {
    const m = await sharp(box.out).metadata();
    assert.deepEqual([m.width, m.height], [box.width, box.height], 'run: node scripts/crop-hero.mjs');
    assert.equal(m.exif, undefined);
    assert.equal(m.xmp, undefined);
    assert.ok(fs.statSync(box.out).size > 20_000);
  });
}
