import { KEYWORDS, STAYS } from '../data/catalog.js';

// Pulls booking details out of a pasted WhatsApp message with simple rules.
// In production, swap this for an LLM call that returns the same shape.
export function parseEnquiry(text, prev) {
  const s = { ...prev }; let r;
  if ((r = text.match(/(\d+)\s*(people|persons|friends|members|ppl|pax|log|of us)/i))) s.size = +r[1];
  if ((r = text.match(/(\d+)\s*(days|din|nights)/i))) s.days = Math.min(7, +r[1]);
  if (/dehradun airport|flight|flying/i.test(text)) s.origin = 'dehradunAir';
  else if (/delhi/i.test(text)) s.origin = 'delhi';
  else if (/chandigarh/i.test(text)) s.origin = 'chandigarh';
  else if (/haridwar/i.test(text)) s.origin = 'haridwar';
  else if (/dehradun/i.test(text)) s.origin = 'dehradun';
  if ((r = text.match(/leav\w*\s*(at\s*)?(\d{1,2})(:(\d\d))?\s*(am|pm)/i))) {
    const h = (+r[2] % 12) + (r[5].toLowerCase() === 'pm' ? 12 : 0);
    s.leave = `${String(h).padStart(2, '0')}:${r[4] || '00'}`;
  }
  for (const k of Object.keys(STAYS)) if (new RegExp(STAYS[k].split(' ')[0], 'i').test(text)) s.stay = k;
  s.interests = Object.keys(KEYWORDS).filter((k) => KEYWORDS[k].test(text));
  if ((r = text.match(/[—-]\s*([A-Z][a-z]+)\s*$/))) s.name = r[1];
  const members = Array.from({ length: s.size }, (_, i) => prev.members[i] || { a: 25, w: 70 });
  [...text.matchAll(/(\d{2,3})\s*kg/gi)].map((x) => +x[1]).forEach((w, i) => {
    const j = members.length - 1 - i; if (j >= 0) members[j] = { ...members[j], w };
  });
  s.members = members;
  return s;
}
