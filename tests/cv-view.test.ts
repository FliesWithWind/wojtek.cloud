import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cv } from '../src/data/cv.ts';
import { cvSchema } from '../src/data/cv.schema.ts';
import { visibleCv } from '../src/data/cv.view.ts';

const parsed = cvSchema.parse(cv);
const pub = visibleCv(parsed, { showTodos: false });
const hasTodo = (v: unknown) => JSON.stringify(v).includes('TODO');

test('dev view keeps every TODO placeholder', () => {
  assert.deepEqual(visibleCv(parsed, { showTodos: true }), parsed);
  const withTodo = structuredClone(parsed);
  withTodo.sailing[0].start = 'TODO: check';
  assert.ok(hasTodo(visibleCv(withTodo, { showTodos: true })), 'TODOs show in the dev view');
  assert.equal(hasTodo(visibleCv(withTodo, { showTodos: false })), false, 'and never in the public view');
});

test('public view has no TODO anywhere', () => {
  assert.equal(hasTodo(pub), false, JSON.stringify(pub, null, 1));
});

test('public view keeps every known fact', () => {
  assert.equal(pub.location, 'Warsaw, Poland');
  assert.ok(pub.summary?.startsWith('Cloud and IoT expert'));
  assert.deepEqual(pub.experience.map((r) => r.org), [
    'Global Storm',
    'Transition Technologies PSC',
    'Deloitte',
    'Deloitte',
    'Samsung Electronics Polska',
    'Fraunhofer-Gesellschaft',
    'Whirlpool Corporation EMEA',
    'Machine Learning Laboratory, Kyungpook National University',
  ]);
  assert.equal(pub.experience[0].start, '2023-11');
  assert.deepEqual(pub.experience[0].points.slice(0, 4), [
    'Cloud solutions and protocols.',
    'Product: HurricaneOS, a fully operated edge OS for x86 and ARM fleets.',
    'Runs the company hands-on.',
    "[Neritic AI](https://neritic.ai): machine-health monitoring that learns each machine's normal from its own data and flags drift early (live on STS Kapitan Głowacki: CAN, vibration, NMEA).",
  ]);
  assert.deepEqual(pub.sailing.map((r) => [r.role, r.org, r.start]), [['2nd Officer', 'STS Fryderyk Chopin', '2023'], ['Liaison Officer', 'Baltic Sail', '2023-07'], ['Volunteer Teacher', 'Blue School at STS Fryderyk Chopin', '2018-09']], 'the 2nd Officer role starts in 2023');
  assert.equal(pub.volunteering.length, 1);
  assert.equal(pub.certifications.find((c) => c.name.startsWith('Yacht'))?.credential, 'UMS-Y1801-184272-2/2025');
  const aws = pub.certifications.find((c) => c.name.startsWith('AWS Certified Solutions'))!;
  assert.equal(aws.date, '2022-06');
  assert.equal(pub.publications[0].venue, 'arXiv');
});

test('public view keeps education, languages and skills from the export', () => {
  assert.equal(pub.education.length, 6);
  assert.equal(pub.education[0].start, '2024-10');
  assert.equal(pub.languages.length, 5);
  assert.ok(pub.skills.some((g) => g.items.includes('Python')));
});

test('public view keeps selected projects', () => {
  assert.equal(pub.projects.length, 10);
});
