import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScore, DEFAULT_WEIGHTS as W, type ScoreTask } from '../lib/score.ts';
import * as D from '../lib/dates.ts';
const t = (o: Partial<ScoreTask> = {}): ScoreTask => ({ title: 'x', priority: 1, category: 'academics', is_main: false, self_report_ok: false, late: false, status: 'completed', level: 'attached', est_minutes: 60, minutes: 60, ...o });

test('critical work done with evidence is a victory', () => { const s = computeScore([t({ priority: 0, is_main: true }), t()], 8, W); assert.equal(s.outcome, 'victory'); assert.equal(s.total, 100); });
test('a ticked box without evidence is not a victory', () => { const s = computeScore([t({ priority: 0, is_main: true, level: 'none' })], 8, W); assert.equal(s.outcome, 'partial'); assert.match(s.reasons[0], /no evidence/); });
test('five optional tasks do not outweigh one missed critical task', () => { const s = computeScore([t({ priority: 0, is_main: true, status: 'planned', level: 'none' }), ...Array.from({ length: 5 }, () => t({ priority: 2 }))], 8, W); assert.notEqual(s.outcome, 'victory'); assert.ok(s.components[0].score! < 50); });
test('more tasks never raise a perfect day', () => { const a = computeScore([t({ is_main: true })], 8, W).total, b = computeScore([t({ is_main: true }), t(), t()], 8, W).total; assert.equal(a, b); });
test('tasks added after locking do not count', () => { const base = [t({ is_main: true, status: 'planned' })]; assert.equal(computeScore([...base, t({ late: true })], 8, W).total, computeScore(base, 8, W).total); });
test('short sleep lowers the score', () => { assert.ok(computeScore([t({ is_main: true })], 5, W).total < computeScore([t({ is_main: true })], 8, W).total); });
test('points add up to the total and shares to 100', () => { const s = computeScore([t({ is_main: true, level: 'none', minutes: 0 }), t({ category: 'health', self_report_ok: true, level: 'none' })], null, W); assert.ok(Math.abs(s.components.reduce((a, c) => a + c.points, 0) - s.total) <= .5); assert.ok(Math.abs(s.components.reduce((a, c) => a + c.share, 0) - 100) < 1e-6); });
test('an empty effort is missed, without NaN', () => { const s = computeScore([t({ is_main: true, status: 'planned', level: 'none', minutes: 0 })], null, W); assert.equal(s.outcome, 'missed'); assert.equal(s.total, 0); });
test('Kathmandu day boundary is 18:15 UTC', () => { assert.equal(D.dayOf(new Date('2026-12-31T18:14:59Z')), '2026-12-31'); assert.equal(D.dayOf(new Date('2026-12-31T18:15:00Z')), '2027-01-01'); });
test('date helpers', () => { assert.equal(D.dayNumber('2027-01-01'), 1); assert.equal(D.dayNumber('2027-12-31'), 365); assert.equal(D.monthEnd('2028-02-10'), '2028-02-29'); assert.equal(D.weekStart('2027-01-01'), '2026-12-27'); assert.ok(!D.isDay('2027-02-30')); assert.equal(D.shift('2027-01-01', -1), '2026-12-31'); });
