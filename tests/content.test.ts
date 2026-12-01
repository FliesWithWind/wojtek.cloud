import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'astro/zod';
import { entrySchema, originLabel } from '../src/content/schema.ts';

// In the build image() resolves a file; here any string stands in for the path.
const schema = entrySchema(() => z.string());
const base = { title: 'From LinkedIn', date: '2026-11-11', excerpt: 'A short summary.' };

test('minimal post: no cover image, no originalUrl', () => {
  const r = schema.safeParse(base);
  assert.ok(r.success);
  assert.equal(r.data.feature, undefined);
  assert.equal(r.data.originalUrl, undefined);
  assert.deepEqual(r.data.tags, []);
  assert.equal(r.data.draft, false);
});

test('LinkedIn post with cover image and originalUrl', () => {
  const r = schema.safeParse({
    ...base,
    feature: './cover.jpg',
    featureAlt: 'A sailing ship at dusk',
    originalUrl: 'https://www.linkedin.com/posts/wojciech-zydecki_example-activity-1',
  });
  assert.ok(r.success, JSON.stringify(r.error?.issues));
  assert.equal(originLabel(r.data.originalUrl!), 'LinkedIn');
});

test('rejects a non-https or malformed originalUrl', () => {
  for (const bad of ['http://www.linkedin.com/posts/x', 'linkedin.com/posts/x', 'not a url'])
    assert.equal(schema.safeParse({ ...base, originalUrl: bad }).success, false, bad);
});

test('a cover image needs alt text', () => {
  assert.equal(schema.safeParse({ ...base, feature: './cover.jpg' }).success, false);
});

test('originLabel names other hosts by hostname', () => {
  assert.equal(originLabel('https://dev.to/wojtek/post'), 'dev.to');
  assert.equal(originLabel('https://pl.linkedin.com/pulse/x'), 'LinkedIn');
});

test('no [OWNER: ...] placeholder survives in a published post', () => {
  const dir = path.resolve('src/content/posts');
  for (const slug of fs.readdirSync(dir)) {
    const md = fs.readFileSync(path.join(dir, slug, 'index.md'), 'utf8');
    const isDraft = /^draft:\s*true\s*$/m.test(md.split(/^---\s*$/m)[1] ?? '');
    if (!isDraft) assert.doesNotMatch(md, /\[OWNER:/, `${slug} is published but still has [OWNER: ...] gaps`);
  }
});
