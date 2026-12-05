// Booking assistant for Mussoorie, Manali, Jaipur and Goa (Rishikesh uses the full trip planner).
// Same promises as the Rishikesh assistant: only this operator's activities and prices, only slots
// with enough seats left, holds in the database, safety / health / refund questions go to a person.
import { DESTINATIONS, PLACE_ACTS, actsFor, whereOffered } from '../data/places.js';
import { KEYWORDS } from '../data/catalog.js';
import { extract } from './extract.js';
import { rupees, fmtTime, toMin } from './planner.js';
import { rpc, loadInventory } from './db.js';
import { RULES, HANDOVER, buildJourney, OPERATOR } from './chatAgent.js';
import { turn as rishikeshTurn } from './chatAgent.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nice = (day) => new Date(day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const addDays = (day, n) => { const d = new Date(day + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); };
const short = (k) => PLACE_ACTS[k].name.split(' ·')[0];
const LAST_DAY = '2027-01-10';
const T = (L, en, hi, hg) => (L === 'hi' ? hi : L === 'hg' ? hg : en) ?? en;

const ORDER = ['acts', 'start', 'size', 'stay'];
const CARRY = {
  paragliding: 'closed shoes and a windcheater for flying (eat light)', parasailing: 'quick-dry clothes and sunscreen for the water', jetski: 'quick-dry clothes and sunscreen for the water',
  scuba: 'swimwear and a towel for scuba (no heavy meal before)', bungee: 'comfortable clothes and closed shoes for bungee', zipline: 'closed shoes for the zipline',
  atv: 'closed shoes and sunglasses for the ATV', balloon: 'a warm layer for the dawn balloon flight', safari: 'a warm layer and a cap for the safari', cycle: 'comfortable shoes and a water bottle for the cycle tour',
  rafting: 'quick-dry clothes, a spare set and strap sandals for rafting', camp: 'a warm layer, a torch and mosquito repellent for camp', cruise: 'a light jacket for the cruise', default: 'comfortable clothes and water',
};
const missing = (c) => ORDER.filter((k) => !c.meta.fields[k]);

function menu(place, L) {
  const list = actsFor(place).map((a) => `${a.emoji} ${short(a.key)} ${rupees(a.p)}`).join(' · ');
  return T(L, `Here’s what we run: ${list}.`, `हमारे पास: ${list}।`, `Hamare paas: ${list}.`);
}
function ask(c, k) {
  const L = c.lang, place = c.place;
  if (k === 'acts') return T(L, `What would you like to do? ${menu(place, 'en').replace('Here’s what we run: ', '')}`, `क्या करना चाहेंगे? ${menu(place, 'hi')}`, `Kya karna hai? ${menu(place, 'hg')}`);
  if (k === 'start') return T(L, 'Which date are you coming?', 'आप किस तारीख को आ रहे हैं?', 'Kis date ko aa rahe ho?');
  if (k === 'size') return T(L, 'How many people?', 'कितने लोग हैं?', 'Kitne log ho?');
  if (k === 'stay') return T(L, `Where are you staying in ${DESTINATIONS[place].name}? Type your hotel, hostel or address and I’ll work out the real distance and drive time to each activity. (Or say “not decided”.)`, `${DESTINATIONS[place].name} में कहाँ ठहर रहे हैं? (तय नहीं है तो “not decided” लिखें।)`, `${DESTINATIONS[place].name} mein kahan ruk rahe ho? (Decide nahi kiya toh “not decided” likho.)`);
  return '';
}

export function startPlaceCall({ place, profile = {}, lang = 'en', name = '', phone }) {
  const L = profile.lang || lang, d = DESTINATIONS[place];
  const first = (name || profile.name || '').split(' ')[0];
  const c = { kind: 'place', place, lang: L, phase: 'collect', phone, state: { name: name || profile.name || '', size: 0, start: null, acts: [], stay: '' }, meta: { fields: name ? { name: { src: 'profile' } } : {} }, says: [], lastKey: null, misses: 0, quote: null, booking: null, outcome: null };
  if (profile.size) { c.state.size = profile.size; c.meta.fields.size = { src: 'memory' }; }
  const hello = T(L, `Namaste${first ? ' ' + first : ''}! This is ${d.operator.name}, ${d.name}. ${d.tagline}.`, `नमस्ते${first ? ' ' + first + ' जी' : ''}! ${d.operator.name}, ${d.name} से बात कर रहे हैं।`, `Namaste${first ? ' ' + first + ' ji' : ''}! ${d.operator.name}, ${d.name} se baat kar rahe hain.`);
  c.lastKey = missing(c)[0];
  c.says = [hello, ask(c, c.lastKey)];
  return c;
}

// Read whatever the message tells us
function hearPlace(c, text) {
  const s = { ...c.state }, f = { ...c.meta.fields }, got = [], issues = [];
  const x = extract(text), place = c.place;
  // a question that merely mentions an activity ("best time for parasailing?") isn't a change of plan
  const asking = /\?\s*$|^\s*(what|how|is|are|when|why|which|where|can|could|does|do|will|kya|kaise|kab)\b/i.test(text) && !/\b(book|want|add|plan|also|instead|change|switch|only|chahiye|karna|karni|hold)\b/i.test(text);
  const acts = asking && c.state.acts.length ? [] : actsFor(place).filter((a) => a.kw.test(text)).map((a) => a.key);
  if (/\b(all|everything|sab|sab kuch|saare|every activity)\b/i.test(text) && (c.lastKey === 'acts' || /activit/i.test(text))) acts.push(...actsFor(place).map((a) => a.key));
  if (acts.length) { s.acts = [...new Set(/\b(also|add|and also|bhi)\b/i.test(text) ? [...s.acts, ...acts] : acts)]; f.acts = { src: 'msg' }; got.push('acts'); }
  if (x.start?.value) {
    const today = iso(new Date()), day = x.start.value;
    if (day < today) issues.push('past');
    else if (day > LAST_DAY) issues.push('far');
    else { s.start = day; f.start = { src: 'msg' }; got.push('start'); }
  }
  let size = x.size?.value;
  if (size == null) { const m = text.match(/\b(?:we are|we're|we r|hum|group of|total|for|of us)\s*(\d{1,4})\b|\b(\d{1,4})\s*(?:of us|people|persons|pax|log|logon|friends|dost|adults|members|bande)\b/i); if (m) size = +(m[1] || m[2]); }
  if (size == null && c.lastKey === 'size') { const m = text.match(/^\D*(\d{1,4})\D*$/); if (m) size = +m[1]; }
  if (size != null) {
    if (size < 1) issues.push('size0');
    else if (size > 40) { issues.push('big:' + size); }
    else { s.size = size; f.size = { src: 'msg' }; got.push('size'); }
  }
  if (x.name?.value && !f.name) { s.name = x.name.value; f.name = { src: 'msg' }; }
  if (c.lastKey === 'stay' && !got.includes('acts') && !got.includes('start') && !got.includes('size') && !/^\s*(yes|yeah|no|nope|ok|okay|haan|han|nahi|hmm+|hi|hello|thanks?)\b/i.test(text) && /[a-z]{3}/i.test(text)) {
    const t = text.trim().replace(/^(we('| a)re |i('| a)m )?(staying|stay|ruk rahe|ruke)( (at|in|near))?\s*/i, '').replace(/[.!]+$/, '');
    s.stay = /not (yet )?(decided|booked|sure)|don'?t know|pata nahi|decide nahi|no idea/i.test(t) ? '' : t.slice(0, 50);
    f.stay = { src: 'msg' }; got.push('stay');
  } else if (/\b(staying|stay(ing)? at|hotel|hostel|homestay|ruk rahe)\b/i.test(text)) {
    const m = text.match(/(?:staying (?:at|in|near)|stay(?:ing)? at|hotel|hostel|homestay)\s+([A-Za-z0-9' .-]{3,40})/i);
    if (m) { s.stay = m[1].trim(); f.stay = { src: 'msg' }; got.push('stay'); }
  }
  return { s, f, got, issues };
}

// Earliest slots with enough seats on the date, one after another; next days if needed
function plan(c, inv) {
  const { acts, start, size } = c.state, items = [], notes = [], gone = [];
  const now = new Date(), today = iso(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const busy = {}; // day -> minute the group is free again
  for (const k of [...acts].sort((a, b) => toMin(PLACE_ACTS[a].sl[0]) - toMin(PLACE_ACTS[b].sl[0]))) {
    const a = PLACE_ACTS[k]; let placed = null;
    for (let i = 0; i < 3 && !placed; i++) {
      const day = addDays(start, i); if (day > LAST_DAY) break;
      for (const t of a.sl) {
        const m = toMin(t), r = inv[`${k}|${day}|${t}`]; if (!r) continue;
        if (day === today && m < nowMin + 60) continue;
        if (r.capacity - r.held < size) continue;
        if (busy[day] != null && m < busy[day]) continue;
        placed = { day, time: t }; break;
      }
    }
    if (!placed) { gone.push(k); continue; }
    if (placed.day !== start) notes.push(`${short(k)}: full on ${nice(start)}, so ${nice(placed.day)}`);
    busy[placed.day] = toMin(placed.time) + Math.min(a.d, 300) + 30;
    const stay = c.state.stay;
    items.push({ activity: k, day: placed.day, time: placed.time, seats: size, meet: a.meet, mins: stay ? 20 : 0, from: stay || 'your hotel', price: a.p });
  }
  items.sort((x, y) => (x.day + x.time).localeCompare(y.day + y.time));
  const total = items.reduce((t, i) => t + i.price * i.seats, 0);
  return { items, total, notes, gone };
}

function quoteText(c, q) {
  const L = c.lang;
  const lines = q.items.map((i) => `• ${nice(i.day)}, ${fmtTime(toMin(i.time))}: ${PLACE_ACTS[i.activity].emoji} ${short(i.activity)} · ${rupees(i.price)} × ${i.seats} = ${rupees(i.price * i.seats)} (meet at ${i.meet})`);
  const limits = q.items.map((i) => PLACE_ACTS[i.activity]).filter((a) => a.wt).map((a) => `${short(Object.keys(PLACE_ACTS).find((k) => PLACE_ACTS[k] === a))}: ${a.age[0]}–${a.age[1]} yrs, ${a.wt[0]}–${a.wt[1]} kg`);
  const head = T(L, `Here’s your ${DESTINATIONS[c.place].name} plan for ${c.state.size} (seats checked just now):`, `${DESTINATIONS[c.place].name} प्लान, ${c.state.size} लोगों के लिए (सीटें अभी चेक कीं):`, `${DESTINATIONS[c.place].name} plan, ${c.state.size} logon ke liye (seats abhi check kiye):`);
  const out = [head + '\n' + lines.join('\n') + `\nTotal ${rupees(q.total)}.`];
  if (q.notes.length) out.push(q.notes.join('. ') + '.');
  if (q.gone.length) out.push(T(L, `No seats left for ${q.gone.map(short).join(', ')} around those dates.`, `${q.gone.map(short).join(', ')} के लिए उन दिनों सीट नहीं है।`, `${q.gone.map(short).join(', ')} ke liye un dino seat nahi hai.`));
  if (limits.length) out.push(T(L, `Limits: ${limits.join('; ')}.`, `सीमा: ${limits.join('; ')}।`, `Limits: ${limits.join('; ')}.`));
  out.push(T(L, 'Reply YES and I’ll hold these seats for 2 hours.', 'YES लिखें, मैं ये सीटें 2 घंटे के लिए होल्ड कर दूँगी।', 'YES likho, main ye seats 2 ghante ke liye hold kar dungi.'));
  return out;
}

function next(c, inv) {
  const k = missing(c)[0];
  if (k) { c.lastKey = k; c.phase = 'collect'; return [ask(c, k)]; }
  const q = plan(c, inv);
  if (!q.items.length) {
    c.meta.fields.start = null; c.lastKey = 'start'; c.phase = 'collect'; c.quote = null;
    return [T(c.lang, `Sorry, ${c.state.acts.map(short).join(' and ')} ${c.state.acts.length > 1 ? 'are' : 'is'} full for ${c.state.size} around ${nice(c.state.start)}. Try another date?`, `माफ़ कीजिए, ${nice(c.state.start)} के आसपास ${c.state.size} लोगों के लिए सीट नहीं है। कोई और तारीख?`, `Sorry, ${nice(c.state.start)} ke aas paas ${c.state.size} logon ke liye seat nahi hai. Koi aur date?`)];
  }
  c.quote = { items: q.items, total: q.total, text: quoteText({ ...c, lang: 'en' }, q).join(' ') };
  c.phase = 'confirm'; c.lastKey = null;
  return quoteText(c, q);
}

const PRICE = /\b(price|prices|cost|rate|rates|charges?|fees?|kitna|kitne ka|kitne ki|how much|paisa|rupees?)\b/i;
const YES = /\b(yes|yeah|yep|sure|ok(ay)?|confirm|book|hold|go ahead|haan|han|ha|ji|theek|kar do|kardo|done)\b/i;
const INTRIP = /\b(late|delay\w*|stuck|traffic|reached|arrived|we are here|i am here|pahunch\w*|aa gaye|on the way|left|leaving now|nikal\w*|coming|in the cab)\b|^\s*[1-5]\s*(\/\s*5|stars?)?\s*$|^\s*(ok|okay|👍)\s*$/i;

export async function turnPlace(call, text, { conversationId, faqs }) {
  const promises = [], tickets = [];
  let status = call.phase === 'done' && call.outcome === 'booked' ? 'booked' : 'open';
  let inv = {}; try { inv = await loadInventory(); } catch { /* holds are still checked by the database */ }
  let c = { ...call, state: { ...call.state }, meta: { fields: { ...call.meta.fields } }, says: [] };
  const L = c.lang, d = DESTINATIONS[c.place];

  // During the trip: same check-ins as Rishikesh (reminders, on the way, reached, rating)
  if (c.phase === 'done' && c.outcome === 'booked' && c.journey && c.journey.stage !== 'complete' && INTRIP.test(text) && !RULES.some(([, re]) => re.test(text))) {
    return rishikeshTurn(call, text, { faqs, conversationId });
  }

  // 1. Safety, health, refunds, complaints, "talk to a person": a person answers
  const rule = RULES.find(([, re]) => re.test(text));
  if (rule) {
    const h = hearPlace(c, text); c.state = h.s; c.meta.fields = h.f;
    c.says = [HANDOVER[L](rule[0])];
    tickets.push({ reason: rule[0], question: text });
    promises.push({ kind: 'handover', text: `Told the customer the team will reply (${rule[0]}).` });
    if (rule[0] === 'person') status = 'human';
    else if (c.phase === 'collect') { const k = missing(c)[0]; if (k) c.says.push(T(L, 'Meanwhile, ', '', 'Tab tak, ') + ask(c, k).replace(/^./, (x) => (L === 'en' ? x.toLowerCase() : x))); }
    return { call: c, status, promises, tickets };
  }

  // 2. Asking for something this operator doesn't run: say where it is, never invent it
  const mine = actsFor(c.place).some((a) => a.kw.test(text));
  if (!mine) {
    const elsewhere = whereOffered(text);
    const rishi = Object.keys(KEYWORDS).filter((k) => !['sights'].includes(k) && KEYWORDS[k].test(text));
    const places = Object.keys(elsewhere).filter((p) => p !== c.place);
    if (rishi.length && c.place !== 'rishikesh' && !places.includes('rishikesh')) places.unshift('rishikesh');
    if (places.length && /[a-z]/i.test(text) && (rishi.length || Object.keys(elsewhere).length)) {
      const names = places.slice(0, 3).map((p) => DESTINATIONS[p].name).join(' or ');
      c.says = [T(L, `${d.operator.name} doesn’t run that here in ${d.name}. You’ll find it in ${names}: tap “Places” at the top to switch.`, `${d.name} में यह हम नहीं कराते। यह ${names} में मिलेगा: ऊपर “Places” दबाकर बदलें।`, `${d.name} mein ye hum nahi karwate. Ye ${names} mein milega: upar “Places” daba ke switch karo.`), menu(c.place, L)];
      promises.push({ kind: 'price', text: `Told the customer that activity is offered in ${names}, not ${d.name}.` });
      return { call: c, status, promises, tickets };
    }
  }

  // 2b. What to carry
  if (/\b(carry|bring|wear|pack|kya le ?ke|kya lana|kapde)\b/i.test(text)) {
    const ks = c.quote?.items?.map((i) => i.activity) || c.state.acts;
    const tips = [...new Set((ks.length ? ks : actsFor(c.place).map((a) => a.key)).map((k) => CARRY[PLACE_ACTS[k].cat] || CARRY.default))];
    c.says = [T(L, 'Bring ', 'साथ लाएँ: ', 'Saath laana: ') + tips.join('; ') + '. ' + T(L, 'Carry a photo ID for everyone.', 'सबका फोटो ID रखें।', 'Sabka photo ID rakhna.')];
    if (c.phase === 'collect') { const k = missing(c)[0]; if (k) c.says.push(ask(c, k)); }
    return { call: c, status, promises, tickets };
  }

  // 3. Price question: straight from the price list
  if (PRICE.test(text) && c.phase !== 'confirm') {
    const asked = actsFor(c.place).filter((a) => a.kw.test(text));
    const list = (asked.length ? asked : actsFor(c.place)).map((a) => `${a.emoji} ${short(a.key)}: ${rupees(a.p)}${L === 'en' ? ' per person' : ' pp'}${a.vid ? ` (video +${rupees(a.vid)})` : ''}`);
    c.says = [list.join('\n')];
    promises.push({ kind: 'price', text: list.join('; ') });
    const h = hearPlace(c, text); c.state = h.s; c.meta.fields = h.f;
    c.says.push(...next(c, inv));
    if (c.phase === 'confirm') promises.push({ kind: 'quote', text: c.quote.text });
    return { call: c, status, promises, tickets };
  }

  // 4. Yes to a quote: hold the seats (all or nothing)
  if (c.phase === 'confirm' && YES.test(text) && !/\b(no|nahi|nahin|change|wait)\b/i.test(text)) {
    try {
      const items = c.quote.items.map(({ price, ...i }) => i);
      const h = await rpc('tf_hold', { p_conv: conversationId, p_items: items, p_total: Math.round(c.quote.total) });
      const until = new Date(h.expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      const journey = buildJourney(c.quote.items, c.state.stay || 'your hotel');
      c = { ...c, phase: 'done', outcome: 'booked', booking: { id: h.id, total: c.quote.total, expires_at: h.expires_at }, journey };
      c.says = [T(L, `Done! Booking ID ${h.id}. Your seats are held until ${until}. ${d.operator.name} will confirm and share payment details. I’ll stay on this chat with a reminder the evening before, when to leave, and a check that you’ve reached.`,
        `हो गया! बुकिंग ID ${h.id}। सीटें ${until} तक होल्ड हैं। ${d.operator.name} पुष्टि करके पेमेंट की जानकारी भेजेगा। मैं इसी चैट पर याद दिलाती रहूँगी।`,
        `Ho gaya! Booking ID ${h.id}. Seats ${until} tak hold hain. ${d.operator.name} confirm karke payment details bhejega. Main isi chat pe reminder deti rahungi.`)];
      promises.push({ kind: 'hold', text: `Held ${h.id} until ${until}: ${c.quote.items.map((i) => `${short(i.activity)} ${i.day} ${i.time} × ${i.seats}`).join('; ')}. Total ${rupees(c.quote.total)}.` });
      return { call: c, status: 'booked', promises, tickets };
    } catch (e) {
      try { inv = await loadInventory(); } catch { /* keep old */ }
      c.says = [T(L, 'Sorry, one of those slots just filled up. Here’s the updated plan:', 'माफ़ कीजिए, एक स्लॉट अभी भर गया। नया प्लान:', 'Sorry, ek slot abhi bhar gaya. Naya plan:'), ...next(c, inv)];
      if (c.quote) promises.push({ kind: 'quote', text: c.quote.text });
      return { call: c, status, promises, tickets };
    }
  }

  // 5. Collecting details (and changes of mind, before or after booking)
  const h = hearPlace(c, text);
  const changed = h.got.length > 0;
  if (c.phase === 'done' && c.outcome === 'booked') {
    if (!changed) {
      c.says = [T(L, `Your booking ${c.booking.id} is held. Want to change the date, group size or activities? Just tell me.`, `आपकी बुकिंग ${c.booking.id} होल्ड है। तारीख, लोग या एक्टिविटी बदलनी हो तो बताइए।`, `Aapki booking ${c.booking.id} hold hai. Date, log ya activity badalni ho toh batao.`)];
      return { call: c, status, promises, tickets };
    }
    await rpc('tf_release', { p_conv: conversationId }).catch(() => {});
    c = { ...c, phase: 'collect', outcome: null, booking: null, journey: null };
    c.says.push(T(L, 'No problem, I’ve released your old hold.', 'कोई बात नहीं, पुराना होल्ड हटा दिया।', 'Koi baat nahi, purana hold hata diya.'));
    status = 'open';
  }
  c.state = h.s; c.meta.fields = h.f;
  for (const is of h.issues) {
    if (is === 'past') c.says.push(T(L, 'That date has already gone. Which upcoming date?', 'वह तारीख निकल चुकी है। आगे की कौन सी तारीख?', 'Wo date nikal chuki hai. Aage ki kaunsi date?'));
    if (is === 'far') c.says.push(T(L, `We’re taking bookings up to ${nice(LAST_DAY)} right now. Pick a date before that?`, `अभी ${nice(LAST_DAY)} तक की बुकिंग ले रहे हैं।`, `Abhi ${nice(LAST_DAY)} tak ki booking le rahe hain.`));
    if (is === 'size0') c.says.push(T(L, 'How many people exactly?', 'कुल कितने लोग?', 'Exactly kitne log?'));
    if (is.startsWith('big:')) {
      const n = is.split(':')[1];
      tickets.push({ reason: 'other', question: `Large group: ${n} people for ${d.name}. Needs a group quote. "${text}"` });
      c.says.push(T(L, `${n} people is a big group: our team will send you a group quote. Meanwhile I can plan for up to 40.`, `${n} लोगों के लिए टीम ग्रुप कोटेशन भेजेगी। मैं 40 तक प्लान कर सकती हूँ।`, `${n} logon ke liye team group quote bhejegi. Main 40 tak plan kar sakti hoon.`));
    }
  }
  if (!changed && !h.issues.length) {
    c.misses = (c.misses || 0) + 1;
    if (c.phase === 'confirm') { c.says = [T(L, 'Reply YES to hold these seats, or tell me what to change (date, people or activities).', 'सीटें होल्ड करने के लिए YES लिखें, या बताइए क्या बदलना है।', 'Seats hold karne ke liye YES likho, ya batao kya badalna hai.')]; return { call: c, status, promises, tickets }; }
    if (c.misses >= 2) { c.misses = 0; c.says.push(T(L, `Sorry, I didn’t get that. You can write it all at once, like “4 of us, ${short(actsFor(c.place)[0].key).toLowerCase()} on 20 Dec”. Or ask to talk to our team.`, `माफ़ कीजिए, समझ नहीं आया। एक बार में लिखें, जैसे “हम 4 हैं, 20 दिसंबर”।`, `Sorry, samajh nahi aaya. Ek baar mein likho, jaise “hum 4 hain, 20 Dec”.`)); }
  } else c.misses = 0;
  if (changed && c.phase === 'confirm') c.phase = 'collect';
  c.says.push(...next(c, inv));
  if (c.phase === 'confirm') promises.push({ kind: 'quote', text: c.quote.text });
  return { call: c, status, promises, tickets };
}

export function placeSuggestions(c) {
  if (!c) return [];
  if (c.phase === 'confirm') return c.lang === 'en' ? ['Yes, hold it', 'Change the date', 'Make it 1 more person'] : ['Haan, hold kar do', 'Date badalni hai'];
  if (c.phase === 'done' && c.outcome === 'booked') { const st = c.journey?.stage; return st === 'leaving' ? ['On the way', 'Running late'] : st === 'arriving' || st === 'on the way' ? ['Reached', 'Running late'] : st === 'rating' || st === 'reached' ? ['5', '4', '3'] : st === 'reminded' ? ['OK', 'Running late'] : st === 'complete' ? [] : ['What should we carry?', 'Add 1 more person']; }
  const k = missing(c)[0], acts = actsFor(c.place);
  return { acts: [acts[0], acts[1]].map((a) => short(a.key)).concat([`${short(acts[0].key)} + ${short(acts[2].key).toLowerCase()}`]), start: ['This Saturday', 'Tomorrow', '20 Dec'], size: ['2', '4', '6'], stay: ['Not decided yet'] }[k] || ['Prices?'];
}
