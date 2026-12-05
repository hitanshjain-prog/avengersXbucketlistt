import { useEffect, useMemo, useState } from 'react';
import { ASSIGNEES, CHANNELS, SIM_TICKETS, STATUSES } from '../data/catalog.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

const dueAt = (tk) => new Date(tk.due).getTime();
const code = (id) => 'T-' + String(id).slice(-4).toUpperCase();
function sla(tk, now) {
  if (tk.status === 'resolved') return ['Resolved', 'ok'];
  const d = Math.round((dueAt(tk) - now) / 60000), fmt = (m) => (m < 120 ? `${m} min` : `${Math.round(m / 60)} h`);
  return d < 0 ? [`Overdue ${fmt(-d)}`, 'bad'] : [`Reply in ${fmt(d)}`, d <= 10 ? 'warn' : 'ok'];
}
const FILTERS = [['open', 'Open'], ['over', 'Overdue'], ['plan', 'Plan responses'], ['call', 'Missed calls'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['chat', 'Chat'], ['email', 'Email'], ['resolved', 'Resolved'], ['all', 'All']];

export function newTicket(o) {
  const c = new Date();
  return { id: Math.random().toString(36).slice(2, 10), channel: o.channel, name: o.name || 'Unknown', phone: o.phone || '', summary: o.summary || '', pid: o.pid || '',
    status: 'new', assignee: 'Unassigned', created: c.toISOString(), due: new Date(c.getTime() + CHANNELS[o.channel].mins * 60000).toISOString(), notes: [] };
}

export default function Tickets({ tickets, setTickets, faqs, onBuildPlan, onOpenCustomerVersion }) {
  const { t, locale } = useLang();
  const [filter, setFilter] = useState('open');
  const [sel, setSel] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [form, setForm] = useState(null);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [sim, setSim] = useState(0);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);

  const match = (tk, f) => {
    const open = tk.status !== 'resolved';
    return f === 'all' || (f === 'open' && open) || (f === 'over' && open && dueAt(tk) < now) || (f === 'resolved' && !open) || (CHANNELS[f] && open && tk.channel === f);
  };
  const list = useMemo(() => tickets.filter((tk) => match(tk, filter)).sort((a, b) => (a.status === 'resolved' || b.status === 'resolved' ? (b.updated || b.created).localeCompare(a.updated || a.created) : dueAt(a) - dueAt(b))), [tickets, filter, now]);
  const open = tickets.filter((x) => x.status !== 'resolved'), over = open.filter((x) => dueAt(x) < now);
  const today = new Date().toDateString();
  const cur = tickets.find((x) => x.id === sel);
  const upd = (id, patch) => setTickets((L) => L.map((x) => (x.id === id ? { ...x, ...patch, updated: new Date().toISOString() } : x)));
  const add = (o) => { const tk = newTicket(o); setTickets((L) => [tk, ...L]); setSel(tk.id); setDraft(''); };
  const when = (iso) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const draftReply = () => {
    const words = (cur.summary.toLowerCase().match(/[a-z]{3,}/g) || []);
    const f = faqs.map((x) => [x, words.filter((w) => (x.q + ' ' + x.a).toLowerCase().includes(w)).length]).sort((a, b) => b[1] - a[1])[0];
    const first = cur.name && !/unknown/i.test(cur.name) ? ' ' + cur.name.split(' ')[0] : '';
    setDraft((cur.channel === 'call' ? `Hi${first}, sorry we missed your call! ` : `Hi${first}, thanks for your message! `) +
      (f && f[1] >= 2 ? f[0].a : "Tell us your group size, dates and what you'd like to do, and we'll send a plan with prices shortly."));
  };

  return (
    <section className="tickets">
      <div className="kpi-row">
        {[[open.length, 'open tickets'], [over.length, 'past reply time', over.length ? 'bad' : ''], [open.filter((x) => x.channel === 'call').length, 'missed calls to return'],
          [tickets.filter((x) => x.status === 'resolved' && new Date(x.updated || x.created).toDateString() === today).length, 'resolved today']].map(([n, l, c]) => (
          <div key={l} className={`card stat ${c || ''}`}><b>{n}</b><span>{t(l)}</span></div>
        ))}
      </div>
      <div className="tgrid">
        <div className="card tlist">
          <div className="filters">
            {FILTERS.map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t(l)} <span>{tickets.filter((x) => match(x, k)).length}</span></button>)}
          </div>
          <div className="row wrap">
            <button className="btn" onClick={() => { add(SIM_TICKETS[sim % SIM_TICKETS.length]); setSim(sim + 1); }}><Icon name="phone" size={15} />{t('Simulate incoming')}</button>
            <button className="btn primary" onClick={() => setForm({ channel: 'call', name: '', phone: '', summary: '' })}><Icon name="plus" size={15} />{t('New ticket')}</button>
          </div>
          {form && (
            <form className="newform" onSubmit={(e) => { e.preventDefault(); add(form); setForm(null); }}>
              <div className="grid2">
                <label className="field"><span>{t('Came in as')}</span>
                  <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>{Object.entries(CHANNELS).map(([k, c]) => <option key={k} value={k}>{t(c.label)}</option>)}</select></label>
                <label className="field"><span>{t('Phone')}</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
              </div>
              <label className="field"><span>{t('Customer name')}</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="field"><span>{t('What do they need?')}</span><textarea rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
              <div className="row"><button className="btn primary">{t('Create ticket')}</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>{t('Cancel')}</button></div>
            </form>
          )}
          <ul className="tcards">
            {list.length === 0 && <li className="empty">{t('All clear. Every call and message has been handled.')}</li>}
            {list.map((tk, i) => {
              const [txt, cls] = sla(tk, now);
              return (
                <li key={tk.id} style={{ '--i': i }}>
                  <button className={`tcard ${tk.id === sel ? 'on' : ''}`} onClick={() => { setSel(tk.id); setDraft(''); }}>
                    <span className={`chan ch-${tk.channel}`}>{CHANNELS[tk.channel].code}</span>
                    <span className="tmain"><b>{tk.name}</b><small>{code(tk.id)} · {t(CHANNELS[tk.channel].label)} · {t(STATUSES[tk.status])} · {t(tk.assignee)}</small><span className="trunc">{tk.summary}</span></span>
                    <span className={`sla ${cls}`}>{t(txt)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card tdetail">
          {!cur ? <p className="empty">{t('Pick a ticket to see it here.')}</p> : (
            <div key={cur.id} className="fade-in">
              <div className="row between">
                <div><h2>{cur.name}</h2><p className="muted sm">{code(cur.id)} · {t(CHANNELS[cur.channel].label)} · {t(`opened ${when(cur.created)}`)}{cur.phone ? ' · ' + cur.phone : ''}</p></div>
                <span className={`sla ${sla(cur, now)[1]}`}>{t(sla(cur, now)[0])}</span>
              </div>
              <p className="summary">{cur.summary || '—'}</p>
              <div className="grid2">
                <label className="field"><span>{t('Status')}</span>
                  <select value={cur.status} onChange={(e) => upd(cur.id, { status: e.target.value })}>{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></label>
                <label className="field"><span>{t('Assigned to')}</span>
                  <select value={cur.assignee} onChange={(e) => upd(cur.id, { assignee: e.target.value, status: cur.status === 'new' ? 'progress' : cur.status })}>{ASSIGNEES.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select></label>
              </div>
              <div className="row wrap">
                {cur.pid && <button className="btn primary" onClick={() => onOpenCustomerVersion(cur)}>{t("Open customer's version")}</button>}
                {cur.phone && <a className="btn" href={`tel:+91${cur.phone.replace(/\D/g, '')}`}><Icon name="phone" size={15} />{t('Call back')}</a>}
                {cur.phone && <a className="btn" href={`https://wa.me/91${cur.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={15} />{t('Open WhatsApp')}</a>}
                <button className="btn" onClick={draftReply}><Icon name="spark" size={15} />{t('Draft reply')}</button>
                {!cur.pid && <button className="btn" onClick={() => { onBuildPlan(cur); if (cur.status === 'new') upd(cur.id, { status: 'progress' }); }}><Icon name="route" size={15} />{t('Build a plan from this')}</button>}
                {cur.status !== 'resolved' && <button className="btn good" onClick={() => upd(cur.id, { status: 'resolved' })}><Icon name="check" size={15} />{t('Mark resolved')}</button>}
              </div>
              {draft && <label className="field fade-in"><span>{t('Reply draft')}</span><textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>}
              <h3 className="sub">{t('Notes')}</h3>
              <ul className="notes">
                {cur.notes.length === 0 && <li className="muted">{t('No notes yet.')}</li>}
                {cur.notes.map((n, i) => <li key={i}>{n.t}<small>{when(n.at)}</small></li>)}
              </ul>
              <form className="row" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; upd(cur.id, { notes: [...cur.notes, { t: note.trim(), at: new Date().toISOString() }] }); setNote(''); }}>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called back, no answer" aria-label="Add note" /><button className="btn">{t('Add')}</button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
