import { z } from 'astro/zod';

// A field is either real data or an explicit placeholder starting with "TODO".
export const isTodo = (s: string) => s.startsWith('TODO');
const date = z
  .string()
  .refine((s) => isTodo(s) || s === 'present' || /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(s), {
    message: 'date must be YYYY-MM, YYYY-MM-DD, "present" or a TODO placeholder',
  });
// Education LinkedIn gives as years only ("2012"): a bare year is also allowed there.
const eduDate = z.string().refine((s) => /^\d{4}$/.test(s) || date.safeParse(s).success, { message: 'date must be YYYY, YYYY-MM, "present" or a TODO placeholder' });
const url = z.string().refine((s) => isTodo(s) || /^https:\/\/\S+$/.test(s), { message: 'url must be https:// or TODO' });
const text = z.string().min(1);

const role = z.object({ role: text, org: text, start: date, end: date, points: z.array(text) }).strict();

export const cvSchema = z
  .object({
    name: text,
    headline: text,
    location: text,
    summary: text,
    links: z.array(z.object({ label: text, url }).strict()).min(1),
    projects: z.array(text),
    experience: z.array(role),
    sailing: z.array(role),
    volunteering: z.array(role),
    certifications: z.array(z.object({ name: text, issuer: text, date, credential: text.optional() }).strict()),
    publications: z.array(z.object({ title: text, date, venue: text, url }).strict()),
    education: z.array(z.object({ school: text, degree: text, start: eduDate, end: eduDate }).strict()),
    languages: z.array(z.object({ name: text, level: text }).strict()),
    skills: z.array(z.object({ group: text, items: z.array(text).min(1) }).strict()),
  })
  .strict()
  .superRefine((cv, ctx) => {
    for (const [i, r] of [...cv.experience, ...cv.sailing, ...cv.volunteering].entries()) {
      if (!isTodo(r.start) && !isTodo(r.end) && r.end !== 'present' && r.end < r.start)
        ctx.addIssue({ code: 'custom', message: `role ${i} (${r.role}) ends before it starts` });
    }
  });

export type CV = z.infer<typeof cvSchema>;

// "2018-10" -> "Oct 2018"; "present" -> "Present"; TODO stays as is.
export function formatDate(s: string): string {
  if (s === 'present') return 'Present';
  if (isTodo(s) || /^\d{4}$/.test(s)) return s;
  const [y, m, d] = s.split('-').map(Number);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  return d ? `${month} ${d}, ${y}` : `${month} ${y}`;
}
