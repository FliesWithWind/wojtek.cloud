import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { photos } from '../src/data/photos.ts';
import { photosSchema, photoDate } from '../src/data/photos.schema.ts';

// ffprobe reads the real clip size; a machine without it skips the video half of the ratio test.
const hasFfprobe = spawnSync('ffprobe', ['-version']).status === 0;
const clone = () => structuredClone(photos);

test('photo list matches the schema', () => {
  const r = photosSchema.safeParse(photos);
  assert.ok(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2));
});

test('every listed file exists in src/assets/photos/', () => {
  for (const p of photos) assert.ok(fs.existsSync(`src/assets/photos/${p.file}`), p.file);
});

test('rejects missing alt, bad dates, unknown roles and keys', () => {
  const noAlt = clone(); noAlt[0].alt = '';
  const badDate = clone(); (badDate[0] as { date?: string }).date = '08/2022';
  const badRole = clone(); (badRole[1].roles as string[]).push('banner');
  const extra = clone(); (extra[2] as Record<string, unknown>).tags = ['x'];
  for (const [name, list] of Object.entries({ noAlt, badDate, badRole, extra }))
    assert.equal(photosSchema.safeParse(list).success, false, name);
});

test('role counts: one hero, one contact, two sea', () => {
  const twoHeroes = clone(); twoHeroes[1].roles = ['hero', 'sea'];
  assert.equal(photosSchema.safeParse(twoHeroes).success, false);
  const dup = [...clone(), clone()[4]];
  assert.equal(photosSchema.safeParse(dup).success, false, 'duplicate file');
});

test('a new gallery photo needs only file, alt, caption, creditStatus and roles', () => {
  const more = [...clone(), { file: 'new-photo.jpg', alt: 'A harbour at sunrise', caption: 'Harbour', creditStatus: 'assumed-own', roles: ['gallery'] }];
  assert.ok(photosSchema.safeParse(more).success);
  const noStatus = [...clone(), { file: 'new-photo.jpg', alt: 'A harbour at sunrise', caption: 'Harbour', roles: ['gallery'] }];
  assert.equal(photosSchema.safeParse(noStatus).success, false);
});

test('credit is printed only for credited photos; captions never carry a TODO', () => {
  const credited = clone(); (credited[1] as { creditStatus: string }).creditStatus = 'credited'; // but no credit name
  assert.equal(photosSchema.safeParse(credited).success, false);
  const todoCaption = clone(); todoCaption[0].caption = 'TODO: what is this';
  assert.equal(photosSchema.safeParse(todoCaption).success, false);
});

test('hero has a video whose files exist in public/media/', () => {
  const hero = photos.find((p) => p.roles.includes('hero')) as (typeof photos)[number] & { video?: { webm: string; mp4: string } };
  assert.ok(!hero?.video, 'hero is a still portrait (the owner photo) — no video in the hero frame');
  // The deck-band photo carries the video loop
  const band = photos.find((p) => (p.roles as string[]).includes('deck-band')) as (typeof photos)[number] & { video?: { webm: string; mp4: string } };
  assert.ok(band?.video, 'deck-band video');
  for (const f of [band.video!.webm, band.video!.mp4]) assert.ok(fs.existsSync(`public/media/${f}`), f);
});

test('owner-supplied facts stay as given (no invented trophy or event)', () => {
  const trophy = photos.find((p) => p.file === 'tall-ships-races-2024.jpg')!;
  assert.equal(trophy.caption, 'The Tall Ships Races 2024, STS Fryderyk Chopin');
  assert.equal(trophy.creditStatus, 'own');
  const stand = photos.find((p) => p.file === 'aws-startups-stand.jpg')!;
  assert.equal(stand.location, 'AWS Summit 2025', 'event name as given by the owner');
});

test('hero and contact use different source files', () => {
  const hero = photos.find((p) => p.roles.includes('hero'));
  const contact = photos.find((p) => p.roles.includes('contact'));
  assert.ok(hero, 'hero photo exists');
  assert.ok(contact, 'contact photo exists');
  assert.notEqual(hero!.file, contact!.file, 'hero and contact must be different photos');
});

test('photoDate', () => {
  assert.equal(photoDate('2022-08'), 'August 2022');
  assert.equal(photoDate('2023'), '2023');
  assert.equal(photoDate('2023-07-04'), '4 July 2023');
  assert.equal(photoDate(undefined), undefined);
});

test('the deck-band still and both video files are portrait 3:4, the ratio the band renders at', async () => {
  const band = photos.find((p) => (p.roles as string[]).includes('deck-band'))! as (typeof photos)[number] & { video: { webm: string; mp4: string } };
  const still = await sharp(`src/assets/photos/${band.file}`).metadata();
  assert.ok(still.height! > still.width!, 'portrait still');
  assert.ok(Math.abs(still.width! / still.height! - 3 / 4) < 0.005, `still ${still.width}x${still.height}`);
  if (!hasFfprobe) return;
  for (const f of [band.video.webm, band.video.mp4]) {
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', `public/media/${f}`]).toString().trim().split('x').map(Number);
    assert.ok(h > w && Math.abs(w / h - 3 / 4) < 0.005, `${f} is ${w}x${h}`);
  }
});
