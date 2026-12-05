import { useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_FOLLOWUPS, DEMO_INCOMING, IS_DEMO, sendMessage, subscribe } from '../lib/channels.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';
import { extract, QUESTIONS } from '../lib/extract.js';
import { ORIGINS, STAYS, INTERESTS } from '../data/catalog.js';

// What the form will be filled with, read straight from this conversation
function LeadStrip({ c, onOpen, t, askKeys }) {
  const f = useMemo(() => extract(c.messages.filter((m) => m.dir === 'in').map((m) => m.text).join('\n')), [c.messages]);
  const fmt = (iso) => new Date(iso + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const chips = [
    f.size && t(`${f.size.value} people`), f.start && fmt(f.start.value), f.days && t(`${f.days.value} days`),
    f.origin && t(`from ${(ORIGINS[f.origin.value] || ORIGINS.other).short}`), f.stay && t(STAYS[f.stay.value]),
    ...(f.interests?.value || []).map((k) => t(INTERESTS.find((x) => x[0] === k)[1])),
    f.budget && `₹${f.budget.value.amount.toLocaleString('en-IN')}${f.budget.value.per ? ' pp' : ''}`, f.pickup && t('Pickup'),
  ].filter(Boolean);
  const keyFor = { members: ['ages', 'weights'] };
  const core = QUESTIONS.filter((q) => askKeys.includes(q.key));
  const miss = core.filter((q) => !(keyFor[q.key] || [q.key]).some((k) => f[k])).length;
  return (
    <div className="leadstrip">
      <span className="ls-label"><Icon name="spark" size={14} />{t('Read from chat')}</span>
      <div className="ls-chips">{chips.length ? chips.map((x, i) => <span key={i} style={{ '--i': i }}>{x}</span>) : <em className="muted">{t('No trip details yet')}</em>}</div>
      {miss > 0 ? <span className="ls-miss">{t(`${miss} to ask`)}</span> : <span className="ls-ok">{t('Ready to plan')}</span>}
      <button className="btn sm primary" onClick={onOpen}>{t('Open lead form')}</button>
    </div>
  );
}

const WINDOW_H = 24; // both platforms: 24h after the customer's last message
const lastIn = (c) => [...c.messages].reverse().find((m) => m.dir === 'in');
const needsReply = (c) => c.messages.length && c.messages[c.messages.length - 1].dir === 'in';
function windowLeft(c) {
  const m = lastIn(c); if (!m) return 0;
  return Math.max(0, WINDOW_H * 60 - (Date.now() - new Date(m.at).getTime()) / 60000);
}
const ChanIcon = ({ ch }) => <span className={`chan-dot ${ch}`} aria-label={ch === 'whatsapp' ? 'WhatsApp' : 'Instagram'}>{ch === 'whatsapp' ? 'WA' : 'IG'}</span>;
const Ticks = ({ s }) => (s ? <span className={`ticks ${s}`} aria-label={s}>{s === 'sent' ? '✓' : '✓✓'}</span> : null);

export default function Inbox({ askKeys, convos, setConvos, faqs, planReply, onBuildPlan, onRaiseTicket }) {
  const { t, locale } = useLang();
  const [sel, setSel] = useState(convos[0]?.id);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [simI, setSimI] = useState(0);
  const [err, setErr] = useState('');
  const [, tick] = useState(0);
  const end = useRef(null);
  const cur = convos.find((c) => c.id === sel);

  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(id); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [sel, cur?.messages.length]);
  // Mark as read when opened
  useEffect(() => { if (cur?.unread) setConvos((L) => L.map((c) => (c.id === cur.id ? { ...c, unread: 0 } : c))); }, [sel]);

  // Live mode: messages and statuses arrive from the bridge
  useEffect(() => subscribe((ev) => {
    if (ev.type === 'message') incoming({ channel: ev.channel, name: ev.name, handle: ev.channel === 'whatsapp' ? '+' + ev.from : ev.from, externalId: ev.from, text: ev.text, at: ev.at });
    if (ev.type === 'status') setConvos((L) => L.map((c) => ({ ...c, messages: c.messages.map((m) => (m.wid === ev.id ? { ...m, status: ev.status } : m)) })));
  }), []);

  function incoming({ channel, name, handle, externalId, text: body, at }) {
    const msg = { id: Math.random().toString(36).slice(2), dir: 'in', text: body, at: at || new Date().toISOString() };
    setConvos((L) => {
      const ex = L.find((c) => c.externalId === externalId);
      if (ex) return [{ ...ex, unread: (ex.unread || 0) + 1, messages: [...ex.messages, msg] }, ...L.filter((c) => c !== ex)];
      return [{ id: 'c' + Date.now(), channel, name, handle, externalId, unread: 1, messages: [msg] }, ...L];
    });
  }
  const simulate = (channel) => {
    const pool = DEMO_INCOMING.filter((x) => !channel || x.channel === channel), m = pool[simI % pool.length];
    setSimI(simI + 1); incoming(m);
  };
  const setStatus = (cid, mid, status) => setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, status } : m)) } : c)));

  const send = async (body = text) => {
    if (!cur || !body.trim()) return;
    const mid = Math.random().toString(36).slice(2), cid = cur.id;
    setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: [...c.messages, { id: mid, dir: 'out', text: body.trim(), at: new Date().toISOString(), status: 'sending' }] } : c)));
    setText(''); setErr('');
    try {
      const r = await sendMessage(cur, body.trim());
      setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, wid: r.id, status: 'sent' } : m)) } : c)));
      if (IS_DEMO) {
        setTimeout(() => setStatus(cid, mid, 'delivered'), 900);
        setTimeout(() => setStatus(cid, mid, 'read'), 2600);
        if (Math.random() < 0.6) setTimeout(() => setConvos((L) => L.map((c) => (c.id === cid ? { ...c, unread: c.id === sel ? 0 : 1, messages: [...c.messages, { id: Math.random().toString(36).slice(2), dir: 'in', text: DEMO_FOLLOWUPS[Math.floor(Math.random() * DEMO_FOLLOWUPS.length)], at: new Date().toISOString() }] } : c))), 4200);
      }
    } catch (e) { setStatus(cid, mid, 'failed'); setErr(e.message); }
  };

  const list = useMemo(() => convos
    .filter((c) => filter === 'all' || (filter === 'reply' ? needsReply(c) : c.channel === filter))
    .filter((c) => !q || (c.name + ' ' + c.handle + ' ' + c.messages.map((m) => m.text).join(' ')).toLowerCase().includes(q.toLowerCase())), [convos, filter, q]);
  const counts = { all: convos.length, whatsapp: convos.filter((c) => c.channel === 'whatsapp').length, instagram: convos.filter((c) => c.channel === 'instagram').length, reply: convos.filter(needsReply).length };
  const timeOf = (iso) => new Date(iso).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const left = cur ? windowLeft(cur) : 0;
  const closed = cur && left <= 0;

  return (
    <section className="inbox">
      <div className="card connect">
        <div className="conn"><ChanIcon ch="whatsapp" /><div><b>WhatsApp Business</b><small>{IS_DEMO ? t('Demo mode · simulated messages') : t('Connected via TripFlow bridge')}</small></div><span className={`pill ${IS_DEMO ? 'demo' : 'live'}`}>{IS_DEMO ? 'Demo' : 'Live'}</span></div>
        <div className="conn"><ChanIcon ch="instagram" /><div><b>Instagram DMs</b><small>{IS_DEMO ? t('Demo mode · simulated messages') : t('Connected via TripFlow bridge')}</small></div><span className={`pill ${IS_DEMO ? 'demo' : 'live'}`}>{IS_DEMO ? 'Demo' : 'Live'}</span></div>
        <div className="row wrap">
          <button className="btn" onClick={() => simulate('whatsapp')}><Icon name="plus" size={15} />{t('Simulate WhatsApp message')}</button>
          <button className="btn" onClick={() => simulate('instagram')}><Icon name="plus" size={15} />{t('Simulate Instagram DM')}</button>
        </div>
      </div>

      <div className="igrid">
        <div className="card ilist">
          <input className="search" placeholder="Search name, number, message" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search conversations" />
          <div className="filters">
            {[['all', 'All'], ['reply', 'Needs reply'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram']].map(([k, l]) => (
              <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t(l)} <span>{counts[k]}</span></button>
            ))}
          </div>
          <ul className="convos">
            {list.map((c, i) => {
              const last = c.messages[c.messages.length - 1];
              return (
                <li key={c.id} style={{ '--i': i }}>
                  <button className={`convo ${c.id === sel ? 'on' : ''}`} onClick={() => setSel(c.id)}>
                    <span className="avatar">{c.name.replace(/[^a-zA-Z]/g, '').slice(0, 1).toUpperCase()}<ChanIcon ch={c.channel} /></span>
                    <span className="cmain"><b>{c.name}</b><span className="trunc">{last.dir === 'out' ? '↩ ' : ''}{last.text}</span></span>
                    <span className="cside"><small>{timeOf(last.at)}</small>{c.unread ? <span className="badge">{c.unread}</span> : needsReply(c) ? <span className="dot" title="Needs reply" /> : null}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card thread">
          {!cur ? <p className="empty">{t('Pick a conversation.')}</p> : (
            <>
              <header className="thead">
                <span className="avatar lg">{cur.name.replace(/[^a-zA-Z]/g, '').slice(0, 1).toUpperCase()}<ChanIcon ch={cur.channel} /></span>
                <div><b>{cur.name}</b><small>{cur.handle} · {cur.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'}</small></div>
                <div className="row wrap tact">
                  <button className="btn sm ghost" onClick={() => onRaiseTicket(cur)}><Icon name="ticket" size={14} />{t('Raise ticket')}</button>
                </div>
              </header>
              <LeadStrip c={cur} onOpen={() => onBuildPlan(cur)} t={t} askKeys={askKeys} />
              <div className={`window ${closed ? 'closed' : left < 120 ? 'soon' : ''}`}>
                {closed
                  ? t(cur.channel === 'whatsapp' ? 'Reply window closed: WhatsApp needs an approved template message now.' : 'Reply window closed: Instagram only allows a human-agent tagged reply now.')
                  : t(`Reply window: ${left >= 60 ? Math.floor(Math.floor(left) / 60) + ' h ' : ''}${Math.floor(left) % 60} min left`)}
              </div>
              <div className="bubbles">
                {cur.messages.map((m) => (
                  <div key={m.id} className={`bubble ${m.dir}`}>
                    <p>{m.text}</p>
                    <small>{timeOf(m.at)} {m.dir === 'out' && (m.status === 'failed' ? <span className="fail">{t('Failed')}</span> : m.status === 'sending' ? '…' : <Ticks s={m.status} />)}</small>
                  </div>
                ))}
                <div ref={end} />
              </div>
              <div className="quick">
                <button onClick={() => setText(planReply)}><Icon name="route" size={13} />{t('Insert current plan')}</button>
                {faqs.slice(0, 4).map((f) => <button key={f.id} onClick={() => setText(f.a)} title={f.a}>{f.q}</button>)}
              </div>
              {err && <p className="note-warn">{err}</p>}
              <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <textarea rows={2} value={text} disabled={closed} onChange={(e) => setText(e.target.value)} placeholder={closed ? 'Window closed' : 'Type a reply…'} aria-label="Reply"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className={`btn primary send ${cur.channel}`} disabled={closed || !text.trim()}><Icon name="chat" size={16} />{t('Send')}</button>
              </form>
            </>
          )}
        </div>
      </div>
      {IS_DEMO && <p className="muted sm center">{t('Demo: nothing leaves this browser. To go live, run the TripFlow bridge with your Meta tokens (see README).')}</p>}
    </section>
  );
}
