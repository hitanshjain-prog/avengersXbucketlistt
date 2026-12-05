// The customer-facing assistant for one operator (Ganga Adventures, made up).
// Wraps the form-filling agent in callAgent.js with the rules the operator needs:
//  - answers only from the operator's data: activities, prices, live seats, rules
//  - never offers a slot that is full or not on sale; holds seats in the database
//  - safety, health, refund and complaint questions go to a human
//  - remembers each customer by phone number and updates when they change their mind
import { ACTIVITIES, OPTIONS, KEYWORDS, INTERESTS } from '../data/catalog.js';
import { newCall, respond, setContext, hear, merge, echo, askNext, missingKeys, say, ASK, HI_ACT, askText } from './callAgent.js';
import { extract } from './extract.js';
import { rupees, shortName, fmtTime, toMin } from './planner.js';
import { stayLabel } from './callAgent.js';
import { rpc, loadInventory } from './db.js';

// ---------- Trip companion: keeps talking after booking until the trip is done ----------
const atMs = (day, mins) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, Math.floor(mins / 60), mins % 60).getTime(); };
export function buildJourney(items, stay) {
  const cps = [], seen = new Set();
  const list = items.filter((i) => i.seats && ACTIVITIES[i.activity]).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  if (!list.length) return null;
  const first = list[0];
  cps.push({ id: 'eve', kind: 'eve', at: atMs(first.day, -5 * 60), item: 0 }); // 7 pm the evening before
  list.forEach((it, i) => {
    const start = toMin(it.time), dur = ACTIVITIES[it.activity].d;
    if (!seen.has(it.day) && i > 0) cps.push({ id: 'eve' + i, kind: 'eve', at: atMs(it.day, -5 * 60), item: i });
    seen.add(it.day);
    cps.push({ id: 'leave' + i, kind: 'leave', at: atMs(it.day, start - (it.mins || 0) - 40), item: i });
    cps.push({ id: 'arrive' + i, kind: 'arrive', at: atMs(it.day, start - 10), item: i });
    cps.push({ id: 'after' + i, kind: 'after', at: atMs(it.day, start + dur + 20), item: i });
  });
  cps.sort((a, b) => a.at - b.at);
  return { stage: 'booked', items: list, stay, checkpoints: cps.map((c) => ({ ...c, done: false })), log: [] };
}
const nice = (it) => `${shortName(it.activity)} at ${fmtTime(toMin(it.time))}`;
function checkpointText(j, cp, L) {
  const it = j.items[cp.item], leaveBy = fmtTime(toMin(it.time) - (it.mins || 0) - 10);
  const day = new Date(it.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  const cat = ACTIVITIES[it.activity].cat;
  const carry = { rafting: ['quick-dry clothes, a spare set, sandals with a back strap and a photo ID', 'जल्दी सूखने वाले कपड़े, एक जोड़ी और, पट्टे वाली चप्पल और फोटो ID', 'quick-dry kapde, extra set, strap wali chappal aur photo ID'],
    kayak: ['quick-dry clothes, a spare set and sandals with a back strap', 'जल्दी सूखने वाले कपड़े, एक जोड़ी और, पट्टे वाली चप्पल', 'quick-dry kapde, extra set aur strap wali chappal'],
    bungee: ['comfortable clothes, closed shoes and a photo ID; eat light', 'आरामदायक कपड़े, बंद जूते और फोटो ID; हल्का खाएँ', 'comfortable kapde, band joote aur photo ID; halka khana'],
    swing: ['comfortable clothes, closed shoes and a photo ID; eat light', 'आरामदायक कपड़े, बंद जूते और फोटो ID; हल्का खाएँ', 'comfortable kapde, band joote aur photo ID; halka khana'],
    paragliding: ['closed shoes, a windcheater and a photo ID; eat light', 'बंद जूते, विंडचीटर और फोटो ID; हल्का खाएँ', 'band joote, windcheater aur photo ID; halka khana'],
    parasailing: ['swimwear or quick-dry clothes, sunscreen and a photo ID', 'जल्दी सूखने वाले कपड़े, सनस्क्रीन और फोटो ID', 'quick-dry kapde, sunscreen aur photo ID'],
    jetski: ['swimwear or quick-dry clothes, sunscreen and a photo ID', 'जल्दी सूखने वाले कपड़े, सनस्क्रीन और फोटो ID', 'quick-dry kapde, sunscreen aur photo ID'],
    scuba: ['swimwear, a towel and a photo ID; no heavy meal before', 'स्विमवियर, तौलिया और फोटो ID; पहले भारी खाना नहीं', 'swimwear, towel aur photo ID; pehle heavy khana nahi'],
    zipline: ['closed shoes and comfortable clothes', 'बंद जूते और आरामदायक कपड़े', 'band joote aur comfortable kapde'],
    atv: ['closed shoes, sunglasses and a photo ID', 'बंद जूते, धूप का चश्मा और फोटो ID', 'band joote, sunglasses aur photo ID'],
    balloon: ['a warm layer (dawn is cold), a cap and a photo ID', 'गरम कपड़ा, टोपी और फोटो ID', 'garam layer, cap aur photo ID'],
    safari: ['a warm layer, a cap and a photo ID; earth-tone clothes help', 'गरम कपड़ा, टोपी और फोटो ID', 'garam layer, cap aur photo ID'],
    camp: ['a warm layer, a torch and mosquito repellent', 'गरम कपड़ा, टॉर्च और मच्छर भगाने वाली क्रीम', 'garam kapda, torch aur mosquito repellent'],
    sunrise: ['a warm jacket; it is cold before dawn', 'गरम जैकेट; सुबह ठंड होती है', 'garam jacket; subah thand hoti hai'],
  }[cat] || ['comfortable clothes, water and a photo ID', 'आरामदायक कपड़े, पानी और फोटो ID', 'comfortable kapde, paani aur photo ID'];
  const T = {
    eve: { en: `Reminder for ${day}: ${nice(it)}. Meet at ${it.meet}${it.mins ? `, ${it.mins} min from ${it.from}, so leave by ${leaveBy}` : ''}. Carry ${carry[0]}. Reply OK to confirm, or tell me if anything changed.`,
      hi: `${day} की याद: ${nice(it)}। ${it.meet} पर मिलें${it.mins ? `, ${it.from} से ${it.mins} मिनट, ${leaveBy} तक निकलें` : ''}। ${carry[1]} लाएँ। ठीक है तो OK लिखें।`,
      hg: `${day} ka reminder: ${nice(it)}. ${it.meet} pe milna${it.mins ? `, ${it.from} se ${it.mins} min, ${leaveBy} tak nikalna` : ''}. ${carry[2]} laana. Theek hai toh OK likho.` },
    leave: { en: `Time to head out for ${nice(it)}: leave ${it.from} by ${leaveBy} to reach ${it.meet} on time. Reply “on the way” when you leave.`,
      hi: `${nice(it)} के लिए निकलने का समय: ${it.meet} समय पर पहुँचने के लिए ${leaveBy} तक ${it.from} से निकलें। निकलते ही “on the way” लिखें।`,
      hg: `${nice(it)} ke liye nikalne ka time: ${leaveBy} tak ${it.from} se niklo. Nikalte hi “on the way” likho.` },
    arrive: { en: `Have you reached ${it.meet}? Reply “reached” and I’ll tell your guide. Running late? Just tell me.`,
      hi: `क्या आप ${it.meet} पहुँच गए? “reached” लिखें, मैं गाइड को बता दूँगी। देर हो रही हो तो बताइए।`,
      hg: `${it.meet} pahunch gaye? “reached” likho, main guide ko bata dungi. Late ho rahe ho toh batao.` },
    after: { en: `How was ${shortName(it.activity)}? Rate it 1 to 5. Your photos and video will come on WhatsApp.`,
      hi: `${shortName(it.activity)} कैसा रहा? 1 से 5 में रेटिंग दें। फ़ोटो और वीडियो WhatsApp पर आएँगे।`,
      hg: `${shortName(it.activity)} kaisa raha? 1 se 5 mein rating do. Photos aur video WhatsApp pe aayenge.` },
  };
  return T[cp.kind][L] || T[cp.kind].en;
}
const pending = (j) => j.checkpoints.filter((c) => !c.done);
// Post every check-in that is due (or the next one, when the demo skips ahead)
export function dueCheckins(call, { now = Date.now(), force = false } = {}) {
  const j = call?.journey; if (!j || j.stage === 'complete') return null;
  const due = pending(j).filter((c) => c.at <= now);
  const list = due.length ? [due[due.length - 1]] : force && pending(j)[0] ? [pending(j)[0]] : [];
  if (!list.length) return null;
  const cp = list[0];
  const checkpoints = j.checkpoints.map((c) => (c.at <= cp.at ? { ...c, done: true } : c)); // older ones are skipped, not spammed
  const says = [checkpointText(j, cp, call.lang)];
  const nj = { ...j, checkpoints, stage: cp.kind === 'after' && !pending({ checkpoints }).length ? 'rating' : cp.kind === 'eve' ? 'reminded' : cp.kind === 'leave' ? 'leaving' : cp.kind === 'arrive' ? 'arriving' : 'rating', current: cp.item };
  return { call: { ...call, journey: nj, says }, promises: [{ kind: 'checkin', text: says[0] }] };
}
export const journeySteps = (j) => j ? j.items.map((it, i) => ({ label: nice(it), day: it.day, steps: ['leave', 'arrive', 'after'].map((k) => ({ k, done: !!j.checkpoints.find((c) => c.kind === k && c.item === i)?.done || (k === 'arrive' && j.reached?.includes(i)) })) })) : [];

// The operator the customer is talking to (changes with the destination they pick)
export const OPERATOR = { name: 'Ganga Adventures', place: 'Tapovan, Rishikesh', hours: '7 am – 9 pm', dest: 'rishikesh' };
export const setOperator = (o) => Object.assign(OPERATOR, o);
const ASK_KEYS = ['start', 'days', 'origin', 'stay', 'size', 'interests', 'budget'];

// What goes to a person, never answered by the AI
export const RULES = [
  ['safety', /\b(safe|safety|risk|danger|accident|drown|swim|swimmer|life ?jacket|helmet|injur|died|death)\w*/i],
  ['health', /\b(health|medical|heart|bp|blood pressure|asthma|diabet|pregnan|surgery|knee|back pain|spine|epilep|disab|wheelchair|medicine|\d{2,3}\s*kg|weight limit|overweight|age limit|too old|senior)\w*/i],
  ['refund', /\b(refund|cancel|money back|charged|deduct|chargeback|reschedul)\w*/i],
  ['complaint', /\b(complain|complaint|rude|cheat|fraud|scam|bad experience|worst)\w*/i],
  ['person', /\b(talk|speak|connect|call)\b[^.?!]*\b(human|person|someone|agent|manager|staff|team|owner)\b|\b(real person|human being|insaan|kisi se baat|call me)\b/i],
];
export const HANDOVER = {
  en: (r) => `${r === 'person' ? 'Sure.' : 'That’s one our team should answer, not me.'} I’ve passed it on, and someone will reply right here shortly.`,
  hi: () => 'यह सवाल हमारी टीम ही जवाब देगी। मैंने उन्हें भेज दिया है, वे जल्द यहीं जवाब देंगे।',
  hg: () => 'Ye sawaal hamari team hi answer karegi. Maine unhe bhej diya hai, wo jaldi yahin reply karenge.',
};
const PRICE = /\b(price|prices|cost|rate|rates|charges?|fees?|kitna|kitne ka|kitne ki|how much|paisa|rupees?)\b/i;
const AVAIL = /\b(availab\w*|slots?|seats?|timings?|time ?table|khali|open on|free on|book(ing)? for|kab)\b/i;
const NEXTKEY = (c) => missingKeys(c)[0];
const NOT_OFFERED = /\b(paragliding|para ?gliding|scuba|diving|sky ?diving|zip ?line|zipline|ziplining|flying fox|rock climbing|rappelling|river crossing|safari|jungle safari|hot air balloon|snorkel\w*|surfing|skiing|ski|cycling|biking|atv|quad|horse riding|elephant|cruise|boating|paintball|go ?kart\w*|helicopter)\b/i;
const OFFER_Q = /\b(do you (have|offer|do|organi[sz]e|run)|is there|are there|can (i|we) (do|try|book)|available|offer)\b/i;
const OFFERS = { en: 'We offer river rafting (9, 16 or 24 km), bungee jumping, giant swing, kayaking, Kunjapuri sunrise trip, yoga, Neer Garh waterfall hike, riverside camping, and the Ganga Aarti.', hi: 'हम राफ्टिंग (9, 16 या 24 km), बंजी जंप, जायंट स्विंग, कयाकिंग, कुंजापुरी सूर्योदय, योग, नीर गढ़ झरना ट्रेक, कैंपिंग और गंगा आरती कराते हैं।', hg: 'Hum rafting (9, 16 ya 24 km), bungee, giant swing, kayaking, Kunjapuri sunrise, yoga, Neer Garh waterfall trek, camping aur Ganga Aarti karwate hain.' };

const catOf = (k) => ACTIVITIES[k].cat;
const optionFor = (k) => { const L = OPTIONS[k] || []; return L.find((o) => o.op === 'own') || L[0] || ACTIVITIES[k]; };
const label = (k, L) => (L === 'hi' ? HI_ACT[shortName(k)] || shortName(k) : ACTIVITIES[k].name.replace(' · ', ', '));
const matchActs = (text) => {
  const cats = Object.keys(KEYWORDS).filter((c) => KEYWORDS[c].test(text));
  return Object.keys(ACTIVITIES).filter((k) => !ACTIVITIES[k].place && cats.includes(catOf(k)));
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
export function startCall({ profile = {}, phone, lang = 'en', returning, base, name }) {
  let c = newCall({ base, askKeys: ASK_KEYS, lang: profile.lang || lang, phone, name: name || undefined, business: OPERATOR.name });
  c.order = ['name', 'start', 'days', 'origin', 'travel', 'leave', 'stay', 'size', 'interests', 'budget'];
  if (returning && profile.name) {
    const keep = {};
    for (const k of ['name', 'size', 'origin', 'originName', 'cityKey', 'travel', 'stay', 'stayName', 'interests']) if (profile[k] != null) { c.state[k] = profile[k]; if (c.order.includes(k)) keep[k] = { src: 'memory', quote: 'last visit' }; }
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
  ...(c.meta.fields.origin ? { origin: c.state.origin, originName: c.state.originName, cityKey: c.state.cityKey } : {}), ...(c.meta.fields.travel ? { travel: c.state.travel } : {}), ...(c.meta.fields.stay ? { stay: c.state.stay, stayName: c.state.stayName } : {}),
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
  const cont = (x) => { const k = x.phase === 'confirm' ? null : NEXTKEY(x); return k ? askText(x, k) : x.phase === 'confirm' ? say(x.lang, 'confirmAgain') : null; };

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

  // 2. Things we don't offer, or "what do you have?": answer from the operator's list, never invent
  const isQ0 = /\?|^(what|how|is|are|do|does|can|kya|kitna|when|kab)\b/i.test(text.trim());
  const nope = text.match(NOT_OFFERED);
  if (nope && !matchActs(text).length) {
    const L = c.lang, act = nope[0].toLowerCase();
    c = { ...merge(c, hear(text, null)), says: [{ en: `Sorry, we don’t offer ${act}.`, hi: `माफ़ कीजिए, ${act} हम नहीं कराते।`, hg: `Sorry, ${act} hum nahi karwate.` }[L], OFFERS[L]] };
    promises.push({ kind: 'price', text: `Told the customer we don't offer ${act}.` });
    const next = cont(c); if (next) c.says.push(next);
    return { call: c, status, promises, tickets };
  }
  if ((OFFER_Q.test(text) || /\b(what|which) (activities|things|adventures)\b|\b(activities|options) (list|available)\b/i.test(text)) && !matchActs(text).length && isQ0) {
    c = { ...c, says: [OFFERS[c.lang]] };
    const next = cont(c); if (next) c.says.push(next);
    return { call: c, status, promises, tickets };
  }

  // 3. Straight questions about prices or seats, answered from the operator's data
  const isQ = /\?|^(what|how|is|are|do|does|can|kya|kitna|when|kab)\b/i.test(text.trim());
  if (PRICE.test(text) && (isQ || !NEXTKEY(c) || c.phase === 'intent')) {
    const a = priceAnswer(text, c) || (isQ || c.phase === 'intent' ? priceAnswer('rafting bungee swing kayak camp', c) : null);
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

  // 3a. During the trip: answer check-ins until everything is done
  const j = c.journey;
  if (c.phase === 'done' && c.outcome === 'booked' && j && j.stage !== 'complete') {
    const L = c.lang, it = j.items[j.current ?? 0], T = (en, hi, hg) => ({ en, hi, hg }[L]);
    const finishItem = () => {
      const left = pending(j).filter((x) => x.kind !== 'after' || x.item !== (j.current ?? 0));
      return left.length ? null : 'complete';
    };
    if (/\b(late|delay\w*|stuck|traffic|running behind|der ho)\b/i.test(text)) {
      tickets.push({ reason: 'other', question: `Running late for ${nice(it)}: "${text}"` });
      c = { ...c, says: [T(`No problem, I’ve told the team and your guide. If you’ll be more than 30 minutes late we’ll try to move you to the next slot and message you here.`, 'कोई बात नहीं, टीम और गाइड को बता दिया है। 30 मिनट से ज़्यादा देर हो तो अगले स्लॉट में शिफ्ट करने की कोशिश करेंगे।', 'Koi baat nahi, team aur guide ko bata diya. 30 min se zyada late ho toh next slot mein shift karne ki koshish karenge.')] };
      return { call: c, status, promises, tickets };
    }
    if (/\b(reached|arrived|we are here|i am here|we're here|pahunch\w*|aa gaye|here now)\b/i.test(text)) {
      const reached = [...new Set([...(j.reached || []), j.current ?? 0])];
      const checkpoints = j.checkpoints.map((x) => (x.kind === 'arrive' && x.item === (j.current ?? 0) ? { ...x, done: true } : x));
      c = { ...c, journey: { ...j, reached, checkpoints, stage: 'reached' }, says: [T(`Welcome! Your guide is at ${it.meet}: look for the ${OPERATOR.name} flag. Have a great time!`, `स्वागत है! आपका गाइड ${it.meet} पर है, ${OPERATOR.name} का झंडा देखें। मज़े करें!`, `Welcome! Guide ${it.meet} pe hai, ${OPERATOR.name} ka flag dekho. Enjoy!`)] };
      promises.push({ kind: 'checkin', text: `Customer reached ${it.meet} for ${nice(it)}.` });
      return { call: c, status, promises, tickets };
    }
    if (/\b(on the way|left|leaving now|nikal\w*|coming|in the cab|in the car)\b/i.test(text)) {
      c = { ...c, journey: { ...j, stage: 'on the way' }, says: [T(`Thanks! It’s about ${it.mins || 10} minutes to ${it.meet}. Reply “reached” when you get there.`, `धन्यवाद! ${it.meet} तक लगभग ${it.mins || 10} मिनट। पहुँचकर “reached” लिखें।`, `Thanks! ${it.meet} tak lagbhag ${it.mins || 10} min. Pahunch ke “reached” likho.`)] };
      promises.push({ kind: 'checkin', text: `Customer on the way to ${it.meet}.` });
      return { call: c, status, promises, tickets };
    }
    const rating = text.match(/^\s*([1-5])(\s*(\/\s*5|stars?|out of 5))?\s*[.!]?\s*$/i) || (j.stage === 'rating' && text.match(/\b(awesome|amazing|great|loved|good|fun|excellent|mast|badhiya)\b/i) && ['5']) || (j.stage === 'rating' && text.match(/\b(bad|poor|terrible|worst|not good|boring)\b/i) && ['2']);
    if (rating && ['rating', 'reached', 'arriving', 'on the way'].includes(j.stage)) {
      const r = +rating[1] || +rating[0];
      if (r <= 3) tickets.push({ reason: 'complaint', question: `Rated ${nice(it)} ${r}/5: "${text}"` });
      const done = finishItem();
      const checkpoints = j.checkpoints.map((x) => (x.item === (j.current ?? 0) ? { ...x, done: true } : x));
      const more = checkpoints.some((x) => !x.done);
      const line = r <= 3 ? T('Sorry it wasn’t great. I’ve passed this to the team and someone will call you.', 'माफ़ कीजिए। टीम को बता दिया है, वे आपसे बात करेंगे।', 'Sorry. Team ko bata diya hai, wo aapse baat karenge.')
        : T(`Thank you! So glad you enjoyed it.`, 'धन्यवाद! खुशी है कि मज़ा आया।', 'Thank you! Khushi hai ki maza aaya.');
      const end = more ? T(' I’ll check in again before your next activity.', ' अगली एक्टिविटी से पहले फिर बात करूँगी।', ' Next activity se pehle phir baat karungi.')
        : T(` That was your last activity, so your trip with ${OPERATOR.name} is complete. Hope to see you again!`, ` यह आपकी आखिरी एक्टिविटी थी। ${OPERATOR.name} के साथ आपकी ट्रिप पूरी हुई। फिर मिलेंगे!`, ` Ye aapki last activity thi. ${OPERATOR.name} ke saath trip complete. Phir milenge!`);
      c = { ...c, journey: { ...j, checkpoints, stage: more && !done ? 'between' : 'complete', ratings: [...(j.ratings || []), r] }, says: [line + end] };
      promises.push({ kind: 'checkin', text: `Rated ${nice(it)} ${r}/5.${more ? '' : ' Trip complete.'}` });
      return { call: c, status, promises, tickets };
    }
    if (/^\s*(ok|okay|yes|sure|confirmed?|done|theek|haan|ji|👍)\b/i.test(text) && j.stage === 'reminded') {
      c = { ...c, journey: { ...j, stage: 'confirmed' }, says: [T('Great, see you there!', 'बढ़िया, वहीं मिलते हैं!', 'Badhiya, wahin milte hain!')] };
      return { call: c, status, promises, tickets };
    }
  }

  // 3b. Already booked: a change of mind releases the hold and re-plans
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
      const line = c.lang === 'hi' ? `हो गया! बुकिंग ID ${h.id}। आपकी सीटें ${until} तक होल्ड हैं। हमारी टीम पुष्टि करके पेमेंट की जानकारी भेजेगी।`
        : c.lang === 'hg' ? `Ho gaya! Booking ID ${h.id}. Seats ${until} tak hold hain. Team confirm karke payment details bhejegi.`
        : `Done! Booking ID ${h.id}. Your seats are held until ${until}. Our team will confirm and share payment details.`;
      const journey = buildJourney(items, stayLabel(c.state));
      const nextUp = journey ? { en: ` I’ll stay with you on this chat: a reminder the evening before, when to leave ${journey.items[0].from}, a check that you’ve reached ${journey.items[0].meet}, and after each activity.`, hi: ' मैं इसी चैट पर साथ रहूँगी: एक दिन पहले याद, कब निकलना है, पहुँचे या नहीं, और हर एक्टिविटी के बाद।', hg: ' Main isi chat pe saath rahungi: ek din pehle reminder, kab nikalna hai, pahunche ya nahi, aur har activity ke baad.' }[c.lang] : '';
      c = { ...c, phase: 'done', outcome: 'booked', booking: { id: h.id, total: c.quote.total, expires_at: h.expires_at }, journey, says: [line + nextUp] };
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
  if ((n.issues || []).some((x) => x.startsWith('big:'))) tickets.push({ reason: 'other', question: `Large group: ${n.issues.find((x) => x.startsWith('big:')).split(':')[1]} people. Needs a group quote. "${text}"` });
  if (n.phase === 'done' && /could not/i.test(n.reason || '')) {
    // didn't understand twice: show an example instead of bothering the team
    const L = n.lang, k = NEXTKEY(n);
    const help = { en: 'Sorry, I’m not sure what you mean. You can write it all at once, like “4 friends from Delhi, rafting on 20 Dec, 2 days”. Or ask to talk to our team.', hi: 'माफ़ कीजिए, समझ नहीं आया। आप एक बार में लिख सकते हैं, जैसे “दिल्ली से 4 दोस्त, 20 दिसंबर को राफ्टिंग, 2 दिन”। या टीम से बात करने को कहें।', hg: 'Sorry, samajh nahi aaya. Ek baar mein likh do, jaise “Delhi se 4 dost, 20 Dec ko rafting, 2 din”. Ya team se baat karne ko bolo.' }[L];
    return { call: { ...n, phase: n.quote && !k ? 'confirm' : 'collect', outcome: null, misses: 0, lastKey: k || null, says: [help, ...(k ? [askText(n, k)] : [])] }, status, promises, tickets };
  }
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
  if (c.phase === 'done' && c.outcome === 'booked') { const st = c.journey?.stage; return st === 'leaving' ? ['On the way', 'Running late'] : st === 'arriving' || st === 'on the way' ? ['Reached', 'Running late'] : st === 'rating' || st === 'reached' ? ['5', '4', '3'] : st === 'reminded' ? ['OK', 'Running late'] : st === 'complete' ? ['Plan another trip'] : ['What should we carry?', 'Move it to Sunday', 'Add 1 more person']; }
  const k = missingKeys(c)[0];
  return {
    start: ['This Saturday', 'Tomorrow', '20 Dec'], days: ['1 day', '2 days', '3 days'], origin: ['From Delhi', 'From Mumbai', 'From Bengaluru', 'Already in Rishikesh'],
    stay: ['Tapovan', 'Swarg Ashram', 'Laxman Jhula', 'Not decided yet'], travel: ['By car', 'By train', 'By flight', 'By bus'], leave: ['6 am', '8 am', '11 am'], size: ['2', '4', '6'], interests: ['Rafting', 'Rafting and bungee', 'Rafting, camping, aarti'],
    budget: ['₹1500 each', '₹3000 each', '₹5000 each'], name: [],
  }[k] || ['Rafting price?', 'Seats this Saturday?', 'Plan a trip'];
};
export { INTERESTS };
