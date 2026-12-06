import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isQuestion,
  answerFromKnowledge,
  isKnowledgeGap,
  gapReply,
  smartQuestions,
} from '../src/lib/knowledge.js';
import { crowKm, gmaps, hrs } from '../src/lib/travel.js';
import { transport, gmapsLink, osmEmbed } from '../src/lib/live.js';
import { tx, makeT } from '../src/lib/i18n.js';

describe('knowledge', () => {
  it('detects questions and answers facility FAQs with operator substitutions', () => {
    assert.equal(isQuestion('Is there a locker?'), true);
    assert.equal(isQuestion('Yes book 9am'), false);

    const ans = answerFromKnowledge('Is there a locker for our phones?', 'rishikesh');
    assert.ok(ans);
    assert.equal(ans.source, 'facts');
    assert.match(ans.text, /lockers/i);

    const pay = answerFromKnowledge('How do I pay via UPI?', 'goa');
    assert.ok(pay);
    assert.ok(!pay.text.includes('{op}'));
  });

  it('detects knowledge gaps and generates localized gap replies and smart questions', () => {
    const prev = { phase: 'collect', lastKey: 'stay', state: { size: 2 } };
    const r = { tickets: [], promises: [], call: { phase: 'collect', lastKey: 'stay', state: { size: 2 }, says: ["Sorry, didn't get that"] } };
    assert.equal(isKnowledgeGap('Do you allow pet dogs on camp?', prev, r), true);
    assert.match(gapReply('rishikesh', 'en'), /won’t guess/);
    assert.match(gapReply('rishikesh', 'hi'), /अंदाज़ा नहीं/);
    assert.match(gapReply('rishikesh', 'hg'), /guess nahi karungi/);

    assert.equal(smartQuestions({ phase: 'confirm' }).length, 3);
    assert.equal(smartQuestions({ phase: 'done', outcome: 'booked' }).length, 3);
    assert.deepEqual(smartQuestions(null), []);
  });
});

describe('travel & live utilities', () => {
  it('computes haversine distance, formats durations, and builds map/embed URLs', () => {
    const km = crowKm([28.6139, 77.2090], [30.0869, 78.2676]); // Delhi -> Rishikesh
    assert.ok(km > 170 && km < 220);
    assert.equal(hrs(45), '45 min');
    assert.equal(hrs(120), '2 h');
    assert.equal(hrs(135), '2 h 15 min');

    assert.match(gmaps([28.6, 77.2], [30.1, 78.2], 'transit'), /travelmode=transit/);
    assert.match(gmapsLink([28.6, 77.2], [30.1, 78.2]), /travelmode=driving/);
    assert.match(osmEmbed([28.6, 77.2], [30.1, 78.2]), /openstreetmap\.org\/export\/embed\.html/);
  });

  it('estimates local transport options and traffic notices', () => {
    const rushWeekend = transport(8, 'rishikesh', 9 * 60, '2026-12-20'); // Sunday 9am
    assert.deepEqual(rushWeekend.options.map((o) => o.mode), ['Auto', 'Taxi']);
    assert.match(rushWeekend.traffic, /Busy hour on a weekend/);

    const goa = transport(20, 'goa', 14 * 60, '2026-12-16'); // Wednesday 2pm, >15 km skips auto
    assert.deepEqual(goa.options.map((o) => o.mode), ['Taxi', 'Scooter rental']);
    assert.match(goa.traffic, /Usually clear/);
  });
});

describe('i18n', () => {
  it('translates static labels, regex patterns, and composite strings into Hindi', () => {
    assert.equal(tx('Plan builder'), 'प्लान बिल्डर');
    assert.equal(tx('Day 3'), 'दिन 3');
    assert.equal(tx('River rafting · Shivpuri → NIM Beach, 16 km'), 'रिवर राफ्टिंग · शिवपुरी → NIM बीच, 16 km');
    assert.equal(makeT('en')('Plan builder'), 'Plan builder');
    assert.equal(makeT('hi')('Plan builder'), 'प्लान बिल्डर');
  });
});
