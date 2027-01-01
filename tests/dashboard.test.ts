import test from 'node:test';
import assert from 'node:assert/strict';
import { consistency } from '../lib/consistency.ts';
import { lastSeven } from '../lib/seven.ts';
import { pictures } from '../lib/share.ts';
import { range, shift } from '../lib/dates.ts';
import type { Report } from '../lib/queries.ts';

const NOW = '2027-03-10', day = (date: string, outcome: string | null = 'victory', more = {}) => ({ date, committed_at: 'x', outcome, auto_closed: false, total: outcome ? 80 : null, ...more }), of = (days: object[], first = '2026-12-01', now = NOW) => consistency(days as never, '2027', now, first);
test('a row counts days that were planned and reviewed, whatever the result', () => {
  const run = range(shift(NOW, -4), shift(NOW, -1)).map((d, i) => day(d, ['victory', 'missed', 'partial', 'victory'][i]));
  assert.equal(of(run).streak, 4); // today is not over, so it cannot end the row
  assert.equal(of([...run, day(NOW)]).streak, 5);
  assert.equal(of([...run.slice(0, 3), day(shift(NOW, -1), null)]).streak, 3); // yesterday can still be reviewed until midnight
  assert.equal(of([...run.slice(0, 3), day(shift(NOW, -1), 'missed', { auto_closed: true })]).streak, 0); // it closed by itself, so nobody reviewed it
  assert.equal(of(run.slice(0, 3)).streak, 0); assert.equal(of([]).streak, 0);
  const gap = of([...range('2027-01-05', '2027-01-12').map(d => day(d)), ...run]); assert.deepEqual([gap.streak, gap.longest], [4, 8]);
  assert.equal(of([...range('2026-12-28', '2026-12-31'), ...range('2027-01-01', '2027-01-03')].map(d => day(d)), '2026-12-01', '2027-01-04').streak, 7); // a new year does not end it
});
test('the year has every day once, and a day before the account cannot be missed', () => {
  const c = of([day('2027-03-08'), day('2027-03-09', 'partial'), day(NOW, null)], '2027-03-07'), at = (d: string) => c.days.find(x => x.date === d)!;
  assert.equal(c.days.length, 365); assert.equal(c.lead, 5); // 1 January 2027 is a Friday, and the week starts on Sunday
  assert.deepEqual(['2027-03-06', '2027-03-08', '2027-03-09', NOW, '2027-03-11'].map(d => at(d).mark), ['none', 'victory', 'partial', 'open', 'ahead']);
  assert.deepEqual([c.kept, c.possible, c.victory, c.partial, c.missed], [2, 2, 1, 1, 0]); // the evening someone signed up is not a day they failed
  assert.equal(of([], NOW).possible, 0); assert.equal(of([day('2027-03-07'), day('2027-03-08')], '2027-03-07').possible, 3);
});
test('pictures only say what is on record, and leave out what is still zero', () => {
  const empty = pictures(of([], NOW)); assert.deepEqual([empty.year.title, empty.year.figures, empty.month.title, empty.day], ['Day 69 of 365', [], 'March 2027', undefined]);
  const c = of(range('2027-03-01', shift(NOW, -1)).map((d, i) => day(d, i % 2 ? 'partial' : 'victory')), '2027-02-28'), p = pictures(c, { day: { date: NOW, closed_at: null }, tasks: [{ title: 'Private name', category: 'academics', priority: 0, status: 'completed', level: 'attached', minutes: 50, est_minutes: 60 }, { title: 'Late one', category: 'health', priority: 2, late: true, status: 'planned', level: 'none', minutes: 0, est_minutes: 30 }] });
  assert.deepEqual(p.year.figures.map(f => `${f.value} ${f.label}`), ['9 days in a row', '5 victories', '9 of 9 days planned and reviewed']); assert.equal(p.month.marks.length, 31); assert.equal(p.month.now, 9);
  assert.deepEqual(p.day!.tasks.map(t => [t.text, t.state, t.weight]), [['Academics', 'verified', 6]]); assert.deepEqual(p.day!.figures.map(f => `${f.value} ${f.label}`), ['1 of 1 verified so far', '50\u00a0min recorded', '9 days in a row']);
});
test('the last seven days add up, and nothing is invented for days without records', () => {
  const dates = range(shift(NOW, -29), NOW), per = dates.map(date => ({ date, planned: 0, proven: 0, claimed: 0, open: 0, score: null as number | null, outcome: null as string | null, locked: false })), on = (d: string) => per.find(p => p.date === d)!;
  Object.assign(on(shift(NOW, -1)), { proven: 2, claimed: 1, open: 1, score: 70, outcome: 'partial' }); Object.assign(on(shift(NOW, -2)), { proven: 3, score: 90, outcome: 'victory' }); Object.assign(on(shift(NOW, -9)), { proven: 1, score: 60, outcome: 'partial' }); Object.assign(on(NOW), { open: 4 });
  const r = { perDay: per, days: [{ date: shift(NOW, -1), sleep_hours: 7.5 }, { date: shift(NOW, -2), sleep_hours: null }], tasks: [{ date: NOW, category: 'academics', minutes: 90 }, { date: shift(NOW, -1), category: 'business', minutes: 30.4 }, { date: shift(NOW, -8), category: 'business', minutes: 600 }], distractions: [{ date: NOW, kind: 'distraction', what: 'Instagram', minutes: 25 }, { date: NOW, kind: 'entertainment', what: 'Film', minutes: 120 }] } as unknown as Report, w = lastSeven(r, NOW);
  assert.equal(w.days.length, 7); assert.deepEqual(Object.values(w.lines).map(l => `${l.value} ${l.label}`.replaceAll('\u00a0', ' ')), ['6 of 7 kept, 5 with proof', '80 average score, 60 the week before', '2 h of work, mostly academics', '7.5 h of sleep a night', '25 min lost, mostly to Instagram']); // today's open tasks are not missed yet
  const none = lastSeven({ perDay: dates.map(date => ({ date, planned: 0, proven: 0, claimed: 0, open: 0, score: null, outcome: null, locked: false })), days: [], tasks: [], distractions: [] } as unknown as Report, NOW); assert.deepEqual(Object.values(none.lines).map(l => l.value.replaceAll('\u00a0', ' ')), ['0 of 0', 'None', '0 min', 'None', '0 min']);
});
