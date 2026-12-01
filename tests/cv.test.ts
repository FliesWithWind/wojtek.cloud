import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cv } from '../src/data/cv.ts';
import { cvSchema, formatDate, isTodo } from '../src/data/cv.schema.ts';

const clone = () => structuredClone(cv);

test('cv data matches the schema', () => {
  const r = cvSchema.safeParse(cv);
  assert.ok(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2));
});

test('known facts are present verbatim', () => {
  assert.equal(cv.name, 'Wojciech Żydecki');
  assert.equal(cv.certifications.find((c) => c.name.startsWith('Yacht'))?.credential, 'UMS-Y1801-184272-2/2025');
  assert.equal(cv.publications[0].date, '2017-05-22');
  assert.ok(cv.sailing.some((v) => v.org === 'Blue School at STS Fryderyk Chopin' && v.start === '2018-09' && v.end === '2019-02'));
  assert.ok(cv.links.some((l) => l.url === 'https://www.linkedin.com/in/wojciech-zydecki/'));
  assert.equal(cv.headline, 'Cloud and IoT expert, Co-Founder of Global Storm');
  assert.equal(cv.location, 'Warsaw, Poland');
  assert.ok(cv.certifications.some((c) => c.name.startsWith('AWS Certified Solutions Architect') && c.date === '2022-06'));
});

test('LinkedIn export facts: positions, education, languages', () => {
  const gs = cv.experience.find((r) => r.org === 'Global Storm')!;
  assert.deepEqual([gs.role, gs.start, gs.end], ['Co-Founder', '2023-11', 'present']);
  assert.deepEqual(
    cv.experience.map((r) => [r.org, r.role, r.start, r.end]).slice(1, 4),
    [
      ['Transition Technologies PSC', 'Solutions Architect', '2023-01', '2023-11'],
      ['Deloitte', 'Senior Consultant', '2022-09', '2022-12'],
      ['Deloitte', 'Cloud Developer', '2021-05', '2022-09'],
    ],
  );
  assert.equal(cv.experience.length, 8);
  assert.equal(cv.education.length, 6);
  assert.ok(cv.education.some((e) => e.school === 'Technische Universität Berlin' && e.start === '2017' && e.end === '2018'));
  assert.deepEqual(cv.languages.map((l) => l.name), ['Polish', 'English', 'Spanish', 'German', 'Russian']);
  assert.equal(cv.publications[0].url, 'https://arxiv.org/abs/1705.07788');
});

test('experience is listed newest first and has no duplicate skills', () => {
  const starts = cv.experience.map((r) => r.start);
  assert.deepEqual(starts, [...starts].sort().reverse());
  const all = cv.skills.flatMap((g) => g.items);
  assert.equal(new Set(all.map((s) => s.toLowerCase())).size, all.length);
});

test('education and roles accept year-only dates, other dates stay strict', () => {
  const c = clone();
  c.education[0].start = '2012';
  assert.ok(cvSchema.safeParse(c).success);
  for (const bad of ['12', '20120', '2012-13', 'soon']) {
    const d = clone();
    d.education[0].start = bad;
    assert.equal(cvSchema.safeParse(d).success, false, bad);
  }
  const roleYear = clone();
  roleYear.volunteering[0].start = '2012'; // a role known only by year (the 2nd Officer start)
  assert.ok(cvSchema.safeParse(roleYear).success);
});

test('languages need a name and a level', () => {
  const c = clone();
  c.languages[0].level = '';
  assert.equal(cvSchema.safeParse(c).success, false);
  const d = clone() as { languages: Record<string, string>[] };
  d.languages[0].native = 'yes';
  assert.equal(cvSchema.safeParse(d).success, false);
});

test('no private contact data: only GitHub/LinkedIn links, no email, phone or zip code', () => {
  assert.deepEqual(cv.links.map((l) => l.label).sort(), ['GitHub', 'LinkedIn']);
  const all = JSON.stringify(cv);
  assert.doesNotMatch(all, /[\w.+-]+@[\w-]+\.[\w.]+/, 'email');
  assert.doesNotMatch(all, /\+\d{1,3}[\s-]?\d{2,3}[\s-]?\d{3}|\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/, 'phone');
  assert.doesNotMatch(all, /\b\d{2}-\d{3}\b/, 'Polish zip code');
  assert.doesNotMatch(all, /mailto:|tel:/);
});

test('rejects malformed dates', () => {
  for (const bad of ['2018-13', '10/2018', '18', 'soon', '2017-05-32']) {
    const c = clone();
    c.volunteering[0].start = bad;
    assert.equal(cvSchema.safeParse(c).success, false, bad);
  }
});

test('accepts TODO placeholders and present', () => {
  const c = clone();
  c.volunteering[0].start = 'TODO: check';
  c.volunteering[0].end = 'present';
  assert.ok(cvSchema.safeParse(c).success);
});

test('rejects a role that ends before it starts', () => {
  const c = clone();
  c.sailing[1].end = '2017-01';
  assert.equal(cvSchema.safeParse(c).success, false);
});

test('rejects unknown keys and non-https links', () => {
  const extra = clone() as Record<string, unknown>;
  extra.hobbies = ['x'];
  assert.equal(cvSchema.safeParse(extra).success, false);
  const c = clone();
  c.links[0].url = 'http://example.com';
  assert.equal(cvSchema.safeParse(c).success, false);
});

test('formatDate', () => {
  assert.equal(formatDate('2018-10'), 'Oct 2018');
  assert.equal(formatDate('2017-05-22'), 'May 22, 2017');
  assert.equal(formatDate('present'), 'Present');
  assert.equal(formatDate('2017'), '2017');
  assert.ok(isTodo(formatDate('TODO: x')));
});

test('PDF CV additions: selected projects and skills are present, projects are a validated string list', () => {
  assert.equal(cv.projects.length, 10);
  for (const p of ['PCI DSS landing zone design and development', 'Cost optimization of AWS infrastructure', 'Serverless Excel cloud document processing'])
    assert.ok(cv.projects.includes(p), p);
  for (const s of ['AWS IoT Greengrass', 'Linux', 'Dart', 'Solidworks', 'Fusion', 'Digital Transformation', 'Internet of Things', 'Cloud Landing Zone', 'Product Engineering'])
    assert.ok(cv.skills.some((g) => g.items.includes(s)), s);
  assert.match(cv.summary, /more than seven years of professional experience in banking, industrial, telecom and protocol work/);
  const bad = clone(); (bad as { projects: unknown }).projects = [''];
  assert.equal(cvSchema.safeParse(bad).success, false, 'empty project');
  const missing = clone(); delete (missing as { projects?: unknown }).projects;
  assert.equal(cvSchema.safeParse(missing).success, false, 'projects is required');
});
