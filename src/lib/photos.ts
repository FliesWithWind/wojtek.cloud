import type { ImageMetadata } from 'astro';
import { photos as raw } from '../data/photos.ts';
import { photosSchema, photoDate, isTodoText, type Photo } from '../data/photos.schema.ts';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.{jpg,jpeg,png,webp,avif}', { eager: true });
const photos = photosSchema.parse(raw); // a bad entry fails the build

export type SitePhoto = Photo & { src: ImageMetadata };

function resolve(p: Photo): SitePhoto {
  const mod = files[`../assets/photos/${p.file}`];
  if (!mod) throw new Error(`src/data/photos.ts lists ${p.file}, but src/assets/photos/${p.file} does not exist`);
  return { ...p, src: mod.default };
}

export const photosFor = (role: Photo['roles'][number]) => photos.filter((p) => p.roles.includes(role)).map(resolve);
export const photoFor = (role: 'hero' | 'feature' | 'feature-light' | 'contact' | 'deck-band' | 'hurricane') => photosFor(role)[0];

// The small print under a photo: location, date, credit. TODO placeholders show only in dev.
export const photoDetails = (p: Photo) =>
  [p.location, photoDate(p.date), p.creditStatus === 'credited' ? `Photo by ${p.credit}` : undefined]
    .filter((d): d is string => !!d)
    .map((text) => ({ text, todo: isTodoText(text) }))
    .filter((d) => import.meta.env.DEV || !d.todo);
