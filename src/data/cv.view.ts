import { isTodo, type CV } from './cv.schema.ts';

// What /cv/ and /cv.pdf show. In dev every TODO placeholder stays visible (marked) so gaps are easy to find;
// in the public build anything that is still a TODO is left out, and so is an entry or section it empties.
const keep = (s: string | undefined) => (s && !isTodo(s) ? s : undefined);

export function visibleCv(cv: CV, { showTodos }: { showTodos: boolean }) {
  if (showTodos) return cv;
  const role = (r: CV['experience'][number]) => ({ ...r, start: keep(r.start), end: keep(r.end), points: r.points.filter((p) => !isTodo(p)) });
  return {
    ...cv,
    location: keep(cv.location),
    summary: keep(cv.summary),
    projects: cv.projects.filter((p) => !isTodo(p)),
    experience: cv.experience.filter((r) => !isTodo(r.role) && !isTodo(r.org)).map(role),
    sailing: cv.sailing.filter((r) => !isTodo(r.role) && !isTodo(r.org)).map(role),
    volunteering: cv.volunteering.filter((r) => !isTodo(r.role) && !isTodo(r.org)).map(role),
    certifications: cv.certifications.map((c) => ({ ...c, date: keep(c.date), credential: keep(c.credential) })),
    publications: cv.publications.map((p) => ({ ...p, venue: keep(p.venue), url: keep(p.url) })),
    education: cv.education.filter((e) => !isTodo(e.school)).map((e) => ({ ...e, degree: keep(e.degree), start: keep(e.start), end: keep(e.end) })),
    skills: cv.skills.map((g) => ({ ...g, items: g.items.filter((s) => !isTodo(s)) })).filter((g) => g.items.length),
  };
}

export type VisibleCV = ReturnType<typeof visibleCv>;
