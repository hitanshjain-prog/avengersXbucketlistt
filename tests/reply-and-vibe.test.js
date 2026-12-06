import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildReply } from '../src/lib/reply.js';
import { vibeFor, helloVibe } from '../src/lib/vibe.js';
import { buildPlan, summarize } from '../src/lib/planner.js';

describe('buildReply', () => {
  const state = {
    name: 'Aarav',
    start: '2026-12-20',
    days: 2,
    origin: 'haridwar',
    leave: '07:00',
    depart: '18:00',
    stay: 'tapovan',
    stretch: 'raft16',
    interests: ['rafting', 'bungee'],
    removed: [],
    closed: [],
    choice: {},
    pref: 'own',
    wantVid: false,
    members: [{ a: 25, w: 68 }, { a: 26, w: 115 }],
  };
  const plan = buildPlan(state);
  const sum = summarize(plan, state);

  it('builds English, Hindi, and Hinglish replies with totals, options, swing note, and link', () => {
    const en = buildReply({ plan, state, sum, lang: 'en', showOptions: true, link: 'https://example.com/p/1' });
    assert.match(en, /Namaste Aarav!/);
    assert.match(en, /Want to compare\?/);
    assert.match(en, /110 kg limit/);
    assert.match(en, /https:\/\/example\.com\/p\/1/);

    const hi = buildReply({ plan, state, sum, lang: 'hi', showOptions: false, link: '' });
    assert.match(hi, /नमस्ते Aarav!/);
    assert.match(hi, /ग्रुप का कुल/);

    const hing = buildReply({ plan, state, sum, lang: 'hing', showOptions: false, link: '' });
    assert.match(hing, /Aapke 2 logon ke group ke liye plan/);
  });
});

describe('vibeFor & helloVibe', () => {
  it('returns greeting vibe and suppresses vibes for serious or human-escalated turns', () => {
    assert.equal(typeof helloVibe(), 'string');
    assert.equal(vibeFor({}, null, 'hi'), null);
    assert.equal(vibeFor({}, { status: 'human', call: { says: [] }, tickets: [] }, 'help'), null);
    assert.equal(vibeFor({}, { status: 'bot', call: { says: [] }, tickets: [{ reason: 'safety', question: 'help' }] }, 'unsafe'), null);
    assert.equal(vibeFor({}, { status: 'bot', call: { says: [] }, tickets: [] }, '2'), null);
  });

  it('returns contextual vibes for booked, full, and quote transitions', () => {
    const booked = vibeFor({ phase: 'confirm' }, { status: 'booked', call: { says: [] }, tickets: [] }, 'yes');
    assert.equal(typeof booked, 'string');

    const full = vibeFor({ phase: 'collect' }, { status: 'bot', call: { says: ['That slot is full'] }, tickets: [] }, '9am');
    assert.equal(typeof full, 'string');

    const quote = vibeFor({ phase: 'collect' }, { status: 'bot', call: { phase: 'confirm', says: ['Quote ready'] }, tickets: [] }, 'tapovan');
    assert.equal(typeof quote, 'string');
  });
});
