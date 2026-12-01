import { z } from 'astro/zod';

export const ROLES = ['hero', 'feature', 'feature-light', 'sea', 'contact', 'gallery', 'about', 'cv-global-storm', 'cv-sailing', 'deck-band', 'hurricane'] as const;
// Who took it: 'credited' prints `credit`; 'own' and 'assumed-own' (the owner's phone, not yet confirmed)
// print nothing; 'todo' means the photographer is unknown and must be asked before launch.
export const CREDIT = ['credited', 'own', 'assumed-own', 'todo'] as const;

const isTodo = (s: string) => s.startsWith('TODO');
const photo = z
  .object({
    file: z.string().regex(/^[a-z0-9][a-z0-9._-]*\.(jpe?g|png|webp|avif)$/, 'lower-case file name with an image extension'),
    alt: z.string().min(8, 'alt text must describe the picture'),
    caption: z.string().min(1),
    credit: z.string().min(1).optional(),
    creditStatus: z.enum(CREDIT),
    location: z.string().min(1).optional(),
    date: z.string().regex(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, 'date must be YYYY, YYYY-MM or YYYY-MM-DD').optional(),
    // A muted loop that plays over this still (the still is its poster). Files live in public/media/.
    video: z.object({ webm: z.string().regex(/^[a-z0-9.-]+\.webm$/), mp4: z.string().regex(/^[a-z0-9.-]+\.mp4$/) }).strict().optional(),
    roles: z.array(z.enum(ROLES)).min(1),
  })
  .strict()
  .refine((p) => (p.creditStatus === 'credited') === !!p.credit, { message: "credit is set exactly when creditStatus is 'credited'", path: ['credit'] })
  .refine((p) => !isTodo(p.caption), { message: 'captions are printed: put open questions in location or a comment', path: ['caption'] });

export const photosSchema = z.array(photo).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const p of list) {
    if (seen.has(p.file)) ctx.addIssue({ code: 'custom', message: `${p.file} is listed twice` });
    seen.add(p.file);
  }
  const count = (r: string) => list.filter((p) => (p.roles as string[]).includes(r)).length;
  for (const [role, n] of [['hero', 1], ['feature', 1], ['contact', 1], ['sea', 2], ['hurricane', 1]] as const)
    if (count(role) !== n) ctx.addIssue({ code: 'custom', message: `exactly ${n} photo(s) need the ${role} role` });
  if (count('feature-light') > 1) ctx.addIssue({ code: 'custom', message: 'at most one photo can have the feature-light role' });
});

export type Photo = z.infer<typeof photosSchema>[number];
export { isTodo as isTodoText };

// "2022-08" -> "August 2022"; "2023" -> "2023".
export function photoDate(d?: string): string | undefined {
  if (!d) return undefined;
  const [y, m, day] = d.split('-').map(Number);
  if (!m) return String(y);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return day ? `${day} ${month} ${y}` : `${month} ${y}`;
}
