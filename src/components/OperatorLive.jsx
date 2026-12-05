import { useEffect, useMemo, useState } from 'react';
import { rpc } from '../lib/db.js';
import { DESTINATIONS } from '../data/places.js';
import { OPERATOR } from '../lib/chatAgent.js';
import { ACTIVITIES, ORIGINS, STAYS, INTERESTS } from '../data/catalog.js';
import { rupees, fmtTime, toMin, shortName } from '../lib/planner.js';
import Icon from './Icon.jsx';
import GrowthCentre from './GrowthCentre.jsx';

const ago = (t) => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`; };
const clock = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const KIND = { info: 'Answered from knowledge',  checkin: 'Trip check-in', quote: 'Quoted', hold: 'Held seats', price: 'Price', availability: 'Seats info', handover: 'Handed over', staff: 'Team reply' };
const REASON = { question: 'Couldn’t answer (teach it)', other: 'Needs the team', safety: 'Safety', health: 'Health', refund: 'Refund / cancel', complaint: 'Complaint', person: 'Wants a person' };
const FIELD = { name: 'Name', acts: 'Wants', start: 'Arrival', days: 'Days', origin: 'From', travel: 'Travel', leave: 'Leaves / reaches', stay: 'Staying', size: 'Group', interests: 'Wants', budget: 'Budget', members: 'Ages/weights' };

function fieldValue(k, s) {
  if (k === 'acts') return (s.acts || []).map(shortName).join(', ');
  if (k === 'stay' && !STAYS[s.stay] && s.stay !== 'otherStay') return s.stay || 'Not decided';
  if (k === 'origin') return s.originName || ORIGINS[s.origin]?.short;
  if (k === 'stay') return s.stay === 'otherStay' ? s.stayName : STAYS[s.stay];
  if (k === 'interests') return s.interests.map((x) => INTERESTS.find((i) => i[0] === x)?.[1]).join(', ');
  if (k === 'budget') return s.budget ? `${rupees(s.budget.amount)} pp` : '—';
  if (k === 'start') return new Date(s.start + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  if (k === 'members') return s.members.map((m) => `${m.a}y/${m.w}kg`).join(', ');
  return String(s[k] ?? '—');
}

// The operator's live screen: every enquiry, what the assistant promised, what's still open
export default function OperatorLive() {
  const [pin, setPin] = useState(() => { try { return sessionStorage.getItem('tf-pin') || ''; } catch { return ''; } });
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const [data, setData] = useState(null);
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  const [tab, setTab] = useState('enquiries');
  const [filter, setFilter] = useState('all');
  const [reply, setReply] = useState('');
  const [inv, setInv] = useState({});
  const [day, setDay] = useState(iso(new Date()));
  const [teach, setTeach] = useState({});

  const load = async (p = pin) => {
    try {
      const d = await rpc('tf_op_overview', { p_pin: p }); setData(d); setOk(true); setErr('');
      try { sessionStorage.setItem('tf-pin', p); } catch { /* ignore */ }
      if (!sel && d.conversations[0]) setSel(d.conversations[0].id);
    } catch (e) { setErr(/Too many/.test(e.message) ? e.message : /PIN/.test(e.message) ? 'Wrong PIN' : e.message); setOk(false); }
  };
  useEffect(() => { if (pin) load(); }, []);
  useEffect(() => { if (!ok) return; const id = setInterval(load, 5000); return () => clearInterval(id); }, [ok, pin, sel]);
  useEffect(() => {
    if (!ok || !sel) return;
    const f = () => rpc('tf_op_conversation', { p_pin: pin, p_conv: sel }).then(setDetail).catch(() => {});
    f(); const id = setInterval(f, 5000); return () => clearInterval(id);
  }, [ok, sel]);
  const loadSeats = async () => {
    const from = new Date(), to = new Date(); to.setDate(to.getDate() + 35);
    const rows = await rpc('tf_op_slots', { p_pin: pin, p_from: iso(from), p_to: iso(to) });
    const out = {}; for (const r of rows) out[`${r.activity}|${r.day}|${r.slot}`] = { capacity: r.capacity, held: r.held }; return out;
  };
  useEffect(() => { if (!ok || tab !== 'seats') return; const f = () => loadSeats().then(setInv).catch(() => {}); f(); const id = setInterval(f, 8000); return () => clearInterval(id); }, [ok, tab]);

  const act = async (fn, args) => { await rpc(fn, { p_pin: pin, ...args }); load(); if (sel) rpc('tf_op_conversation', { p_pin: pin, p_conv: sel }).then(setDetail); };
  const list = useMemo(() => (data?.conversations || []).filter((c) => filter === 'all' || (filter === 'open' ? c.open_tickets > 0 || c.status === 'human' : c.status === filter)), [data, filter]);

  if (!ok) return (
    <div className="cust"><div className="cust-card fade-in">
      <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>TripFlow for operators</b><small>{Object.values(DESTINATIONS).map((d) => d.operator.name).join(' · ')}</small></div></div>
      <h1>Operator sign-in</h1>
      <p className="muted">Your PIN opens your business only: your enquiries, your promises, your seats.</p>
      <form className="cust-form" onSubmit={(e) => { e.preventDefault(); load(pin); }}>
        <label className="field"><span>PIN</span><input type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\s/g, ''))} inputMode="numeric" autoComplete="current-password" autoFocus /></label>
        {err && <p className="note-warn">{err}</p>}
        <button className="btn primary full big">Open</button>
      </form>
    </div></div>
  );

  const c = detail?.conversation, st = c?.state?.state, fields = c?.state?.meta?.fields || {};
  const openT = (detail?.tickets || []).filter((t) => t.status === 'open');
  const days = [...Array(10)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return iso(d); });
  const acts = [...new Set(Object.keys(inv).map((k) => k.split('|')[0]))].sort((a, b) => Object.keys(ACTIVITIES).indexOf(a) - Object.keys(ACTIVITIES).indexOf(b));

  return (
    <div className="oplive">
      <header className="op-head">
        <span className="mark"><Icon name="route" size={18} /></span>
        <div><b>{data.operator?.name || OPERATOR.name}</b><small>{DESTINATIONS[data.operator?.place]?.emoji} {DESTINATIONS[data.operator?.place]?.name} · live, updates every 5 s</small></div>
        <nav className="seg">{[['enquiries', 'Enquiries'], ['growth', '✨ Growth'], ['seats', 'Seats']].map(([k, l]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{l}</button>)}</nav>
        <a className="btn sm" href="#/chat" target="_blank" rel="noreferrer"><Icon name="chat" size={14} />Customer chat</a>
        <button className="btn sm ghost" onClick={() => { try { sessionStorage.removeItem('tf-pin'); } catch { /* ignore */ } setOk(false); setPin(''); setData(null); setDetail(null); setSel(null); }}>Sign out</button>
      </header>
      <div className="op-kpis">
        <div><b>{data.conversations.length}</b><span>enquiries</span></div>
        <div className={data.tickets_open ? 'warn' : ''}><b>{data.tickets_open}</b><span>waiting for a person</span></div>
        <div><b>{data.holds_active}</b><span>seats on hold</span></div>
        <div><b>{rupees(data.held_value)}</b><span>held value</span></div>
      </div>

      {tab === 'growth' ? (
        <GrowthCentre pin={pin} place={data.operator?.place} opName={data.operator?.name} onTeach={(id, ans) => act('tf_op_teach', { p_ticket: id, p_answer: ans })} />
      ) : tab === 'seats' ? (
        <section className="card seats">
          <div className="row wrap">{days.map((d) => <button key={d} className={`daychip ${d === day ? 'on' : ''}`} onClick={() => setDay(d)}>{new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</button>)}</div>
          <div className="seatgrid">
            {acts.map((k) => {
              const rows = Object.entries(inv).filter(([x]) => x.startsWith(`${k}|${day}|`));
              return (
                <div key={k} className="seatrow">
                  <b>{shortName(k)}{/raft/.test(k) ? ` · ${ACTIVITIES[k].name.split(', ').pop()}` : ''}</b>
                  <div className="seatslots">{rows.map(([x, r]) => {
                    const left = r.capacity - r.held, pct = r.held / r.capacity;
                    return <div key={x} className={`seatslot ${left === 0 ? 'full' : pct > 0.75 ? 'tight' : ''}`}><span>{fmtTime(toMin(x.split('|')[2]))}</span><i><em style={{ width: `${pct * 100}%` }} /></i><small>{left === 0 ? 'Full' : `${left} of ${r.capacity} left`}</small></div>;
                  })}</div>
                </div>
              );
            })}
          </div>
          <p className="muted sm">The assistant only offers slots with enough seats left. Holds take seats out straight away and give them back after 2 hours if not paid.</p>
        </section>
      ) : (
        <div className="op-grid">
          <aside className="card op-list">
            <div className="filters">{[['all', 'All'], ['open', 'Needs a person'], ['booked', 'Held'], ['human', 'Asked for staff']].map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
            {!list.length && <p className="muted sm">No enquiries yet. Open the customer chat and send one.</p>}
            <ul>{list.map((x) => (
              <li key={x.id}><button className={`convo ${x.id === sel ? 'on' : ''}`} onClick={() => setSel(x.id)}>
                <span className="avatar">{(x.name || '?')[0].toUpperCase()}</span>
                <span className="cmain"><b>{x.name || x.phone}{x.returning ? <em className="tagret">returning</em> : null}</b><span className="trunc">{x.last ? `${x.last.who === 'customer' ? '' : x.last.who === 'ai' ? 'AI: ' : 'Team: '}${x.last.text}` : '—'}</span></span>
                <span className="cside"><small>{ago(x.updated_at)}</small>
                  {x.open_tickets > 0 ? <span className="badge bad">{x.open_tickets}</span> : x.status === 'booked' ? <span className="pill live">Held</span> : null}</span>
              </button></li>
            ))}</ul>
          </aside>

          {!detail ? <div className="card op-empty"><p className="muted">Pick an enquiry.</p></div> : (
            <>
              <section className="card op-thread">
                <header className="thead"><span className="avatar lg">{(detail.customer.name || '?')[0].toUpperCase()}</span>
                  <div><b>{detail.customer.name || 'Unknown'}</b><small>{detail.customer.phone} · {detail.history > 1 ? `${detail.history} enquiries` : 'first enquiry'} · {c.lang}</small></div>
                  <span className={`pill ${c.status === 'booked' ? 'live' : c.status === 'human' ? 'demo' : ''}`}>{{ booked: 'Seats held', human: 'Wants staff', open: 'Open', closed: 'Closed' }[c.status]}</span></header>
                <div className="bubbles">{detail.messages.map((m) => (
                  <div key={m.id} className={`bubble ${m.who === 'customer' ? 'in' : 'out'} ${m.who}`}><small className="who">{m.who === 'customer' ? detail.customer.name || 'Customer' : m.who === 'ai' ? 'AI' : 'Team'}</small><p>{m.text}</p><small>{clock(m.at)}</small></div>
                ))}</div>
                <form className="composer" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) act('tf_op_reply', { p_conv: sel, p_text: reply }).then(() => setReply('')); }}>
                  <textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply as the team (the customer sees it in their chat)" />
                  <button className="btn primary" disabled={!reply.trim()}>Send</button>
                </form>
              </section>

              <section className="op-side">
                <div className="card op-box">
                  <h3>Open <span className="muted">({openT.length + (detail.holds.filter((h) => h.status === 'held').length)})</span></h3>
                  {openT.map((t) => (
                    <div key={t.id} className="op-ticket"><span className={`oc ticket`}>{REASON[t.reason] || t.reason}</span><p>“{t.question}”</p>
                      {t.reason === 'question' && <><textarea rows={2} value={teach[t.id] || ''} onChange={(e) => setTeach((x) => ({ ...x, [t.id]: e.target.value }))} placeholder="Answer once: sent to the customer and saved for every future customer" />
                        <button className="btn sm primary" disabled={!teach[t.id]?.trim()} onClick={() => act('tf_op_teach', { p_ticket: t.id, p_answer: teach[t.id] }).then(() => setTeach((x) => ({ ...x, [t.id]: '' })))}>Answer & save to knowledge</button></>}
                      <div className="row"><small className="muted">{ago(t.at) === 'now' ? 'just now' : `${ago(t.at)} ago`}</small><button className="btn sm" onClick={() => act('tf_op_resolve', { p_ticket: t.id })}><Icon name="check" size={13} />Resolved</button></div></div>
                  ))}
                  {detail.holds.filter((h) => h.status === 'held').map((h) => (
                    <div key={h.id} className="op-ticket hold"><span className="oc booked">Hold {h.id}</span>
                      <ul>{h.items.map((i, n) => <li key={n}>{shortName(i.activity)} · {new Date(i.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} {fmtTime(toMin(i.time))} × {i.seats}</li>)}</ul>
                      {st && c.state.journey && <small className="trip-op">Trip: <b>{c.state.journey.stage}</b>{c.state.journey.ratings?.length ? ` · rated ${c.state.journey.ratings.join(', ')}/5` : ''}</small>}
                      <div className="row"><small className="muted">{rupees(h.total)} · expires {clock(h.expires_at)}</small><button className="btn sm" onClick={() => act('tf_op_confirm', { p_hold: h.id })}>Mark paid</button></div></div>
                  ))}
                  {!openT.length && !detail.holds.some((h) => h.status === 'held') && <p className="muted sm">Nothing waiting.</p>}
                </div>
                <div className="card op-box">
                  <h3>What we promised</h3>
                  {!detail.promises.length && <p className="muted sm">No prices, seats or holds given yet.</p>}
                  <ol className="promises">{detail.promises.map((p, i) => <li key={i}><span className={`oc k-${p.kind}`}>{KIND[p.kind] || p.kind}</span><p>{p.text}</p><small className="muted">{clock(p.at)}</small></li>)}</ol>
                </div>
                <div className="card op-box">
                  <h3>What we know</h3>
                  {st ? <dl className="known">{Object.keys(FIELD).filter((k) => fields[k]).map((k) => <div key={k}><dt>{FIELD[k]}</dt><dd>{fieldValue(k, st)} {fields[k].src === 'memory' ? <em className="tagret">remembered</em> : null}</dd></div>)}</dl> : <p className="muted sm">—</p>}
                  {detail.holds.some((h) => h.status !== 'held') && <p className="muted sm">Earlier holds: {detail.holds.filter((h) => h.status !== 'held').map((h) => `${h.id} (${h.status})`).join(', ')}</p>}
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
