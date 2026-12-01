import { z } from 'astro/zod';

// Frontmatter for posts and pages. Kept free of `astro:*` imports so tests/content.test.ts can load it.
// `image` is Astro's image() helper in the build (a relative path to a file next to index.md).
export const entrySchema = (image: () => z.ZodType) =>
  z
    .object({
      title: z.string().min(1),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      excerpt: z.string().min(1),
      tags: z.array(z.string()).default([]),
      feature: image().optional(), // the cover image
      featureAlt: z.string().optional(),
      // Where the text first appeared (e.g. a LinkedIn post). Shown as "Originally posted on …".
      originalUrl: z.string().url().refine((u) => u.startsWith('https://'), 'originalUrl must be https').optional(),
      draft: z.boolean().default(false),
      // The About page's tag row: work facts first, then life. Order in the file is the order on the page.
      facts: z.array(z.object({ text: z.string().min(1), kind: z.enum(['work', 'life']) }).strict()).optional(),
    })
    .refine((d) => !d.feature || !!d.featureAlt, { message: 'a cover image needs featureAlt', path: ['featureAlt'] });

// "https://www.linkedin.com/posts/..." -> "LinkedIn"; any other host -> its bare hostname.
export function originLabel(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return /(^|\.)linkedin\.com$/.test(host) ? 'LinkedIn' : host;
}
