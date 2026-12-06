import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { guideActs, fmt, plansFor, otherPlaces } from '../src/lib/plans.js';

describe('plans', () => {
  it('formats slot times cleanly', () => {
    assert.equal(fmt('09:00'), '9 am');
    assert.equal(fmt('14:30'), '2:30 pm');
  });

  it('returns activities for both rishikesh and other destinations', () => {
    const rishi = guideActs('rishikesh');
    const goa = guideActs('goa');
    assert.ok(rishi.some((a) => a.key === 'raft16'));
    assert.ok(goa.length > 0);
    assert.ok(goa.every((a) => a.place === 'goa'));
  });

  it('respects budget, single rafting stretch rule, and sold-out inventory', () => {
    const day = '2026-12-20';
    const tightBudget = plansFor('rishikesh', { day, size: 2, budget: 700, inv: {} });
    assert.ok(tightBudget.length > 0);
    assert.ok(tightBudget.every((p) => p.per <= 700));

    // No plan should contain two rafting stretches
    const allPlans = plansFor('rishikesh', { day, size: 2, inv: {} });
    for (const p of allPlans) {
      const rafts = p.items.filter((i) => i.cat === 'rafting');
      assert.ok(rafts.length <= 1);
    }

    // Sold-out inventory for yoga at 07:00 blocks yoga-only plan
    const inv = { [`yoga|${day}|07:00`]: { capacity: 10, held: 9 } };
    const blocked = plansFor('rishikesh', { day, size: 2, picks: ['yoga'], inv });
    assert.ok(!blocked.some((p) => p.exact));
  });

  it('returns exact pick label when selected combination fits and excludes current place from otherPlaces', () => {
    const day = '2026-12-20';
    const picked = plansFor('rishikesh', { day, size: 2, picks: ['raft9', 'yoga'], inv: {} });
    assert.ok(picked.some((p) => p.exact && p.label === '🎯 Exactly what you picked'));

    const others = otherPlaces('rishikesh', { day, size: 2, inv: {} });
    assert.ok(others.length > 0);
    assert.ok(others.every((o) => o.place !== 'rishikesh' && o.plans.length >= 1));
  });
});
