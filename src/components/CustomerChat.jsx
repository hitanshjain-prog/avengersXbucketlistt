import { useEffect, useRef, useState } from 'react';
import { SEED_FAQS } from '../data/catalog.js';
import { OPERATOR, startCall, turn, profileOf, suggestions, dueCheckins, journeySteps } from '../lib/chatAgent.js';
import { rpc } from '../lib/db.js';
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
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// What a customer sees on their phone: a chat with the operator's booking assistant
export default function CustomerChat() {
  const [stage, setStage] = useState('login');
  const [phone, setPhone] = useState(() => { const p = cleanPhone(store.get('tf-phone')); return validPhone(p) ? p : ''; });
  const [name, setName] = useState('');
  const [lang, setLang] = useState(store.get('tf-lang-chat') || 'en');
  const [err, setErr] = useState('');
  const [msgs, setMsgs] = useState([]);
  const [call, setCall] = useState(null);
  const [conv, setConv] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const lastId = useRef(0), end = useRef(null), callRef = useRef(null), custRef = useRef(null);
  callRef.current = call;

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

  async function begin(fresh = false) {
    setErr('');
    const p = cleanPhone(phone);
    if (!validPhone(p)) { setErr('Enter a valid 10-digit mobile number, starting with 6, 7, 8 or 9.'); return; }
    if (name.trim() && !/^[\p{L} .'-]{2,40}$/u.test(name.trim())) { setErr('Name can only have letters and spaces.'); return; }
    setBusy(true);
    try {
      const r = await rpc('tf_start', { p_phone: p, p_name: name.trim() || null });
      custRef.current = r.customer; store.set('tf-phone', r.customer.phone); store.set('tf-lang-chat', lang);
      const profile = r.customer.profile || {};
      if (!fresh && r.conversation?.state) {
        // Same conversation, right where they left it
        setCall(r.conversation.state); setConv(r.conversation.id);
        lastId.current = r.messages.length ? r.messages[r.messages.length - 1].id : 0;
        setMsgs([...r.messages.map((m) => ({ id: m.id, who: m.who, text: m.text })), { id: 'wb', who: 'system', text: `Welcome back${r.customer.name ? ', ' + r.customer.name : ''}. Carry on where you left off.` }]);
      } else {
        let c = startCall({ profile: { ...profile, lang }, phone: p, lang, returning: !!profile.name, base: BASE() });
        if (!profile.name && name.trim()) { c.state.name = name.trim(); c.meta.fields.name = { src: 'profile', quote: 'entered at start' }; c.order = c.order.filter((k) => k !== 'name'); }
        const id = await rpc('tf_new_conversation', { p_customer: r.customer.id, p_state: c, p_lang: c.lang });
        const last = await rpc('tf_save', { p_conv: id, p_state: c, p_status: 'open', p_lang: c.lang, p_profile: profileOf(c, p), p_messages: c.says.map((x) => ({ who: 'ai', text: x })), p_promises: [], p_tickets: [] });
        lastId.current = last; setConv(id); setCall(c); setMsgs(c.says.map((x, i) => ({ id: 'a' + i, who: 'ai', text: x })));
      }
      setStage('chat');
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  async function send(t = text) {
    t = t.trim().slice(0, 500); if (!t || busy || !callRef.current || !/[\p{L}\p{N}]/u.test(t)) { if (t && !/[\p{L}\p{N}]/u.test(t)) setText(''); return; }
    setText(''); setBusy(true);
    setMsgs((M) => [...M, { id: 'c' + Date.now(), who: 'customer', text: t }]);
    try {
      const r = await turn(callRef.current, t, { faqs: SEED_FAQS, conversationId: conv });
      const said = r.call.says || [];
      setCall(r.call);
      for (const [i, x] of said.entries()) { await new Promise((ok) => setTimeout(ok, i ? 350 : 150)); setMsgs((M) => [...M, { id: 'a' + Date.now() + i, who: 'ai', text: x }]); }
      const last = await rpc('tf_save', { p_conv: conv, p_state: r.call, p_status: r.status, p_lang: r.call.lang, p_profile: profileOf(r.call, custRef.current?.phone),
        p_messages: [{ who: 'customer', text: t }, ...said.map((x) => ({ who: 'ai', text: x }))], p_promises: r.promises, p_tickets: r.tickets });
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
        <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>{OPERATOR.name}</b><small>Rafting · bungee · camping · {OPERATOR.place}</small></div></div>
        <h1>Plan and book your Rishikesh trip in 2 minutes</h1>
        <p className="muted">Chat with our booking assistant. It checks live seats, gives exact prices, and hands safety or refund questions to our team.</p>
        <form onSubmit={(e) => { e.preventDefault(); begin(); }} className="cust-form">
          <label className="field"><span>Your name</span><input value={name} onChange={(e) => setName(e.target.value.replace(/[^\p{L} .'-]/gu, '').slice(0, 40))} placeholder="Optional" autoComplete="given-name" maxLength={40} /></label>
          <label className="field"><span>Mobile number</span>
            <div className={`phonein ${phone && !validPhone(phone) ? 'bad' : ''}`}><span>+91</span>
              <input value={phone} onChange={(e) => { setPhone(cleanPhone(e.target.value)); setErr(''); }} inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={14} required aria-describedby="phonehint" /></div>
            <small id="phonehint" className={phone && !validPhone(phone) ? 'bad' : 'muted'}>{phone && !validPhone(phone) ? (phone.length < 10 ? `${10 - phone.length} more digit${phone.length === 9 ? '' : 's'}` : 'Indian mobile numbers start with 6, 7, 8 or 9') : '10-digit mobile. Made-up numbers are fine for the demo.'}</small>
          </label>
          <div className="langpick" role="group" aria-label="Language">{Object.entries(LANGS).map(([k, L]) => <button type="button" key={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{L.label}</button>)}</div>
          {err && <p className="note-warn">{err}</p>}
          <button className="btn primary full big" disabled={busy || !validPhone(phone)}>{busy ? 'Starting…' : 'Start chat'}</button>
        </form>
        <p className="muted sm">Made-up operator and data for The Next Bet. No real bookings or payments. Use the same number again and it remembers you.</p>
      </div>
    </div>
  );

  const chips = suggestions(call);
  return (
    <div className="cust chat">
      <header className="cust-head">
        <span className="mark"><Icon name="route" size={18} /></span>
        <div><b>{OPERATOR.name}</b><small>{busy ? 'typing…' : `Booking assistant · you: +91 ${String(custRef.current?.phone || phone).replace(/(\d{5})(\d{5})/, '$1 $2')}`}</small></div>
        <div className="langpick sm" role="group" aria-label="Language">{Object.entries(LANGS).map(([k, L]) => <button key={k} aria-pressed={(call?.lang || lang) === k} onClick={() => switchLang(k)}>{L.label}</button>)}</div>
      </header>
      <main className="cust-msgs" aria-live="polite">
        {msgs.map((m) => m.who === 'system' ? <p key={m.id} className="csys">{m.text}</p> : (
          <div key={m.id} className={`cmsg ${m.who}`}>
            {m.who === 'human' && <small>Team · {OPERATOR.name}</small>}
            <p>{m.text}</p>
          </div>
        ))}
        {call?.phase === 'confirm' && call.quote?.items?.length > 0 && !busy && (
          <div className="quotecard fade-in">
            <b>Your plan · seats checked just now</b>
            <ul>{call.quote.items.filter((i) => i.seats).map((i, n) => <li key={n}><span>{shortName(i.activity)}</span><span>{new Date(i.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(toMin(i.time))}</span><span>× {i.seats}</span></li>)}</ul>
            <div className="row between"><span>Total <b>{rupees(call.quote.total)}</b></span><button className="btn primary sm" onClick={() => send('Yes, hold it')}>Hold my seats</button></div>
          </div>
        )}
        {call?.booking && call.phase === 'done' && (
          <div className="quotecard booked fade-in">
            <b><Icon name="check" size={15} /> Booking {call.booking.id}{call.journey?.stage === 'complete' ? ' · trip complete' : ''}</b>
            <span>{call.journey?.stage === 'complete' ? 'Thanks for travelling with us' : `Seats held for 2 hours · ${rupees(call.booking.total)}`}</span>
            {call.journey && (
              <ol className="trip">{journeySteps(call.journey).map((it, i) => (
                <li key={i}><span>{it.label}<small> · {new Date(it.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small></span>
                  <span className="tsteps">{it.steps.map((st) => <i key={st.k} className={st.done ? 'on' : ''} title={{ leave: 'Left for it', arrive: 'Reached', after: 'Done and rated' }[st.k]}>{{ leave: 'On the way', arrive: 'Reached', after: 'Done' }[st.k]}</i>)}</span></li>
              ))}</ol>
            )}
            {call.journey && call.journey.stage !== 'complete' && <button className="link-btn" onClick={() => checkin(true)} disabled={busy}>Demo: skip to the next trip moment →</button>}
          </div>
        )}
        {busy && <div className="cmsg ai"><p className="typing"><i /><i /><i /></p></div>}
        <div ref={end} />
      </main>
      <footer className="cust-foot">
        {chips.length > 0 && <div className="cust-chips">{chips.map((c) => <button key={c} onClick={() => send(c)} disabled={busy}>{c}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="cust-input">
          {SR && <button type="button" className={`icon-btn neutral ${listening ? 'rec-on' : ''}`} onClick={listen} aria-label="Speak"><Icon name="mic" size={20} /></button>}
          <input value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} maxLength={500} placeholder={listening ? 'Listening…' : 'Type your message'} aria-label="Message" enterKeyHint="send" disabled={!call} />
          <button className="btn primary" disabled={!text.trim() || busy} aria-label="Send"><Icon name="send" size={18} /></button>
        </form>
        <button className="link-btn newchat" disabled={busy} onClick={() => begin(true)}>Start a new enquiry</button>
      </footer>
    </div>
  );
}
