// The customer-facing assistant for one operator (Ganga Adventures, made up).
// Wraps the form-filling agent in callAgent.js with the rules the operator needs:
//  - answers only from the operator's data: activities, prices, live seats, rules
//  - never offers a slot that is full or not on sale; holds seats in the database
//  - safety, health, refund and complaint questions go to a human
//  - remembers each customer by phone number and updates when they change their mind
import { ACTIVITIES, OPTIONS, KEYWORDS, INTERESTS } from '../data/catalog.js';
import { newCall, respond, setContext, hear, merge, echo, askNext, missingKeys, say, ASK, HI_ACT } from './callAgent.js';
import { extract } from './extract.js';
import { rupees, shortName, fmtTime, toMin } from './planner.js';
import { rpc, loadInventory } from './db.js';

export const OPERATOR = { name: 'Ganga Adventures', place: 'Tapovan, Rishikesh', hours: '7 am – 9 pm' };
const ASK_KEYS = ['start', 'days', 'origin', 'stay', 'size', 'interests', 'budget'];

// What goes to a person, never answered by the AI
const RULES = [
  ['safety', /\b(safe|safety|risk|danger|accident|drown|swim|swimmer|life ?jacket|helmet|injur|died|death)\w*/i],
  ['health', /\b(health|medical|heart|bp|blood pressure|asthma|diabet|pregnan|surgery|knee|back pain|spine|epilep|disab|wheelchair|medicine|\d{2,3}\s*kg|weight limit|overweight|age limit|too old|senior)\w*/i],
  ['refund', /\b(refund|cancel|money back|charged|deduct|chargeback|reschedul)\w*/i],
  ['complaint', /\b(complain|complaint|rude|cheat|fraud|scam|bad experience|worst)\w*/i],
  ['person', /\b(talk|speak|connect|call)\b[^.?!]*\b(human|person|someone|agent|manager|staff|team|owner)\b|\b(real person|human being|insaan|kisi se baat|call me)\b/i],
];
const HANDOVER = {
  en: (r) => `${r === 'person' ? 'Sure.' : 'That’s one our team should answer, not me.'} I’ve passed it on, and someone will reply right here shortly.`,
  hi: () => 'यह सवाल हमारी टीम ही जवाब देगी। मैंने उन्हें भेज दिया है, वे जल्द यहीं जवाब देंगे।',
  hg: () => 'Ye sawaal hamari team hi answer karegi. Maine unhe bhej diya hai, wo jaldi yahin reply karenge.',
};
const PRICE = /\b(price|prices|cost|rate|rates|charges?|fees?|kitna|kitne ka|kitne ki|how much|paisa|rupees?)\b/i;
const AVAIL = /\b(availab\w*|slots?|seats?|timings?|time ?table|khali|open on|free on|book(ing)? for|kab)\b/i;
const NEXTKEY = (c) => missingKeys(c)[0];

const catOf = (k) => ACTIVITIES[k].cat;
const optionFor = (k) => { const L = OPTIONS[k] || []; return L.find((o) => o.op === 'own') || L[0] || ACTIVITIES[k]; };
const label = (k, L) => (L === 'hi' ? HI_ACT[shortName(k)] || shortName(k) : ACTIVITIES[k].name.replace(' · ', ', '));
const matchActs = (text) => {
  const cats = Object.keys(KEYWORDS).filter((c) => KEYWORDS[c].test(text));
  return Object.keys(ACTIVITIES).filter((k) => cats.includes(catOf(k)));
};

function priceAnswer(text, c) {
  const acts = matchActs(text); if (!acts.length) return null;
  const L = c.lang, n = c.meta.fields.size ? c.state.size : 0;
  const parts = acts.map((k) => {
    const o = optionFor(k); if (!o.p) return `${label(k, L)}: ${L === 'hi' ? 'मुफ़्त' : 'free'}`;
    return `${label(k, L)}: ${rupees(o.p)}${L === 'hi' ? ' प्रति व्यक्ति' : ' per person'}${o.vid ? ` (video +${rupees(o.vid)})` : o.vid === 0 ? ' (video included)' : ''}${n > 1 ? `, ${rupees(o.p * n)} for ${n}` : ''}`;
  });
  return parts.join('. ') + '.';
}

function availAnswer(text, c, inv) {
  const acts = matchActs(text).filter((k) => Object.keys(inv).some((x) => x.startsWith(k + '|')));
  if (!acts.length) return null;
  const day = extract(text).start?.value || (c.meta.fields.start ? c.state.start : null);
  if (!day) return { text: c.lang === 'hi' ? 'किस तारीख के लिए देखूँ?' : c.lang === 'hg' ? 'Kis date ke liye dekhoon?' : 'Which date should I check?', ask: true };
  const need = c.meta.fields.size ? c.state.size : 1;
  const nice = new Date(day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const out = acts.map((k) => {
    const rows = Object.entries(inv).filter(([x]) => x.startsWith(`${k}|${day}|`)).map(([x, r]) => [x.split('|')[2], r.capacity - r.held]);
    if (!rows.length) return `${label(k, c.lang)}: not running on ${nice}`;
    return `${label(k, c.lang)} on ${nice}: ` + rows.map(([t, left]) => `${fmtTime(toMin(t))} ${left >= need ? `${left} seats left` : left > 0 ? `only ${left} left` : 'full'}`).join(', ');
  });
  return { text: out.join('. ') + '.' };
}

// Start a conversation; returning customers keep what they told us last time
export function startCall({ profile = {}, phone, lang = 'en', returning, base }) {
  let c = newCall({ base, askKeys: ASK_KEYS, lang: profile.lang || lang, phone, business: OPERATOR.name });
  if (returning && profile.name) {
    const keep = {};
    for (const k of ['name', 'size', 'origin', 'originName', 'stay', 'interests']) if (profile[k] != null) { c.state[k] = profile[k]; keep[k] = { src: 'memory', quote: 'last visit' }; }
    if (profile.size) c.state.members = Array.from({ length: profile.size }, (_, i) => profile.members?.[i] || { a: 25, w: 70 });
    c.meta.fields = { ...c.meta.fields, ...keep };
    const L = c.lang, bits = echo({ ...c, state: c.state }, ['size', 'origin', 'stay']).replace(/^(Got it|Theek hai|ठीक है): /, '').replace(/[.।]$/, '');
    const hello = L === 'hi' ? `फिर से स्वागत है, ${profile.name} जी! पिछली बार की जानकारी याद है: ${bits}।` : L === 'hg' ? `Welcome back ${profile.name} ji! Pichli baar ki details yaad hain: ${bits}.` : `Welcome back, ${profile.name}! I still have your details from last time: ${bits}.`;
    c = askNext({ ...c, says: [hello] });
    c.phase = 'collect';
  }
  return c;
}

export const profileOf = (c, phone) => ({
  phone, name: c.state.name || null, lang: c.lang,
  ...(c.meta.fields.size ? { size: c.state.size, members: c.state.members } : {}),
  ...(c.meta.fields.origin ? { origin: c.state.origin, originName: c.state.originName } : {}), ...(c.meta.fields.stay ? { stay: c.state.stay } : {}),
  ...(c.meta.fields.interests ? { interests: c.state.interests } : {}), ...(c.booking ? { lastBooking: c.booking.id } : {}),
});

// One customer message in; returns the new state plus what to store
export async function turn(call, text, { faqs, conversationId }) {
  const promises = [], tickets = [];
  let status = call.phase === 'done' && call.outcome === 'booked' ? 'booked' : 'open';
  let inv = {};
  try { inv = await loadInventory(); } catch { /* answer without live seats; holds will still be checked by the database */ }
  setContext({ inv });
  let c = { ...call, says: [] };
  const cont = (x) => { const k = x.phase === 'confirm' ? null : NEXTKEY(x); return k ? ASK[x.lang][k] : x.phase === 'confirm' ? say(x.lang, 'confirmAgain') : null; };

  // 1. Rules first: safety, health, refunds, complaints, "talk to a person"
  const rule = RULES.find(([, re]) => re.test(text));
  if (rule) {
    // still pick up any trip details in the same message (e.g. "we are 5, is it safe?")
    const m = merge({ ...c, lang: c.lang }, hear(text, null));
    c = { ...m, says: [HANDOVER[c.lang](rule[0])] };
    tickets.push({ reason: rule[0], question: text });
    promises.push({ kind: 'handover', text: `Told the customer the team will reply (${rule[0]}).` });
    if (rule[0] === 'person') status = 'human';
    const next = cont(c); if (next && rule[0] !== 'person') c.says.push(c.lang === 'en' ? `Meanwhile, ${next.charAt(0).toLowerCase() + next.slice(1)}` : next);
    return { call: c, status, promises, tickets };
  }

  // 2. Straight questions about prices or seats, answered from the operator's data
  const isQ = /\?|^(what|how|is|are|do|does|can|kya|kitna|when|kab)\b/i.test(text.trim());
  if (PRICE.test(text) && (isQ || !NEXTKEY(c) || c.phase === 'intent')) {
    const a = priceAnswer(text, c);
    if (a) {
      const m = merge(c, hear(text, null)); c = { ...m, says: [a] };
      promises.push({ kind: 'price', text: a });
      const next = cont(c); c.says.push(next || (c.lang === 'en' ? 'Want me to plan your trip? Tell me your dates and group size.' : 'Trip plan banaun? Date aur kitne log batao.'));
      if (c.phase === 'intent') c.phase = 'collect', c.lastKey = NEXTKEY(c);
      return { call: c, status, promises, tickets };
    }
  }
  if (AVAIL.test(text) && isQ) {
    const a = availAnswer(text, c, inv);
    if (a) {
      const m = merge(c, hear(text, null)); c = { ...m, says: [a.text] };
      if (!a.ask) promises.push({ kind: 'availability', text: a.text });
      const next = cont(c); if (next && !a.ask) c.says.push(next);
      return { call: c, status, promises, tickets };
    }
  }

  // 3. Already booked: a change of mind releases the hold and re-plans
  if (c.phase === 'done' && c.outcome === 'booked') {
    const m = merge(c, hear(text, null));
    if (m.got.length) {
      await rpc('tf_release', { p_conv: conversationId }).catch(() => {});
      const n = askNext({ ...m, phase: 'collect', outcome: null, booking: null, says: [(c.lang === 'en' ? 'No problem, I’ve released your old hold. ' : 'Koi baat nahi, purana hold hata diya. ') + echo(m, m.got.filter((k) => k !== 'members'))] });
      if (n.phase === 'confirm') promises.push({ kind: 'quote', text: n.quote.text });
      return { call: n, status: 'open', promises, tickets };
    }
    c.says.push(c.lang === 'en' ? `Your booking ${c.booking.id} is held. Want to change the date, group size or activities? Just tell me.` : `Aapki booking ${c.booking.id} hold hai. Date, log ya activities badalni ho toh bata do.`);
    return { call: c, status, promises, tickets };
  }

  // 4. Saying yes to a quote: hold the seats in the database (all or nothing)
  if (c.phase === 'confirm' && /\b(yes|yeah|yep|sure|ok(ay)?|confirm|book|hold|go ahead|haan|han|ha|ji|theek|kar do|kardo|done)\b/i.test(text) && !/\b(no|nahi|nahin|change|wait)\b/i.test(text)) {
    const items = c.quote?.items || [];
    try {
      const h = items.length ? await rpc('tf_hold', { p_conv: conversationId, p_items: items, p_total: Math.round(c.quote.total) }) : { id: null };
      const until = h.expires_at ? new Date(h.expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
      const line = c.lang === 'hi' ? `हो गया! बुकिंग ID ${h.id}। आपकी सीटें ${until} तक होल्ड हैं। हमारी टीम पेमेंट की जानकारी भेजेगी (डेमो: कोई असली पेमेंट नहीं)।`
        : c.lang === 'hg' ? `Ho gaya! Booking ID ${h.id}. Seats ${until} tak hold hain. Team payment details bhejegi (demo: koi real payment nahi).`
        : `Done! Booking ID ${h.id}. Your seats are held until ${until}. Our team will send payment details (demo: no real payment is taken).`;
      c = { ...c, phase: 'done', outcome: 'booked', booking: { id: h.id, total: c.quote.total, expires_at: h.expires_at }, says: [line] };
      promises.push({ kind: 'hold', text: `Held ${h.id} until ${until}: ${items.map((i) => `${shortName(i.activity)} ${i.day} ${i.time} × ${i.seats}`).join('; ')}. Total ${rupees(c.quote.total)}.` });
      return { call: c, status: 'booked', promises, tickets };
    } catch (e) {
      // someone took the seats meanwhile: re-plan with fresh numbers, never promise the old slot
      setContext({ inv: await loadInventory().catch(() => inv) });
      const n = askNext({ ...c, says: [c.lang === 'en' ? 'Sorry, one of those slots just filled up. Here’s the updated plan:' : 'Sorry, ek slot abhi bhar gaya. Naya plan:'] });
      if (n.quote) promises.push({ kind: 'quote', text: n.quote.text });
      return { call: n, status, promises, tickets };
    }
  }

  // 5. Everything else: the form-filling conversation
  const n = respond(c, text, { faqs });
  if (n.phase === 'confirm' && n.says.some((x) => /Total|कुल/.test(x))) promises.push({ kind: 'quote', text: n.quote.text });
  if (n.phase === 'done') {
    // the chat never hangs up: a hand-over becomes a ticket and the conversation stays open
    tickets.push({ reason: n.outcome === 'ticket' ? 'refund' : 'other', question: `${n.reason || 'Needs a person'}: "${text}"` });
    return { call: { ...n, phase: 'collect', outcome: null, misses: 0 }, status: 'human', promises, tickets };
  }
  return { call: n, status, promises, tickets };
}

export const suggestions = (c) => {
  if (!c) return [];
  if (c.phase === 'confirm') return c.lang === 'en' ? ['Yes, hold it', 'Change the date', 'Make it 1 more person'] : ['Haan, hold kar do', 'Date badalni hai'];
  if (c.phase === 'done' && c.outcome === 'booked') return ['Move it to Sunday', 'Add 1 more person', 'What should we carry?'];
  const k = missingKeys(c)[0];
  return {
    start: ['This Saturday', 'Tomorrow', '20 Dec'], days: ['1 day', '2 days', '3 days'], origin: ['From Delhi', 'From Mumbai', 'From Bengaluru', 'Already in Rishikesh'],
    stay: ['Tapovan', 'Laxman Jhula', 'Shivpuri camp'], size: ['2', '4', '6'], interests: ['Rafting', 'Rafting and bungee', 'Rafting, camping, aarti'],
    budget: ['₹1500 each', '₹3000 each', '₹5000 each'], name: [],
  }[k] || ['Rafting price?', 'Seats this Saturday?', 'Plan a trip'];
};
export { INTERESTS };
