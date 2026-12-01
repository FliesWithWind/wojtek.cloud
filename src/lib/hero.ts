import { getImage } from 'astro:assets';
import wideSrc from '../assets/hero/helm-wide.jpg';
import phoneSrc from '../assets/hero/helm-phone.jpg';

// The hero still, in the shape of the frame it fills: a square on phones (full width), 3:4 portrait from
// 56rem up (the right-hand half of the first screen at most). The two sources are explicit crops of
// at-the-helm.jpg around the owner's face (src/lib/hero-crops.ts, cut by scripts/crop-hero.mjs), so the
// resize here never crops again. Used by HeroMotion and by the page's <link rel="preload">s, so each
// preload matches the image the browser picks for that media query.
export const PHONE = '(max-width: 56rem)';
export const WIDE = '(min-width: 56.0625rem)';
const cuts = {
  phone: { src: phoneSrc, widths: [480, 720, 900], ratio: 1, sizes: '100vw' },
  wide: { src: wideSrc, widths: [480, 720, 1000], ratio: 4 / 3, sizes: '50vw' },
};

export async function heroImages() {
  const cut = async ({ src, widths, ratio, sizes }: (typeof cuts)['phone']) => {
    const make = (format: 'avif' | 'webp') =>
      Promise.all(widths.map((w) => getImage({ src, width: w, height: Math.round(w * ratio), format, quality: 40 })));
    const [avif, webp] = await Promise.all([make('avif'), make('webp')]);
    const set = (imgs: typeof avif) => imgs.map((i, n) => `${i.src} ${widths[n]}w`).join(', ');
    return { avif: set(avif), webp: set(webp), fallback: webp[1].src, sizes };
  };
  return { phone: await cut(cuts.phone), wide: await cut(cuts.wide) };
}
