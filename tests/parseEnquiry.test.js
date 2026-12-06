import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnquiry } from '../src/lib/parseEnquiry.js';

describe('parseEnquiry', () => {
  const baseState = {
    name: '',
    size: 2,
    days: 2,
    origin: 'other',
    leave: '06:00',
    stay: 'tapovan',
    interests: [],
    members: [{ a: 25, w: 70 }, { a: 25, w: 70 }],
  };

  it('parses WhatsApp enquiry details and caps days at 7', () => {
    const msg = '6 friends from Delhi for 10 days, leaving at 5:30am, staying in Shivpuri, want rafting and bungee, 55kg 118kg — Kabir';
    const res = parseEnquiry(msg, baseState);

    assert.equal(res.size, 6);
    assert.equal(res.days, 7);
    assert.equal(res.origin, 'delhi');
    assert.equal(res.leave, '05:30');
    assert.equal(res.stay, 'shivpuri');
    assert.equal(res.name, 'Kabir');
    assert.ok(res.interests.includes('rafting'));
    assert.ok(res.interests.includes('bungee'));
    assert.equal(res.members.length, 6);
    assert.equal(res.members[5].w, 55);
    assert.equal(res.members[4].w, 118);
  });

  it('prioritizes dehradun airport over generic dehradun and handles pm departure', () => {
    const res = parseEnquiry('3 people flying to dehradun airport leaving at 2pm', baseState);
    assert.equal(res.origin, 'dehradunAir');
    assert.equal(res.leave, '14:00');
  });
});
