import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  toMin,
  fmtTime,
  rupees,
  allIn,
  defaultChoice,
  wantedActivities,
  buildPlan,
  lineFor,
  summarize,
  bookedKeys,
  diffPlans,
} from '../src/lib/planner.js';

describe('planner helpers', () => {
  it('converts time strings and formats 12-hour clock and INR', () => {
    assert.equal(toMin('08:30'), 510);
    assert.equal(fmtTime(510), '8:30 am');
    assert.equal(fmtTime(720), '12:00 pm');
    assert.equal(fmtTime(915), '3:15 pm');
    assert.equal(rupees(3500), '₹3,500');
  });

  it('computes allIn price and picks default option by preference', () => {
    assert.equal(allIn({ p: 1000, vid: 500 }, false), 1000);
    assert.equal(allIn({ p: 1000, vid: 500 }, true), 1500);
    assert.equal(allIn({ p: 1000, vid: null }, true), 1000);

    // raft16 options: 0 is own (1000), 1 is partner (900), 2 is partner (1200, vid 0)
    assert.equal(defaultChoice('raft16', 'own', false), 0);
    assert.equal(defaultChoice('raft16', 'cheap', false), 1);
    assert.equal(defaultChoice('raft16', 'cheap', true), 2);
  });
});

describe('buildPlan, lineFor, summarize & diffPlans', () => {
  const makeState = (overrides = {}) => ({
    start: '2026-12-20',
    days: 3,
    origin: 'haridwar',
    leave: '07:00',
    depart: '18:00',
    stay: 'tapovan',
    stretch: 'raft16',
    interests: ['rafting', 'bungee', 'aarti'],
    removed: [],
    closed: [],
    choice: {},
    pref: 'own',
    wantVid: false,
    members: [
      { a: 25, w: 68 },
      { a: 27, w: 115 }, // exceeds 110 kg bungee limit -> giant swing
    ],
    ...overrides,
  });

  it('schedules activities across days, avoids river-closed days, and computes totals & warnings', () => {
    const s = makeState({ closed: [1] });
    const plan = buildPlan(s);
    assert.equal(plan.days.length, 3);
    assert.deepEqual(plan.unplaced, []);

    // Rafting must not be placed on Day 2 (index 1) because river is closed there
    assert.ok(!plan.days[1].ids.includes('raft16'));

    const keys = bookedKeys(plan);
    assert.deepEqual(new Set(keys), new Set(['raft16', 'bungee', 'aarti']));

    const bungeeLine = lineFor('bungee', s);
    assert.equal(bungeeLine.yes, 1);
    assert.equal(bungeeLine.alt, 1);
    assert.match(bungeeLine.extra, /giant swing instead/);

    const sum = summarize(plan, s);
    assert.ok(sum.total > 0);
    assert.equal(sum.perPerson, sum.total / 2);
    assert.ok(sum.commission >= 0);
    assert.ok(sum.warnings.some((w) => /river closed/i.test(w)));
  });

  it('warns when arrival is past 21:00 on Day 1', () => {
    const s = makeState({ origin: 'delhi', leave: '16:00' });
    const plan = buildPlan(s);
    const sum = summarize(plan, s);
    assert.ok(sum.warnings.some((w) => /arrives late on Day 1/i.test(w)));
  });

  it('filters wantedActivities and diffs customer changes accurately', () => {
    const orig = makeState({ removed: ['aarti'], wantVid: false });
    const plan = buildPlan(orig);
    assert.deepEqual(wantedActivities(orig), ['raft16', 'bungee']);

    const cur = makeState({
      removed: ['bungee'],
      wantVid: true,
      choice: { raft16: 1 },
    });
    const diffs = diffPlans(orig, cur, plan);
    assert.ok(diffs.some((d) => d.includes('Ganga Wave Rafting')));
    assert.ok(diffs.some((d) => d.startsWith('Skipped ')));
    assert.ok(diffs.some((d) => d.startsWith('Added back ')));
    assert.ok(diffs.includes('Added photos/video'));
  });
});
