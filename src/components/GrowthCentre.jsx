import { useEffect, useMemo, useState } from 'react';
import { rpc } from '../lib/db.js';
import { DESTINATIONS, PLACE_ACTS } from '../data/places.js';
import { ACTIVITIES, OPTIONS } from '../data/catalog.js';
import { rupees, fmtTime, toMin, shortName } from '../lib/planner.js';
import Icon from './Icon.jsx';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nice = (d) => new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const priceOf = (k) => PLACE_ACTS[k]?.p ?? (OPTIONS[k]?.find((o) => o.op === 'own') || OPTIONS[k]?.[0])?.p ?? 0;
const ago = (t) => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const STEP = { acts: 'choosing activities', start: 'giving a date', size: 'group size', stay: 'where they stay', name: 'their name', days: 'number of days', origin: 'where they come from', travel: 'how they travel', leave: 'leaving time', interests: 'choosing activities', budget: 'budget' };

function Copy({ text }) {
  const [ok, setOk] = useState(false);
  return <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); }}><Icon name="link" size={13} />{ok ? 'Copied' : 'Copy'}</button>;
}

// The operator's AI Growth Centre: everything is computed from this operator's real enquiries and seats
export default function GrowthCentre({ pin, place, opName, onTeach }) {
  const [g, setG] = useState(null), [slots, setSlots] = useState([]), [err, setErr] = useState('');
  const [approved, setApproved] = useState({}), [answers, setAnswers] = useState({});
  const load = async () => {
    try {
      const from = new Date(), to = new Date(); to.setDate(to.getDate() + 3);
      const [gg, ss] = await Promise.all([rpc('tf_op_growth', { p_pin: pin }), rpc('tf_op_slots', { p_pin: pin, p_from: iso(from), p_to: iso(to) })]);
      setG(gg); setSlots(ss); setErr('');
    } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [pin]);

  const d = DESTINATIONS[place];
  const now = new Date(), today = iso(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const last = (() => { const x = new Date(); x.setDate(x.getDate() + 3); return iso(x); })();
  const vacant = useMemo(() => slots.filter((s) => s.day <= last && !(s.day === today && toMin(s.slot) < nowMin + 60)).map((s) => ({ ...s, left: s.capacity - s.held, value: (s.capacity - s.held) * priceOf(s.activity) })).filter((s) => s.left > 0), [slots]);
  const atStake = vacant.reduce((t, s) => t + s.value, 0);
  const emptiest = [...vacant].filter((s) => s.held / s.capacity < 0.5 && priceOf(s.activity) > 0).sort((a, b) => b.value - a.value)[0];

  const convs = g?.conversations || [];
  const unconverted = convs.filter((c) => !c.has_hold && c.status !== 'human');
  const quotedNoYes = unconverted.filter((c) => c.phase === 'confirm' && c.quote_total);
  const reasons = {};
  for (const c of unconverted) {
    const k = c.phase === 'confirm' ? 'Saw the price, didn’t say yes' : (c.tickets || []).includes('safety') || (c.tickets || []).includes('health') ? 'Safety / health doubt (team to answer)' : (c.tickets || []).includes('question') ? 'Question we couldn’t answer' : `Stopped at ${STEP[c.lastKey] || 'the start'}`;
    reasons[k] = (reasons[k] || 0) + 1;
  }
  const reasonList = Object.entries(reasons).sort((a, b) => b[1] - a[1]);
  const booked = convs.filter((c) => c.has_hold).length;
  const conv = convs.length ? Math.round((booked / convs.length) * 100) : 0;

  const campaign = emptiest && {
    wa: `Hi! ${d.operator.name} here 👋 We still have ${emptiest.left} seats for ${shortName(emptiest.activity)} on ${nice(emptiest.day)} at ${fmtTime(toMin(emptiest.slot))} in ${d.name}, ${rupees(priceOf(emptiest.activity))} per person, everything included. Reply YES and our assistant will hold seats for you. (Reply STOP to opt out.)`,
    ig: `${nice(emptiest.day)} ka plan? ${shortName(emptiest.activity)} in ${d.name} 🔥 Sirf ${emptiest.left} seats bachi hain · ${rupees(priceOf(emptiest.activity))}/person · no hidden charges. Squad ko tag karo aur link se seat lock karo 👀 #${d.name} #bucketlist #weekendplans`,
  };

  if (err) return <section className="card growth"><p className="note-warn">{err}</p></section>;
  if (!g) return <section className="card growth"><p className="muted">Loading your growth data…</p></section>;
  return (
    <div className="growth">
      <div className="op-kpis">
        <div><b>{convs.length}</b><span>enquiries in 30 days</span></div>
        <div><b>{conv}%</b><span>became a hold ({booked})</span></div>
        <div className={unconverted.length ? 'warn' : ''}><b>{unconverted.length}</b><span>didn’t book yet</span></div>
        <div><b>{rupees(atStake)}</b><span>empty seats, next 3 days</span></div>
      </div>
      <div className="g-grid">
        <section className="card op-box">
          <h3>💸 Fill empty seats</h3>
          {!vacant.length ? <p className="muted sm">Every slot in the next 3 days is full. Nice.</p> : (
            <ul className="g-vac">{[...vacant].sort((a, b) => b.value - a.value).slice(0, 6).map((s) => (
              <li key={s.activity + s.day + s.slot}><span>{shortName(s.activity)} · {nice(s.day)} {fmtTime(toMin(s.slot))}</span><span><b>{s.left}</b>/{s.capacity} empty · {rupees(s.value)}</span></li>
            ))}</ul>
          )}
          {campaign && (
            <div className="g-draft">
              <small className="pb-h">AI campaign draft · for {shortName(emptiest.activity)}, {nice(emptiest.day)}</small>
              <p><b>WhatsApp (opted-in customers):</b> {campaign.wa}</p>
              <p><b>Instagram caption:</b> {campaign.ig}</p>
              <div className="row wrap"><Copy text={campaign.wa} /><Copy text={campaign.ig} />
                <button className={`btn sm ${approved.camp ? 'good' : 'primary'}`} onClick={() => setApproved((a) => ({ ...a, camp: !a.camp }))}>{approved.camp ? '✓ Approved' : 'Approve'}</button></div>
              <small className="muted">Built from your real empty seats and price list. Nothing is sent automatically, and no discounts are made up.</small>
            </div>
          )}
        </section>

        <section className="card op-box">
          <h3>🔎 Why people didn’t book</h3>
          {!reasonList.length ? <p className="muted sm">No lost enquiries yet.</p> : (
            <ul className="g-bars">{reasonList.map(([k, n]) => <li key={k}><span>{k}</span><i><em style={{ width: `${(n / unconverted.length) * 100}%` }} /></i><b>{n}</b></li>)}</ul>
          )}
          {quotedNoYes.length > 0 && <>
            <small className="pb-h">Follow-up drafts · they saw a price</small>
            {quotedNoYes.slice(0, 3).map((c) => {
              const msg = `Hi ${c.name?.split(' ')[0] || 'there'}! Your ${d.name} plan${c.size ? ` for ${c.size}` : ''}${c.start ? ` on ${nice(c.start)}` : ''} (${rupees(+c.quote_total)}) is still open. Seats are live, so they can go. Want me to hold them, or change anything?`;
              return <div key={c.id} className="g-draft sm"><p>{msg}</p><div className="row wrap"><Copy text={msg} /><small className="muted">{ago(c.updated_at)}</small></div></div>;
            })}
          </>}
        </section>

        <section className="card op-box">
          <h3>🧠 Teach your assistant <span className="muted">({g.kb_count} answers learnt)</span></h3>
          {!g.questions.length ? <p className="muted sm">No open questions. When a customer asks something the assistant doesn’t know, it lands here instead of being guessed.</p> : g.questions.map((q) => (
            <div key={q.id} className="op-ticket">
              <span className="oc ticket">Couldn’t answer · {q.name || 'Customer'}</span><p>“{q.question}”</p>
              <textarea rows={2} value={answers[q.id] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} placeholder="Type the correct answer once. The customer gets it now, and every future customer gets it automatically." />
              <button className="btn sm primary" disabled={!answers[q.id]?.trim()} onClick={async () => { await onTeach(q.id, answers[q.id]); setAnswers((a) => ({ ...a, [q.id]: '' })); load(); }}>Answer & save to knowledge</button>
            </div>
          ))}
          {g.kb.length > 0 && <details className="receipt"><summary>What it has learnt</summary><ul>{g.kb.map((k, i) => <li key={i}><b>{k.question}</b><br /><span className="muted">{k.answer}</span></li>)}</ul></details>}
        </section>
      </div>
    </div>
  );
}
