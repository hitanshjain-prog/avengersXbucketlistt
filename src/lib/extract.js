import { KEYWORDS, STAYS, ORIGIN_ALIASES, STAY_LIST } from '../data/catalog.js';

const ORIGIN_LIST = Object.entries(ORIGIN_ALIASES).flatMap(([k, names]) => names.map((n) => [n, k])).sort((a, b) => b[0].length - a[0].length);

// Reads a customer's WhatsApp / Instagram messages and returns each detail it found,
// with the exact words it came from. Anything not found is left out, so the form
// can show it as "not in message" instead of guessing.
// In production, swap this for an LLM call that returns the same shape.

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, ek: 1, do: 2, teen: 3, char: 4, paanch: 5 };
const n = (x) => (x == null ? NaN : /^\d+$/.test(x) ? +x : NUM[x.toLowerCase()] ?? NaN);
const NUMW = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
const to24 = (h, m, ap) => `${String((+h % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:${m || '00'}`;

export function extract(text, today = new Date()) {
  const f = {}; let r;
  const put = (key, value, quote) => { if (f[key] == null) f[key] = { value, quote: quote.trim() }; };

  // Who
  if ((r = text.match(new RegExp(`(-?\\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\s*(people|persons|person|friends|members|ppl|pax|log|of us|girls|boys|guys|adults|colleagues|students|family members|travellers|travelers|dost|dosto|doston|bande|jan|jane|members)`, 'i')))) put('size', n(r[1].replace('-', '')) * (r[1].startsWith('-') ? -1 : 1), r[0]);
  else if ((r = text.match(/\b(?:for|party of|group of|family of|total)\s+(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:days?|din|nights?|km|am|pm|kg|k\b|rs|rupees|₹|hours?|hrs?|baje|dec|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|th|st|nd|rd))/i))) put('size', n(r[1]), r[0]);
  else if ((r = text.match(/\b(solo|alone|just me)\b/i))) put('size', 1, r[0]);
  else if ((r = text.match(/\b(a couple|me and my (wife|husband|partner|gf|bf))\b/i))) put('size', 2, r[0]);
  else if ((r = text.match(/\bmy parents\b/i))) put('size', 2, r[0]);
  if ((r = text.match(/(?:aged?|ages?)\s+(\d{1,2}(?:\s*(?:,|and|&|-)\s*\d{1,2})*)/i)) || (r = text.match(/(?:are|is)\s+(\d{1,2}(?:\s*(?:,|and|&)\s*\d{1,2})+)\b/i))) put('ages', r[1].match(/\d{1,2}/g).map(Number), r[0]);
  else if ((r = [...text.matchAll(/(\d{1,2})\s*(?:yrs?|years?)(?: old)?/gi)]).length) put('ages', r.map((x) => +x[1]), r.map((x) => x[0]).join(', '));
  if ((r = text.match(/(?:[—–-]\s*|\b(?:[Ii] am|[Ii]'m|[Tt]his is|[Mm]y name is|[Mm]yself|[Nn]aam)\s+)([A-Z][a-z]{2,})\b/)) && !/^(Rishikesh|Delhi|Tapovan|Laxman|Ram|Shivpuri|Haridwar|Dehradun|Chandigarh|From|Coming|Going|Planning|Looking|Interested|Not|Here|Back|Ready|Sure)$/.test(r[1])) put('name', r[1], r[0]);
  const kg = [...text.matchAll(/(\d{2,3})\s*kg/gi)];
  if (kg.length) put('weights', kg.map((x) => +x[1]), kg.map((x) => x[0]).join(', '));

  // When
  if ((r = text.match(/\b(today|aaj)\b/i))) put('start', iso(today), r[0]);
  else if ((r = text.match(/\b(tomorrow|kal)\b/i))) put('start', iso(addDays(today, 1)), r[0]);
  else if ((r = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i)) || (r = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{1,2})(?:st|nd|rd|th)?\b/i))) {
    const day = +(r[1].match(/\d/) ? r[1] : r[2]), mon = MON.indexOf((r[1].match(/\d/) ? r[2] : r[1]).slice(0, 3).toLowerCase());
    let d = new Date(today.getFullYear(), mon, day); if (d < addDays(today, -60)) d = new Date(today.getFullYear() + 1, mon, day); // "5 Jan" in December means next year
    put('start', iso(d), r[0]);
  } else if ((r = text.match(/\b(next|this|coming)\s+weekend\b/i))) {
    const toSat = (6 - today.getDay() + 7) % 7; put('start', iso(addDays(today, toSat + (r[1].toLowerCase() === 'next' ? 7 : 0))), r[0]);
    f._weekend = r[0];
  } else if ((r = text.match(/\b(?:(next|this|coming|on)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i))) {
    let k = (DOW.indexOf(r[2].toLowerCase()) - today.getDay() + 7) % 7; if (k === 0) k = 7; if (r[1]?.toLowerCase() === 'next' && k < 7) k += 7;
    put('start', iso(addDays(today, k)), r[0]);
  }
  if ((r = text.match(new RegExp(`(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\\s-]*(days?|din|nights?)`, 'i')))) put('days', n(r[1]) + (/night/i.test(r[2]) ? 1 : 0), r[0]);
  else if ((r = text.match(/\b(day trip|one day|1 day)\b/i))) put('days', 1, r[0]);
  else if (f._weekend) put('days', 2, f._weekend);
  delete f._weekend;

  // Where
  if ((r = text.match(/\b(dehradun airport|jolly grant)\b/i))) put('origin', 'dehradunAir', r[0]);
  else if ((r = text.match(/\b(already in rishikesh|we are in rishikesh|here in rishikesh|staying here)\b/i))) put('origin', 'local', r[0]);
  else {
    // any Indian city or state; longest names first so "navi mumbai" wins over "mumbai"
    const hit = ORIGIN_LIST.find(([name]) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')}\\b`, 'i').test(text));
    if (hit) { r = text.match(new RegExp(`(from |se )?${hit[0].replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')}`, 'i')) || [hit[0]]; put('origin', hit[1], r[0]); }
  }
  if ((r = text.match(/(leav\w*|start\w*|depart\w*|land\w*|reach\w*)\s*(at|by|around)?\s*(\d{1,2})(?::(\d\d))?\s*(am|pm)/i))) put('leave', to24(r[3], r[4], r[5]), r[0]);
  else if ((r = text.match(/(\d{1,2})(?::(\d\d))?\s*(am|pm)\s+(?:on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/i))) put('leave', to24(r[1], r[2], r[3]), r[0]);
  if ((r = text.match(/(back|return\w*|head back|leave rishikesh|go back)[^.?!]*?(\d{1,2})(?::(\d\d))?\s*(am|pm)/i))) put('depart', to24(r[2], r[3], r[4]), r[0]);
  // where they stay: needs a stay word nearby ("staying in Swarg Ashram", "hotel near Tapovan", "camp in Shivpuri")
  for (const [nm, k] of STAY_LIST) {
    const esc = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if ((r = text.match(new RegExp(`\\b(stay\\w*|hotel|hostel|homestay|booked|camping|camp|resort|room|rehenge|ruk\\w*|thehr\\w*)\\b[^.?!]{0,24}?\\b${esc}\\b`, 'i')) || text.match(new RegExp(`\\b${esc}\\b[^.?!]{0,12}?\\b(mein|me)\\s+(ruk|reh|thehr)\\w*`, 'i')))) { put('stay', k, r[0]); break; }
  }
  // how they travel
  if ((r = text.match(/\b(by |in (a |our |my )?|via )?(self[- ]?drive|car|cab|taxi|own vehicle|drive|driving|bikes?|motorcycles?|motorbikes?|scooty|bus|buses|volvo|train|rail|flights?|fly|flying|plane|aeroplane)\b/i))) {
    const w = r[3].toLowerCase();
    put('travel', /flight|fly|plane/.test(w) ? 'flight' : /train|rail/.test(w) ? 'train' : /bus|volvo/.test(w) ? 'bus' : /bike|motor|scooty/.test(w) ? 'bike' : /cab|taxi/.test(w) ? 'taxi' : 'car', r[0]);
  }

  // What
  const noPickup = text.replace(/\b(pick ?up|drop)\b[^.?!]{0,30}/gi, '');
  const hits = Object.keys(KEYWORDS).map((k) => [k, noPickup.match(KEYWORDS[k])]).filter(([, m]) => m);
  const word = (m) => { const a = noPickup.slice(0, m.index).match(/[\w']*$/)[0], b = noPickup.slice(m.index + m[0].length).match(/^[\w']*/)[0]; return a + m[0] + b; };
  if (hits.length) put('interests', hits.map(([k]) => k), hits.map(([, m]) => word(m)).join(', '));
  if ((r = text.match(/\b(9\s*km|short raft\w*|brahmpuri)\b/i))) put('stretch', 'raft9', r[0]);
  else if ((r = text.match(/\b(24\s*km|long raft\w*|marine drive)\b/i))) put('stretch', 'raft24', r[0]);
  else if ((r = text.match(/\b(16\s*km|shivpuri raft\w*)\b/i))) put('stretch', 'raft16', r[0]);

  // Extras
  if ((r = text.match(/(budget|under|within|max)[^\d₹]{0,12}(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(k)?\b([^.?!]{0,14}(each|per person|pp|per head|total))?/i))) {
    const v = +r[2].replace(/,/g, '') * (r[3] ? 1000 : 1); put('budget', { amount: v, per: !/total/i.test(r[5] || '') }, r[0]);
  }
  if ((r = text.match(/\b(pick ?up|drop)\b[^.?!]{0,30}/i))) put('pickup', r[0].replace(/\?$/, ''), r[0]);
  if ((r = text.match(/\b(pure veg|vegetarian|veg only|jain|non[- ]?veg|vegan)\b/i))) put('food', r[0], r[0]);
  if ((r = text.match(/\b(non[- ]?swimmers?|first[- ]?timers?|kids?|children|senior|pregnan\w*|knee|back pain)\b/i))) put('notes', r[0], r[0]);
  if (/\?/.test(text) && (r = text.match(/[^.!?]*\?/g))) put('questions', r.map((q) => q.trim()), r.join(' '));
  return f;
}

// The fields a lead form can show, in order. `core` fields feed the plan; others are optional questions.
export const QUESTIONS = [
  { key: 'start', step: 'when', label: 'Arrival date', ask: 'Which date are you arriving?', core: true },
  { key: 'days', step: 'when', label: 'Days', ask: 'How many days will you be in Rishikesh?', core: true },
  { key: 'depart', step: 'when', label: 'Leaves Rishikesh at', ask: 'What time do you need to leave Rishikesh on the last day?', core: true },
  { key: 'origin', step: 'where', label: 'Starting from', ask: 'Where are you coming from (Delhi, Dehradun airport, Haridwar…)?', core: true },
  { key: 'leave', step: 'where', label: 'Leaves origin at', ask: 'What time will you leave from there?', core: true },
  { key: 'stay', step: 'where', label: 'Staying in', ask: 'Where are you staying in Rishikesh?', core: true },
  { key: 'name', step: 'who', label: 'Customer name', ask: 'May I have your name?', core: true },
  { key: 'size', step: 'who', label: 'Group size', ask: 'How many people are in your group?', core: true },
  { key: 'members', step: 'who', label: 'Ages and weights', ask: 'Ages of everyone, and weight for anyone doing bungee?', core: true },
  { key: 'interests', step: 'what', label: 'Wants to do', ask: 'Which activities would you like to do?', core: true },
  { key: 'stretch', step: 'what', label: 'Rafting stretch', ask: 'Do you want short (9 km), standard (16 km) or long (24 km) rafting?', core: true },
  { key: 'budget', step: 'extras', label: 'Budget per person', ask: "What's your budget per person?" },
  { key: 'pickup', step: 'extras', label: 'Pickup / drop', ask: 'Do you need pickup or drop?' },
  { key: 'food', step: 'extras', label: 'Food preference', ask: 'Any food preference (veg, Jain)?' },
  { key: 'notes', step: 'extras', label: 'Special needs', ask: 'Anyone non-swimmer, first-timer, a child or with a health concern?' },
];
// Asked automatically when missing; the operator can change this in the form settings
export const DEFAULT_ASK = ['start', 'days', 'origin', 'stay', 'size', 'interests', 'budget'];

// Demo only: what a customer might answer, so the form can be seen filling itself
export const DEMO_ANSWERS = {
  start: 'arriving on Saturday', days: '2 days', depart: 'need to head back by 4pm', origin: 'coming from Delhi', leave: 'leaving at 7am',
  stay: 'staying in Tapovan', name: "I'm Riya", size: 'we are 4 people', members: 'ages 24, 26, 29 and 31', interests: 'want rafting and the camp night',
  stretch: '16 km rafting', budget: 'budget 2500 each', pickup: 'pickup from Tapovan please', food: 'veg only', notes: 'one of us is a non-swimmer',
};

export const STEPS = [['when', 'When'], ['where', 'Where'], ['who', 'Who'], ['what', 'What'], ['extras', 'Extras'], ['review', 'Review']];

// Merge what was found into the form. Fields the operator already edited are kept.
export function applyFound(state, meta, found, profileName) {
  const s = { ...state }; const fields = { ...meta.fields };
  const keep = (k) => fields[k]?.src === 'edited';
  const set = (k, patch, quote) => { if (keep(k)) return; Object.assign(s, patch); fields[k] = { src: 'msg', quote }; };
  const unset = (k) => { if (!keep(k) && fields[k]?.src !== 'msg') fields[k] = { src: 'default' }; };

  if (!keep('name')) {
    if (found.name) set('name', { name: found.name.value }, found.name.quote);
    else if (profileName) { s.name = profileName; fields.name = { src: 'profile', quote: profileName }; } else unset('name');
  }
  for (const k of ['start', 'days', 'depart', 'origin', 'leave', 'stay', 'interests', 'stretch']) found[k] ? set(k, { [k]: found[k].value }, found[k].quote) : unset(k);
  if (found.size) set('size', { size: found.size.value }, found.size.quote); else unset('size');
  if (!keep('members')) {
    const size = s.size; const members = Array.from({ length: size }, (_, i) => s.members[i] || { a: 25, w: 70 });
    const ages = found.ages?.value || [], weights = found.weights?.value || [];
    ages.forEach((a, i) => { const j = size - ages.length + i; if (j >= 0) members[j] = { ...members[j], a }; });
    weights.forEach((w, i) => { const j = size - weights.length + i; if (j >= 0) members[j] = { ...members[j], w }; });
    s.members = members; fields.members = ages.length || weights.length ? { src: 'msg', quote: [found.ages?.quote, found.weights?.quote].filter(Boolean).join(' · '), partial: true } : { src: 'default' };
  }
  for (const k of ['budget', 'pickup', 'food', 'notes']) found[k] ? set(k, { [k]: found[k].value }, found[k].quote) : unset(k);
  return { state: s, meta: { ...meta, fields, questions: found.questions?.value || [] } };
}

// Short message asking the customer only for what's missing.
export function askMessage({ name, missing, custom, lang }) {
  const qs = [...missing.map((q) => q.ask), ...custom];
  if (!qs.length) return '';
  const hi = lang === 'hi', first = (name || '').split(/[ ._]/)[0];
  const head = hi ? `नमस्ते${first ? ' ' + first : ''}! आपका प्लान बनाने के लिए बस ये बता दीजिए:` : `Hi${first ? ' ' + first : ''}! To put your plan together, could you share:`;
  return `${head}\n${qs.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n${hi ? 'धन्यवाद 🙏' : 'Thanks! 🙏'}`;
}
