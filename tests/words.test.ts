import test from 'node:test';
import assert from 'node:assert/strict';
import { readTitle } from '../lib/words.ts';
const r = (s: string) => { const { title, minutes, time, priority } = readTitle(s); return [title, minutes, time, priority]; };
test('a duration, a time and a priority are read from a task title', () => {
  assert.deepEqual(r('Solve 20 numericals 90m'), ['Solve 20 numericals', 90, undefined, undefined]);
  assert.deepEqual(r('Mole concept 1h30 at 19:30 p0'), ['Mole concept', 90, '19:30', 0]);
  assert.deepEqual(r('Message customers 45 min 7pm'), ['Message customers', 45, '19:00', undefined]);
  assert.deepEqual(r('Lunch meeting 12 pm 2h'), ['Lunch meeting', 120, '12:00', undefined]);
});
test('ordinary numbers in a title are left alone', () => {
  for (const s of ['Solve 20 numericals', 'Chapter 7: pages 40 to 55', 'Read P5 notes', 'Run 5 km', 'Learn 30 words', '90m']) assert.deepEqual(r(s), [s, undefined, undefined, undefined], s);
});
