import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extract, applyFound, askMessage, QUESTIONS } from '../src/lib/extract.js';

describe('extract', () => {
  const fixedToday = new Date('2026-12-06T09:00:00');

  it('extracts group size, name, ages, and weights from natural text', () => {
    const res = extract("Hi! I'm Riya, 4 people aged 24, 26, 29 and 31, weights 65kg and 115kg.", fixedToday);
    assert.equal(res.size.value, 4);
    assert.equal(res.name.value, 'Riya');
    assert.deepEqual(res.ages.value, [24, 26, 29, 31]);
    assert.deepEqual(res.weights.value, [65, 115]);
  });

  it('handles solo and couple shorthand group sizes', () => {
    assert.equal(extract('Planning a solo trip tomorrow', fixedToday).size.value, 1);
    assert.equal(extract('A couple coming from Delhi', fixedToday).size.value, 2);
    assert.equal(extract('Booking for my parents', fixedToday).size.value, 2);
  });

  it('extracts relative dates, weekends, and explicit dates with year rollover', () => {
    assert.equal(extract('Coming today', fixedToday).start.value, '2026-12-06');
    assert.equal(extract('Arriving tomorrow', fixedToday).start.value, '2026-12-07');
    // Dec 6 2026 is Sunday -> "this weekend" resolves to Saturday Dec 12, "next weekend" to Dec 19
    const thisWk = extract('Coming this weekend', fixedToday);
    assert.equal(thisWk.start.value, '2026-12-12');
    assert.equal(thisWk.days.value, 2);

    const jan = extract('Planning for 5 Jan for 3 nights', fixedToday);
    assert.equal(jan.start.value, '2027-01-05');
    assert.equal(jan.days.value, 4);
  });

  it('matches longer city aliases first (Navi Mumbai vs Mumbai)', () => {
    const res = extract('Coming from Navi Mumbai by train, staying in Tapovan', fixedToday);
    assert.equal(res.origin.value, 'mumbai');
    assert.equal(res.origin.quote.toLowerCase().includes('navi mumbai'), true);
    assert.equal(res.travel.value, 'train');
    assert.equal(res.stay.value, 'tapovan');
  });

  it('parses leave/depart times, budget, food, notes, and questions without polluting interests with pickup', () => {
    const msg = 'Leaving at 7:30am, need pickup near Neer Garh. Want 16 km rafting and bungee, budget 2500 each, veg only, one non-swimmer, return by 4pm. Is locker available?';
    const res = extract(msg, fixedToday);
    assert.equal(res.leave.value, '07:30');
    assert.equal(res.depart.value, '16:00');
    assert.equal(res.stretch.value, 'raft16');
    assert.deepEqual(res.budget.value, { amount: 2500, per: true });
    assert.equal(res.food.value.toLowerCase(), 'veg only');
    assert.equal(res.notes.value.toLowerCase(), 'non-swimmer');
    assert.deepEqual(res.questions.value, ['Is locker available?']);
    assert.ok(res.interests.value.includes('rafting'));
    assert.ok(res.interests.value.includes('bungee'));
    assert.ok(!res.interests.value.includes('waterfall'));
  });
});

describe('applyFound & askMessage', () => {
  it('merges extracted fields while preserving operator-edited fields', () => {
    const baseState = {
      name: '',
      size: 2,
      start: '2026-12-10',
      days: 2,
      depart: '15:00',
      origin: 'other',
      leave: '06:00',
      stay: 'tapovan',
      interests: [],
      stretch: 'raft16',
      members: [{ a: 25, w: 70 }, { a: 25, w: 70 }],
    };
    const meta = { fields: { origin: { src: 'edited' } } };
    const found = extract("I'm Aman, 3 people coming from Delhi, ages 22, 28, weight 112kg", new Date('2026-12-06'));
    const { state, meta: nextMeta } = applyFound(baseState, meta, found);

    assert.equal(state.name, 'Aman');
    assert.equal(state.size, 3);
    assert.equal(state.origin, 'other'); // kept because src === 'edited'
    assert.equal(nextMeta.fields.origin.src, 'edited');
    assert.equal(state.members.length, 3);
    assert.equal(state.members[1].a, 22);
    assert.equal(state.members[2].a, 28);
    assert.equal(state.members[2].w, 112);
  });

  it('builds English and Hindi follow-up messages for missing fields', () => {
    const missing = QUESTIONS.slice(0, 2);
    const en = askMessage({ name: 'Riya Sharma', missing, custom: ['Any dietary needs?'], lang: 'en' });
    assert.match(en, /^Hi Riya!/);
    assert.match(en, /1\. Which date are you arriving\?/);
    assert.match(en, /3\. Any dietary needs\?/);

    const hi = askMessage({ name: 'Riya', missing: [QUESTIONS[0]], custom: [], lang: 'hi' });
    assert.match(hi, /^नमस्ते Riya!/);
    assert.equal(askMessage({ name: 'Riya', missing: [], custom: [], lang: 'en' }), '');
  });
});
