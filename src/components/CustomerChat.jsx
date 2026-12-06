import { useEffect, useRef, useState } from 'react';
import { SEED_FAQS } from '../data/catalog.js';
import { RULES } from '../lib/chatAgent.js';
import { briefing } from '../lib/live.js';
import { askBrain } from '../lib/brain.js';
import { loadKB, kbFor, answerFromKnowledge, isKnowledgeGap, gapReply, smartQuestions } from '../lib/knowledge.js';
import { Briefing, TruthReceipt, Checklist, PlanB } from './TripCards.jsx';
import { OPERATOR, setOperator, startCall, turn, profileOf, suggestions, dueCheckins, journeySteps } from '../lib/chatAgent.js';
import { startPlaceCall, turnPlace, placeSuggestions } from '../lib/placeAgent.js';
import { DESTINATIONS } from '../data/places.js';
import { vibeFor, helloVibe } from '../lib/vibe.js';
import Explore from './Explore.jsx';
import PlanGuide from './PlanGuide.jsx';
import TravelCard from './TravelCard.jsx';
import PayButton from './PayButton.jsx';
import { travelOptions, geocodeIndia, reverseIndia, hrs } from '../lib/travel.js';
import { guideActs } from '../lib/plans.js';
import Bucky from './Bucky.jsx';
import { loadInventory } from '../lib/db.js';
import { getAuthToken, rpc, sendEmailCode, verifyEmailCode, refreshSession, setAuthToken, googleSignIn, googleEnabled } from '../lib/db.js';
import { LANGS } from '../lib/callAgent.js';
import { rupees, fmtTime, toMin, shortName } from '../lib/planner.js';
import Icon from './Icon.jsx';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const nextFriday = () => { const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return d.toISOString().slice(0, 10); };
const BASE = () => ({
  name: '', size: 2, start: nextFriday(), days: 2, origin: 'delhi', leave: '06:00', stay: 'tapovan', depart: '16:00', stretch: 'raft16',
  interests: ['rafting'], members: Array.from({ length: 2 }, () => ({ a: 25, w: 70 })), removed: [], closed: [], choice: {}, pref: 'own', wantVid: false,
  budget: null, pickup: '', food: '', notes: '', custom: {},
});
// Indian mobile: 10 digits starting 6-9 (a +91 or 0 in front is dropped)
const cleanPhone = (v) => {
  let t = String(v || '').trim();
  if (/^\+\s*9\s*1/.test(t)) t = t.replace(/^\+\s*9\s*1/, ''); // typed +91: the box already shows it
  let d = t.replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
};
const validPhone = (d) => /^[6-9]\d{9}$/.test(d);
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e) && e.length <= 120;
const maskEmail = (e) => e.replace(/^(.{2})[^@]*(@.*)$/, (m, a, b) => a + '•••' + b);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// What a customer sees on their phone: a chat with the operator's booking assistant
export default function CustomerChat() {
  const [gOn, setGOn] = useState(false);
  useEffect(() => { googleEnabled().then(setGOn); }, []);
  const [stage, setStage] = useState('login');
  const [phone, setPhone] = useState(() => { const p = cleanPhone(store.get('tf-phone')); return validPhone(p) ? p : ''; });
  const [name, setName] = useState(() => store.get('tf-name') || '');
  const [email, setEmail] = useState(() => store.get('tf-email') || '');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [lang, setLang] = useState(store.get('tf-lang-chat') || 'en');
  const [err, setErr] = useState('');
  const [msgs, setMsgs] = useState([]);
  const [call, setCall] = useState(null);
  const [conv, setConv] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [place, setPlace] = useState(() => (DESTINATIONS[store.get('tf-place')] ? store.get('tf-place') : 'rishikesh'));
  const [vibe, setVibe] = useState(() => store.get('tf-vibe') !== 'off');
  const vibeRef = useRef(vibe); vibeRef.current = vibe;
  const [brief, setBrief] = useState(null), [briefLoading, setBriefLoading] = useState(false);
  const [inv, setInv] = useState({}), [planB, setPlanB] = useState(false);
  const sayRef = useRef(''), lastId = useRef(0), end = useRef(null), callRef = useRef(null), custRef = useRef(null);
  callRef.current = call;

  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const readSession = () => { try { return JSON.parse(store.get('tf-session') || 'null'); } catch { return null; } };
  const saveSession = (s) => store.set('tf-session', JSON.stringify(s));
  // A signed-in session for this email, refreshed if it has expired
  async function sessionFor(mail) {
    const s = readSession();
    if (!s || (s.email || '').toLowerCase() !== mail.toLowerCase()) return null;
    if (s.expires - Date.now() > 60000) return s;
    const n = s.refresh ? await refreshSession(s.refresh) : null;
    if (n) { n.email = n.email || s.email; saveSession(n); return n; }
    return null;
  }

  function checkForm() {
    const p = cleanPhone(phone);
    if (!/^[\p{L}][\p{L} .'-]{1,39}$/u.test(name.trim())) return 'Please enter your name (letters only).';
    if (!validPhone(p)) return 'Enter a valid 10-digit mobile number, starting with 6, 7, 8 or 9.';
    if (!validEmail(email.trim())) return 'Enter a valid email address. We send your one-time code there.';
    return '';
  }
  async function requestCode() {
    const bad = checkForm(); if (bad) { setErr(bad); return; }
    setErr(''); setBusy(true);
    try {
      const mail = email.trim().toLowerCase();
      store.set('tf-email', mail); store.set('tf-name', name.trim());
      const s = await sessionFor(mail);
      if (s) { setAuthToken(s.token); setBusy(false); setStage('explore'); return; }
      await sendEmailCode(mail, { name: name.trim(), phone: cleanPhone(phone) });
      setCode(''); setWait(60); setStage('otp');
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function verify() {
    const c = code.replace(/\D/g, '');
    if (c.length < 6) { setErr('Enter the code from the email.'); return; }
    setErr(''); setBusy(true);
    try {
      const s = await verifyEmailCode(email.trim().toLowerCase(), c);
      saveSession(s); setAuthToken(s.token); setBusy(false); setStage('explore'); return;
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function resend() {
    if (wait > 0 || busy) return;
    setErr(''); setBusy(true);
    try { await sendEmailCode(email.trim().toLowerCase(), { name: name.trim(), phone: cleanPhone(phone) }); setWait(60); setCode(''); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  // Already signed in on this phone: straight to the map
  useEffect(() => {
    if (checkForm()) return;
    sessionFor(email.trim()).then((s) => { if (s) { setAuthToken(s.token); setStage((st) => (st === 'login' ? 'explore' : st)); } }).catch(() => {});
  }, []);
  // Keep the sign-in fresh while the chat is open (tokens last an hour)
  useEffect(() => {
    if (stage !== 'chat' && stage !== 'explore') return;
    const id = setInterval(async () => {
      const s = readSession(); if (!s?.refresh || s.expires - Date.now() > 10 * 60000) return;
      const n = await refreshSession(s.refresh).catch(() => null);
      if (n) { n.email = n.email || s.email; saveSession(n); setAuthToken(n.token); }
    }, 60000);
    return () => clearInterval(id);
  }, [stage]);
  const signOut = () => { store.set('tf-session', ''); setAuthToken(null); setStage('login'); setConv(null); setCall(null); setMsgs([]); setCode(''); };

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs.length, busy]);
  // Replies typed by the operator's team appear here
  useEffect(() => {
    if (!conv) return;
    const id = setInterval(async () => {
      try {
        const rows = await rpc('tf_since', { p_conv: conv, p_after: lastId.current });
        if (rows.length) { lastId.current = rows[rows.length - 1].id; setMsgs((M) => [...M, ...rows.map((r) => ({ id: r.id, who: 'human', text: r.text }))]); }
      } catch { /* offline for a moment */ }
    }, 4000);
    return () => clearInterval(id);
  }, [conv]);

  // Trip companion: post any check-in that is due (the evening before, time to leave, reached?, how was it?)
  async function checkin(force = false) {
    const c = callRef.current; if (!c?.journey || busy || !conv) return;
    const r = dueCheckins(c, { force }); if (!r) return;
    setCall(r.call); callRef.current = r.call;
    setMsgs((M) => [...M, ...r.call.says.map((x, i) => ({ id: 'j' + Date.now() + i, who: 'ai', text: x }))]);
    try {
      const last = await rpc('tf_save', { p_conv: conv, p_state: r.call, p_status: 'booked', p_lang: r.call.lang, p_profile: null, p_messages: r.call.says.map((x) => ({ who: 'ai', text: x })), p_promises: r.promises, p_tickets: [] });
      if (last > lastId.current) lastId.current = last;
    } catch { /* will retry on the next tick */ }
  }
  useEffect(() => { if (!conv) return; const id = setInterval(() => checkin(false), 30000); checkin(false); return () => clearInterval(id); }, [conv, call?.journey?.stage]);

  const placeProfile = (c, ph) => ({ ...(custRef.current?.profile || {}), phone: ph, name: c.state.name || null, lang: c.lang, ...(c.meta.fields.size ? { size: c.state.size } : {}) });
  const profileFor = (c, ph) => (c.kind === 'place' ? placeProfile(c, ph) : profileOf(c, ph));
  const memeMsg = (line) => ({ id: 'v' + Date.now() + Math.random(), who: 'meme', text: line });

  // Live briefing (weather per slot + drive time from the hotel) whenever a plan or booking is on screen
  const planItems = call?.quote?.items?.filter((i) => i.seats) || [];
  const planKey = (call?.phase === 'confirm' || call?.phase === 'done') ? JSON.stringify(planItems.map((i) => [i.activity, i.day, i.time])) + '|' + (call?.state?.stay || '') : '';
  useEffect(() => {
    if (!planKey || !planItems.length) { setBrief(null); return; }
    let live = true; setBriefLoading(true);
    const stay = call.kind === 'place' ? call.state.stay : planItems[0]?.from;
    briefing(planItems, stay).then((b) => {
      if (!live || !b) return; setBrief(b);
      // Bucky says the important part out loud, like a friend would
      const L = callRef.current?.lang || 'en', lines = [];
      for (const r of b.rows) {
        const w = r.weather, nm = shortName(r.activity), when = `${new Date(r.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} ${fmtTime(toMin(r.time))}`;
        if (w?.ok) lines.push(w.risk === 'low' ? `${nm} (${when}): ${w.icon} ${w.label.toLowerCase()}, ${w.temp}°C, ${w.rain}% rain. Good to go.` : `${nm} (${when}): ${w.icon} ${w.rain}% chance of rain${w.wind >= 25 ? `, wind ${w.wind} km/h` : ''}. The operator decides on the day; I’ve put a Plan B under your plan.`);
        else if (w?.reason === 'far') lines.push(`${nm} (${when}) is more than 15 days away, so no reliable forecast yet. I’ll check again closer to the date.`);
      }
      const r0 = b.rows.find((r) => r.drive);
      if (r0) lines.push(`From ${b.hotel.name}: ${r0.drive.km} km, about ${r0.drive.mins} min${r0.transport?.options[0] ? ` (${r0.transport.options.map((o) => `${o.mode.toLowerCase()} ~${rupees(o.cost)}${o.per ? '/' + o.per : ''}`).join(', ')})` : ''}. ${r0.transport?.traffic}. Leave by ${r0.leave}.`);
      if (!lines.length) return;
      const text = (L === 'en' ? '🌦️ Live check for your plan:\n' : '🌦️ Aapke plan ka live check:\n') + lines.join('\n');
      if (sayRef.current === planKey) return; sayRef.current = planKey;
      setMsgs((M) => [...M, { id: 'w' + Date.now(), who: 'ai', text }]);
      if (conv) rpc('tf_save', { p_conv: conv, p_state: callRef.current, p_status: callRef.current?.phase === 'done' ? 'booked' : 'open', p_lang: L, p_profile: null, p_messages: [{ who: 'ai', text }], p_promises: [{ kind: 'info', text }], p_tickets: [] }).then((last) => { if (last > lastId.current) lastId.current = last; }).catch(() => {});
    }).catch(() => {}).finally(() => live && setBriefLoading(false));
    loadInventory().then((x) => live && setInv(x)).catch(() => {});
    return () => { live = false; };
  }, [planKey]);

  // Activities picked on the map: send them as the first message once the chat is ready
  const pendingRef = useRef(null);
  const [guide, setGuide] = useState(null);
  useEffect(() => {
    if (stage === 'chat' && call && !busy && pendingRef.current) { const t = pendingRef.current; pendingRef.current = null; send(t); }
  }, [stage, call, busy]);

  async function begin(fresh = false, session = null, where = place) {
    setErr('');
    const p = cleanPhone(phone);
    const bad = checkForm(); if (bad) { setErr(bad); setStage('login'); return; }
    setBusy(true);
    try {
      const s = session || await sessionFor(email.trim());
      if (!s) { setStage('login'); throw new Error('Please verify your email again.'); }
      setAuthToken(s.token);
      const d = DESTINATIONS[where];
      setPlace(where); store.set('tf-place', where);
      setOperator({ name: d.operator.name, place: d.operator.base, hours: d.operator.hours, dest: where });
      loadKB(where);
      setPlanB(false); setBrief(null);
      const r = await rpc('tf_start_verified', { p_phone: p, p_name: name.trim(), p_place: where }, s.token);
      custRef.current = r.customer; store.set('tf-phone', r.customer.phone); store.set('tf-lang-chat', lang);
      const profile = r.customer.profile || {};
      if (!fresh && r.conversation?.state) {
        // Same conversation, right where they left it
        setCall(r.conversation.state); setConv(r.conversation.id);
        lastId.current = r.messages.length ? r.messages[r.messages.length - 1].id : 0;
        setMsgs([...r.messages.map((m) => ({ id: m.id, who: m.who, text: m.text })), { id: 'wb', who: 'system', text: `Welcome back${r.customer.name ? ', ' + r.customer.name : ''}. Carry on where you left off.` }]);
      } else {
        let c;
        if (where === 'rishikesh') {
          c = startCall({ profile: { ...profile, lang }, phone: p, lang, returning: !!profile.name && !!profile.stay, base: BASE(), name: name.trim() });
          if (!profile.name && name.trim()) { c.state.name = name.trim(); c.meta.fields.name = { src: 'profile', quote: 'entered at start' }; c.order = c.order.filter((k) => k !== 'name'); }
        } else c = startPlaceCall({ place: where, profile: { ...profile, lang }, lang, name: name.trim(), phone: p });
        const hi = vibeRef.current ? helloVibe() : null;
        const opening = [...(hi ? [hi] : []), ...c.says];
        const id = await rpc('tf_new_conversation', { p_customer: r.customer.id, p_state: c, p_lang: c.lang, p_place: where });
        const last = await rpc('tf_save', { p_conv: id, p_state: c, p_status: 'open', p_lang: c.lang, p_profile: profileFor(c, p), p_messages: opening.map((x) => ({ who: 'ai', text: x })), p_promises: [], p_tickets: [] });
        lastId.current = last; setConv(id); setCall(c); setMsgs([...(hi ? [memeMsg(hi)] : []), ...c.says.map((x, i) => ({ id: 'a' + i, who: 'ai', text: x }))]);
      }
      setStage('chat');
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  // ---- Journey planner: 4 ways to come, Bucky's pick, doorstep → activity ----
  const travelAsk = useRef(false);
  const TRAVEL_RE = /\b(how (do|can|should|will) (i|we) (get|reach|come|travel|go)|how to (reach|get|come|travel)|best way to (reach|get|come|travel)|(plan|planning) (my|our|the) (journey|travel)|journey plan|travel plan|reach (there|the spot)|doorstep|from (my|our) (home|house|place)|kaise (aaye|aayen|aaun|pahunche|pahuche|pahunchu|jaaye|jayein)|kaise pahunch|by (train|bus|flight|car|road) or|train or (bus|flight)|flight or train|bus or train)\b/i;
  const tripHint = useRef(null);
  const firstSlot = () => { if (!callRef.current?.quote?.items?.length && tripHint.current) return tripHint.current; const it = [...(callRef.current?.quote?.items || callRef.current?.booking?.items || [])].filter((i) => i.time).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0]; return it ? { day: it.day, time: it.time } : { day: callRef.current?.state?.start || null, time: '10:00' }; };
  async function planJourney(from, saidBy) {
    const c = callRef.current, slot = firstSlot();
    const size = +(c?.state?.size) || tripHint.current?.size || 2;
    const data = await travelOptions({ from, place, size, day: slot.day });
    const best = data.best;
    setMsgs((M) => [...M, { id: 'j' + Date.now(), who: 'ai', text: `Here are 4 ways to come from ${from.name.split(',')[0]}. My pick for you: ${best.label.toLowerCase()} — ${data.why}. Tap any option to see its full plan.` }, { id: 'jt' + Date.now(), who: 'ai', travel: data, start: slot.time }]);
    const summary = `Journey plan from ${from.name}: ${data.opts.map((o) => `${o.label} ${hrs(o.mins)} ~₹${o.cost}/person`).join('; ')}. Recommended: ${best.label}.`;
    if (conv) rpc('tf_save', { p_conv: conv, p_state: c, p_status: c?.phase === 'done' && c?.outcome === 'booked' ? 'booked' : 'open', p_lang: c?.lang || 'en', p_profile: null,
      p_messages: [...(saidBy ? [{ who: 'customer', text: saidBy }] : []), { who: 'ai', text: summary }], p_promises: [{ kind: 'info', text: summary }], p_tickets: [] }).then((last) => { if (last > lastId.current) lastId.current = last; }).catch(() => {});
  }
  function shareLocation() {
    if (!navigator.geolocation) { setMsgs((M) => [...M, { id: 'g' + Date.now(), who: 'ai', text: 'Your browser can’t share location here — just type your city or address.' }]); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async (p) => {
      const at = [p.coords.latitude, p.coords.longitude];
      const name = await reverseIndia(at);
      travelAsk.current = false;
      setMsgs((M) => [...M, { id: 'c' + Date.now(), who: 'customer', text: `📍 My live location: ${name}` }]);
      try { await planJourney({ at, name }, `📍 My live location: ${name}`); } catch { /* shown below */ }
      setBusy(false);
    }, () => { setBusy(false); setMsgs((M) => [...M, { id: 'g' + Date.now(), who: 'ai', text: 'I couldn’t get your location (permission was blocked). Type your city or full address instead.' }]); }, { enableHighAccuracy: true, timeout: 10000 });
  }

  // 📞 Bucky calls the traveller on their own phone (Twilio voice + AI)
  async function callMe(said) {
    setBusy(true);
    let text;
    try {
      const host = /deploymentavengers.*vercel\.app$|localhost/.test(location.host) ? '' : 'https://deploymentavengers.vercel.app';
      const r = await fetch(host + '/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` }, body: JSON.stringify({ place, name: name.trim().split(' ')[0] }) });
      const j = await r.json().catch(() => ({}));
      text = r.ok ? `📞 Calling you now on ${j.to}! Pick up and just talk — ask me anything about ${DESTINATIONS[place].name}. (I'll still be here in the chat.)` : `I couldn't call right now: ${j.error || 'something went wrong'}. Ask me here instead!`;
    } catch { text = 'I couldn’t start the call (connection problem). Ask me here instead!'; }
    setMsgs((M) => [...M, { id: 'cl' + Date.now(), who: 'ai', text }]);
    if (conv) rpc('tf_save', { p_conv: conv, p_state: callRef.current, p_status: callRef.current?.phase === 'done' ? 'booked' : 'open', p_lang: callRef.current?.lang || 'en', p_profile: null, p_messages: [{ who: 'customer', text: said }, { who: 'ai', text }], p_promises: [], p_tickets: [] }).catch(() => {});
    setBusy(false);
  }

  async function send(t = text) {
    t = t.trim().slice(0, 500); if (!t || busy || !callRef.current || !/[\p{L}\p{N}]/u.test(t)) { if (t && !/[\p{L}\p{N}]/u.test(t)) setText(''); return; }
    setText(''); setBusy(true);
    setMsgs((M) => [...M, { id: 'c' + Date.now(), who: 'customer', text: t }]);
    try {
      const prev = callRef.current;
      if (/\b(call me|phone call|talk on (the )?phone|ring me|mujhe call)\b/i.test(t)) { setBusy(false); await callMe(t); return; }
      // 0. Journey planning: "how do we get there?" → ask where from → 4 options + full plan
      if (travelAsk.current || TRAVEL_RE.test(t)) {
        const fromTxt = travelAsk.current ? t : (t.match(/\bfrom\s+([\p{L}][\p{L}\p{N} ,.'-]{2,60}?)(?:\s+(?:to|by|for|on|in)\b|[?.!]|$)/iu)?.[1] || prev.state?.origin || '').trim();
        if (!fromTxt || /^(my |our )?(home|house|place|ghar)$/i.test(fromTxt)) {
          travelAsk.current = true;
          const q = 'Happy to plan your whole journey! 🧳 Where are you starting from? Type your city or full home address — or share your live location.';
          setMsgs((M) => [...M, { id: 'q' + Date.now(), who: 'ai', text: q, locate: true }]);
          if (conv) rpc('tf_save', { p_conv: conv, p_state: prev, p_status: 'open', p_lang: prev.lang, p_profile: null, p_messages: [{ who: 'customer', text: t }, { who: 'ai', text: q }], p_promises: [], p_tickets: [] }).catch(() => {});
          setBusy(false); return;
        }
        travelAsk.current = false;
        const from = await geocodeIndia(fromTxt);
        if (!from) { setMsgs((M) => [...M, { id: 'q' + Date.now(), who: 'ai', text: `I couldn’t find “${fromTxt}” on the map. Try your city name (like “Pune” or “Andheri, Mumbai”), or share your live location.`, locate: true }]); travelAsk.current = true; setBusy(false); return; }
        await planJourney(from, t);
        setBusy(false); return;
      }
      // 1. Small details (lockers, washrooms, parking, weather policy…) from the knowledge base
      const known = !RULES.some(([, re]) => re.test(t)) ? answerFromKnowledge(t, place) : null;
      if (known) {
        const lastAsk = [...msgs].reverse().find((m) => m.who === 'ai' && /\?$/.test(m.text.trim()))?.text;
        const out = [known.text, ...(prev.phase === 'collect' && lastAsk ? [lastAsk] : [])];
        for (const [i, x] of out.entries()) { await new Promise((ok) => setTimeout(ok, i ? 350 : 150)); setMsgs((M) => [...M, { id: 'k' + Date.now() + i, who: 'ai', text: x }]); }
        const last = await rpc('tf_save', { p_conv: conv, p_state: prev, p_status: prev.phase === 'done' && prev.outcome === 'booked' ? 'booked' : 'open', p_lang: prev.lang, p_profile: null,
          p_messages: [{ who: 'customer', text: t }, ...out.map((x) => ({ who: 'ai', text: x }))], p_promises: [{ kind: 'info', text: known.text }], p_tickets: [] });
        if (last > lastId.current) lastId.current = last;
        setBusy(false); return;
      }
      let r = await (prev.kind === 'place' ? turnPlace : turn)(prev, t, { faqs: SEED_FAQS, conversationId: conv });
      // 2. A question nobody has answered yet: don't guess, ask the team, learn the answer
      if (isKnowledgeGap(t, prev, r)) {
        const ai = await askBrain({ text: t, place, call: prev, brief, history: msgs, kb: kbFor(place) });
        if (ai?.answer && !ai.needs_team) r = { ...r, call: { ...prev, says: [ai.answer] }, promises: [{ kind: 'info', text: `Bucky (AI) answered: ${ai.answer}` }], tickets: [] };
        else r = { ...r, call: { ...prev, says: [ai?.answer ? `${ai.answer}\n\n${gapReply(place, prev.lang)}` : gapReply(place, prev.lang)] }, tickets: [{ reason: 'question', question: t }] };
      }
      const said = r.call.says || [];
      const meme = vibeRef.current ? vibeFor(prev, r, t) : null;
      setCall(r.call);
      if (meme) { await new Promise((ok) => setTimeout(ok, 150)); setMsgs((M) => [...M, memeMsg(meme)]); }
      for (const [i, x] of said.entries()) { await new Promise((ok) => setTimeout(ok, i ? 350 : 150)); setMsgs((M) => [...M, { id: 'a' + Date.now() + i, who: 'ai', text: x }]); }
      const last = await rpc('tf_save', { p_conv: conv, p_state: r.call, p_status: r.status, p_lang: r.call.lang, p_profile: profileFor(r.call, custRef.current?.phone),
        p_messages: [{ who: 'customer', text: t }, ...(meme ? [{ who: 'ai', text: meme }] : []), ...said.map((x) => ({ who: 'ai', text: x }))], p_promises: r.promises, p_tickets: r.tickets });
      if (last > lastId.current) lastId.current = last;
    } catch (e) {
      setMsgs((M) => [...M, { id: 'e' + Date.now(), who: 'system', text: 'Connection problem, please send that again.' }]);
    }
    setBusy(false);
  }

  const switchLang = (l) => { setLang(l); store.set('tf-lang-chat', l); if (call) setCall({ ...call, lang: l }); };
  const listen = () => {
    if (!SR || listening) return;
    const r = new SR(); r.lang = LANGS[call?.lang || lang].sr; r.interimResults = true;
    let heard = '';
    r.onresult = (e) => { heard = [...e.results].map((x) => x[0].transcript).join(' '); setText(heard); };
    r.onend = () => { setListening(false); if (heard.trim()) send(heard); };
    r.onerror = () => setListening(false);
    setListening(true); r.start();
  };

  if (stage === 'login') return (
    <div className="cust">
      <div className="cust-card fade-in">
        <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>TripFlow</b><small>Rishikesh · Mussoorie · Manali · Jaipur · Goa</small></div></div>
        <h1>Your bucket list, booked in a chat</h1>
        <p className="muted">Pick a place on the map, tell the assistant what you want, and it checks live seats and gives exact prices. Safety or refund questions go straight to the operator’s team.</p>
        <form onSubmit={(e) => { e.preventDefault(); requestCode(); }} className="cust-form">
          <label className="field"><span>Your name</span><input value={name} onChange={(e) => { setName(e.target.value.replace(/[^\p{L} .'-]/gu, '').slice(0, 40)); setErr(''); }} placeholder="e.g. Riya Sharma" autoComplete="name" maxLength={40} required /></label>
          <label className="field"><span>Mobile number</span>
            <div className={`phonein ${phone && !validPhone(phone) ? 'bad' : ''}`}><span>+91</span>
              <input value={phone} onChange={(e) => { setPhone(cleanPhone(e.target.value)); setErr(''); }} inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={14} required aria-describedby="phonehint" /></div>
            <small id="phonehint" className={phone && !validPhone(phone) ? 'bad' : 'muted'}>{phone && !validPhone(phone) ? (phone.length < 10 ? `${10 - phone.length} more digit${phone.length === 9 ? '' : 's'}` : 'Indian mobile numbers start with 6, 7, 8 or 9') : 'Your 10-digit mobile number'}</small>
          </label>
          <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => { setEmail(e.target.value.replace(/\s/g, '').slice(0, 120)); setErr(''); }} placeholder="you@example.com" autoComplete="email" inputMode="email" required />
            <small className={email && !validEmail(email) ? 'bad' : 'muted'}>{email && !validEmail(email) ? 'Check the email address' : 'We email you a one-time code to confirm it’s you'}</small></label>
          <div className="langpick" role="group" aria-label="Language">{Object.entries(LANGS).map(([k, L]) => <button type="button" key={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{L.label}</button>)}</div>
          {err && <p className="note-warn">{err}</p>}
          <button className="btn primary full big" disabled={busy || !validPhone(phone) || name.trim().length < 2 || !validEmail(email)}>{busy ? 'Please wait…' : 'Send code'}</button>
          {gOn && <div className="or"><span>or</span></div>}
          {gOn && <button type="button" className="btn full big g-btn" disabled={busy || !validPhone(phone) || name.trim().length < 2} onClick={() => { store.set('tf-name', name.trim()); store.set('tf-phone', cleanPhone(phone)); googleSignIn('#/chat'); }}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
            Continue with Google</button>}
          {store.get('tf-oauth-error') && <p className="note-warn">Google sign-in: {store.get('tf-oauth-error')}</p>}
        </form>
        <p className="muted sm">Use the same number and email next time and we’ll remember your trip. Built by team avengers for The Next Bet × bucketlistt; Ganga Adventures is a sample operator and no payments are taken.</p>
      </div>
    </div>
  );

  if (stage === 'otp') return (
    <div className="cust">
      <div className="cust-card fade-in">
        <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>{OPERATOR.name}</b><small>Confirm your email</small></div></div>
        <h1>Enter your code</h1>
        <p className="muted">We sent a one-time code to <b>{maskEmail(email.trim())}</b>. It can take a minute; check spam too.</p>
        <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="cust-form">
          <label className="field"><span>One-time code</span>
            <input className="otp" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 8)); setErr(''); }} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={8} autoFocus required /></label>
          {err && <p className="note-warn">{err}</p>}
          <button className="btn primary full big" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Verify and start chat'}</button>
        </form>
        <div className="otp-row">
          <button type="button" className="btn ghost" onClick={resend} disabled={wait > 0 || busy}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button>
          <button type="button" className="btn ghost" onClick={() => { setStage('login'); setErr(''); }}>Change email</button>
        </div>
      </div>
    </div>
  );

  const openChat = (pl, first, hint) => { tripHint.current = hint || null; setMsgs([]); setCall(null); setConv(null); pendingRef.current = first || null; begin(!!first, null, pl); setStage('loading'); };
  if (stage === 'explore') return <Explore name={name} onPick={(pl, picks = [], mode = 'guide') => {
    if (mode === 'guide') { setGuide({ place: pl, picks }); setStage('guide'); return; }
    const names = guideActs(pl).filter((a) => picks.includes(a.key)).map((a) => a.name);
    openChat(pl, names.length ? `I want to do ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0]}` : null);
  }} onSignOut={signOut} />;
  if (stage === 'guide' && guide) return <PlanGuide key={guide.place + guide.picks.join()} place={guide.place} picks={guide.picks} name={name.trim()} phone={cleanPhone(phone)}
    getSession={() => sessionFor(email.trim())} onBack={() => setStage('explore')} onChat={openChat} />;
  if (stage === 'loading') return (
    <div className="cust"><div className="cust-card fade-in center"><p className="typing"><i /><i /><i /></p><p className="muted">Connecting you to {DESTINATIONS[place].operator.name}…</p>{err && <><p className="note-warn">{err}</p><button className="btn" onClick={() => setStage('explore')}>Back to the map</button></>}</div></div>
  );

  const chips = [...new Set([...(call?.kind === 'place' ? placeSuggestions(call) : suggestions(call)), ...smartQuestions(call)])].slice(0, 6);
  return (
    <div className="cust chat">
      <header className="cust-head">
        <button className="btn ghost sm back" onClick={() => setStage('explore')} aria-label="Back to places"><Icon name="back" size={16} /></button>
        <span className="head-bucky"><Bucky size={42} mood={busy ? 'think' : 'happy'} /><i className="online" /></span>
        <div><b>Bucky <small className="for">for {OPERATOR.name}</small></b><small>{busy ? 'Bucky is typing…' : <><span className="dest-badge">{DESTINATIONS[place].emoji} {DESTINATIONS[place].name}</span> · online 24×7</>}</small></div>
        <button className="vibe-toggle" aria-pressed={vibe} onClick={() => { const v = !vibe; setVibe(v); store.set('tf-vibe', v ? 'on' : 'off'); }} title="Desi meme replies">{vibe ? '😎 Desi mode' : '🙂 Normal'}</button>
        <div className="langpick sm" role="group" aria-label="Language">{Object.entries(LANGS).map(([k, L]) => <button key={k} aria-pressed={(call?.lang || lang) === k} onClick={() => switchLang(k)}>{L.label}</button>)}</div>
      </header>
      <main className="cust-msgs" aria-live="polite">
        {msgs.length <= 4 && call && (
          <section className="bk-hero fade-in">
            <Bucky size={72} />
            <div><b>Hi{name ? ` ${name.split(' ')[0]}` : ''}! I’m Bucky 🪣</b><p>Your bucketlistt travel buddy in {DESTINATIONS[place].name}. Ask me anything, from “is there a locker?” to “plan 2 days for 4 friends”. I check live seats, weather and the route from your hotel.</p></div>
            <div className="bk-quick">{[['📅', 'Plan my trip', 'Plan a trip for me'], ['💸', 'Prices', 'What are your prices?'], ['🌦️', 'Weather check', 'How is the weather this weekend?'], ['🧭', 'Plan my journey', 'How do I get there from home?'], ['📞', 'Call me', 'Call me on my phone'], ['🎒', 'What to carry', 'What should we carry?'], ['🤔', 'First time?', 'It is my first time, what should I expect?']].map(([e, l, q]) => <button key={l} onClick={() => send(q)} disabled={busy}><span>{e}</span>{l}</button>)}</div>
          </section>
        )}
        {msgs.map((m, i) => m.travel ? <div key={m.id} className="cmsg ai cont wide"><TravelCard data={m.travel} start={m.start} /></div> : m.who === 'system' ? <p key={m.id} className="csys">{m.text}</p> : m.who === 'meme' ? <div key={m.id} className="cmsg meme"><p>{m.text}</p></div> : (
          <div key={m.id} className={`cmsg ${m.who} ${m.who === 'ai' && msgs[i - 1]?.who === 'ai' ? 'cont' : ''}`}>
            {m.who === 'ai' && msgs[i - 1]?.who !== 'ai' && <span className="av"><Bucky size={28} /></span>}
            {m.who === 'human' && <small>Team · {OPERATOR.name}</small>}
            <p>{m.text}</p>
            {m.locate && i === msgs.length - 1 && <button className="btn sm locate" disabled={busy} onClick={shareLocation}>📍 Use my live location</button>}
          </div>
        ))}
        {call?.phase === 'confirm' && call.quote?.items?.length > 0 && !busy && (
          <div className="quotecard fade-in">
            <b>Your plan · seats checked just now</b>
            <ul>{call.quote.items.filter((i) => i.seats).map((i, n) => <li key={n}><span>{shortName(i.activity)}</span><span>{new Date(i.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(toMin(i.time))}</span><span>× {i.seats}</span></li>)}</ul>
            <div className="row between"><span>Total <b>{rupees(call.quote.total)}</b></span><button className="btn primary sm" onClick={() => send('Yes, hold it')}>Hold my seats</button></div>
            <TruthReceipt items={call.quote.items} total={call.quote.total} />
            <Briefing brief={brief} loading={briefLoading && !brief} />
            <PlanB items={planItems} inv={inv} brief={brief} onAsk={send} forced={planB} onClose={() => setPlanB(false)} />
            {!planB && <button className="link-btn" onClick={() => setPlanB(true)}>Demo: what if it rains? →</button>}
          </div>
        )}
        {call?.booking && call.phase === 'done' && (
          <div className="quotecard booked fade-in">
            <b><Icon name="check" size={15} /> Booking {call.booking.id}{call.journey?.stage === 'complete' ? ' · trip complete' : ''}</b>
            <span>{call.journey?.stage === 'complete' ? 'Thanks for travelling with us' : `Seats held for 2 hours · ${rupees(call.booking.total)}`}</span>
            {call.journey?.stage !== 'complete' && <PayButton conv={conv} amount={call.booking.total} />}
            {call.journey && (
              <ol className="trip">{journeySteps(call.journey).map((it, i) => (
                <li key={i}><span>{it.label}<small> · {new Date(it.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small></span>
                  <span className="tsteps">{it.steps.map((st) => <i key={st.k} className={st.done ? 'on' : ''} title={{ leave: 'Left for it', arrive: 'Reached', after: 'Done and rated' }[st.k]}>{{ leave: 'On the way', arrive: 'Reached', after: 'Done' }[st.k]}</i>)}</span></li>
              ))}</ol>
            )}
            {call.journey && call.journey.stage !== 'complete' && <>
              <Briefing brief={brief} loading={briefLoading && !brief} />
              <Checklist items={call.quote?.items || call.journey.items} bookingId={call.booking.id} />
              <PlanB items={planItems} inv={inv} brief={brief} onAsk={send} forced={planB} onClose={() => setPlanB(false)} />
              <div className="row wrap">
                <button className="link-btn" onClick={() => checkin(true)} disabled={busy}>Demo: skip to the next trip moment →</button>
                {!planB && <button className="link-btn" onClick={() => setPlanB(true)}>Demo: what if it rains? →</button>}
              </div>
            </>}
          </div>
        )}
        {busy && <div className="cmsg ai"><span className="av"><Bucky size={28} mood="think" /></span><p className="typing"><i /><i /><i /></p></div>}
        <div ref={end} />
      </main>
      <footer className="cust-foot">
        {chips.length > 0 && <div className="cust-chips">{chips.map((c) => <button key={c} onClick={() => send(c)} disabled={busy}>{c}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="cust-input">
          {SR && <button type="button" className={`icon-btn neutral ${listening ? 'rec-on' : ''}`} onClick={listen} aria-label="Speak"><Icon name="mic" size={20} /></button>}
          <input value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} maxLength={500} placeholder={listening ? 'Listening…' : 'Ask Bucky anything…'} aria-label="Message" enterKeyHint="send" disabled={!call} />
          <button className="btn primary" disabled={!text.trim() || busy} aria-label="Send"><Icon name="send" size={18} /></button>
        </form>
        <button className="link-btn newchat" disabled={busy} onClick={() => begin(true)}>Start a new enquiry</button>
      </footer>
    </div>
  );
}
