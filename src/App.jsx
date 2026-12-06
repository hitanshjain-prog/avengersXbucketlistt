import { useEffect, useMemo, useState } from 'react';
import { ORIGINS, SAMPLE_ENQUIRY, SEED_FAQS } from './data/catalog.js';
import { buildPlan, summarize } from './lib/planner.js';
import { extract, applyFound, DEFAULT_ASK, DEMO_ANSWERS } from './lib/extract.js';
import { sendMessage, IS_DEMO } from './lib/channels.js';
import { buildReply } from './lib/reply.js';
import { LangContext, makeT } from './lib/i18n.js';
import { useStored } from './hooks/useStored.js';
import Header from './components/Header.jsx';
import LeadForm from './components/LeadForm.jsx';
import PlanView from './components/PlanView.jsx';
import ReplyBox from './components/ReplyBox.jsx';
import Tickets, { newTicket } from './components/Tickets.jsx';
import Assistant from './components/Assistant.jsx';
import CustomerView from './components/CustomerView.jsx';
import Inbox from './components/Inbox.jsx';
import CallCenter from './components/CallCenter.jsx';
import { DEMO_CONVOS } from './lib/channels.js';

const nextFriday = () => {
  const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const BLANK = {
  name: '', size: 5, start: nextFriday(), days: 5, origin: 'delhi', leave: '06:00', stay: 'tapovan', depart: '15:00', stretch: 'raft16',
  interests: ['rafting', 'bungee', 'aarti'], members: Array.from({ length: 5 }, () => ({ a: 25, w: 70 })),
  removed: [], closed: [], choice: {}, pref: 'own', wantVid: false,
  budget: null, pickup: '', food: '', notes: '', custom: {},
};
const EMPTY_META = { fields: {}, text: '', sourceId: null, questions: [] };
const inboundText = (c) => c.messages.filter((m) => m.dir === 'in').map((m) => m.text).join('\n');
// Fill a fresh form from a message. Nothing is kept from the previous lead.
const fresh = (text, profileName, sourceId = null) => {
  const r = applyFound(BLANK, EMPTY_META, extract(text), profileName);
  return { state: r.state, meta: { ...r.meta, text, sourceId, leadId: Math.random().toString(36).slice(2) } };
};
const INIT = fresh(SAMPLE_ENQUIRY);
const route = () => { const m = location.hash.match(/^#\/plan\/([\w-]+)/); return m ? m[1] : null; };

export default function App() {
  const [lang, setLang] = useStored('tf-lang', 'en');
  const [view, setView] = useState(/^#\/console\/calls/.test(location.hash) ? 'calls' : 'plan');
  const [input, setInput] = useState(INIT.state);
  const [meta, setMeta] = useState(INIT.meta);
  const [formConfig, setFormConfig] = useStored('tf-form', { hidden: [], custom: [] });
  const [flash, setFlash] = useState(false);
  const [tickets, setTickets] = useStored('tf-tickets', []);
  const [faqs, setFaqs] = useStored('tf-faqs', SEED_FAQS);
  const [unanswered, setUnanswered] = useStored('tf-unanswered', []);
  const [proposals, setProposals] = useStored('tf-proposals', {});
  const [replyLang, setReplyLang] = useState(lang === 'hi' ? 'hi' : 'en');
  const [showOptions, setShowOptions] = useState(true);
  const [linkId, setLinkId] = useState(null);
  const [custId, setCustId] = useState(route());
  const [toast, setToast] = useState('');
  const [convos, setConvos] = useStored('tf-convos', DEMO_CONVOS);
  const [bookings, setBookings] = useStored('tf-bookings', []);

  useEffect(() => { const f = () => setCustId(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 2600); return () => clearTimeout(id); }, [toast]);

  const ctx = useMemo(() => ({ lang, t: makeT(lang), locale: lang === 'hi' ? 'hi-IN' : 'en-IN' }), [lang]);
  const update = (patch, opts) => setInput((s) => ({ ...s, ...patch, ...(opts?.resetEdits ? { removed: [], closed: [], choice: {} } : {}) }));
  // Operator edits in the form are marked so new messages don't overwrite them
  const edit = (patch, keys) => {
    update(patch);
    if (keys.length) setMeta((m) => ({ ...m, fields: { ...m.fields, ...Object.fromEntries(keys.map((k) => [k, { src: 'edited', quote: m.fields[k]?.quote }])) } }));
  };
  const load = (r) => { setInput(r.state); setMeta(r.meta); setFlash(true); setTimeout(() => setFlash(false), 900); };
  const nameOf = (c) => (c.channel === 'instagram' ? c.name : c.name.split(' ')[0]);
  const source = meta.sourceId ? convos.find((c) => c.id === meta.sourceId) : null;

  // Live: when the customer sends more messages, fill in what's new (operator edits stay)
  useEffect(() => {
    if (!source) return;
    const txt = inboundText(source);
    if (txt === meta.text) return;
    const r = applyFound(input, meta, extract(txt), nameOf(source));
    setInput(r.state); setMeta({ ...r.meta, text: txt }); setFlash(true); setTimeout(() => setFlash(false), 900);
    setToast('Form updated from new message');
  }, [source]);

  const askCustomer = async (text, keys = []) => {
    if (!source) { navigator.clipboard?.writeText(text).catch(() => {}); setToast('Questions copied'); return; }
    const mid = Math.random().toString(36).slice(2), cid = source.id;
    setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: [...c.messages, { id: mid, dir: 'out', text, at: new Date().toISOString(), status: 'sending' }] } : c)));
    try {
      const r = await sendMessage(source, text);
      setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, wid: r.id, status: 'sent' } : m)) } : c)));
      setToast(source.channel === 'whatsapp' ? 'Questions sent on WhatsApp' : 'Questions sent on Instagram');
      if (IS_DEMO) {
        setTimeout(() => setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, status: 'read' } : m)) } : c))), 1200);
        const ans = keys.map((k) => DEMO_ANSWERS[k]).filter(Boolean);
        if (ans.length) setTimeout(() => setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: [...c.messages, { id: Math.random().toString(36).slice(2), dir: 'in', text: ans.join(', ').replace(/^./, (x) => x.toUpperCase()) + '. Thanks!', at: new Date().toISOString() }] } : c))), 3500);
      }
    } catch { setConvos((L) => L.map((c) => (c.id === cid ? { ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, status: 'failed' } : m)) } : c))); setToast('Could not send'); }
  };
  const sv = { ...input, role: 'op', originShort: (ORIGINS[input.origin] || ORIGINS.other).short };
  const plan = useMemo(() => buildPlan(sv), [input]);
  const sum = useMemo(() => summarize(plan, sv), [plan, input]);
  const link = linkId ? `${location.origin}${location.pathname}#/plan/${linkId}` : '';
  const reply = useMemo(() => buildReply({ plan, state: input, sum, lang: replyLang, showOptions, link }), [plan, input, sum, replyLang, showOptions, link]);
  const open = tickets.filter((x) => x.status !== 'resolved');
  const unread = convos.reduce((n, c) => n + (c.unread || 0), 0);

  // Messages left unanswered past the reply time become tickets automatically
  useEffect(() => {
    const check = () => {
      const late = convos.filter((c) => !c.ticketId && c.messages.length && c.messages[c.messages.length - 1].dir === 'in'
        && Date.now() - new Date(c.messages[c.messages.length - 1].at).getTime() > 60 * 60000);
      if (!late.length) return;
      const made = late.map((c) => ({ c, tk: newTicket({ channel: c.channel, name: c.name, phone: c.channel === 'whatsapp' ? c.handle.replace('+91 ', '') : c.handle, summary: c.messages[c.messages.length - 1].text }) }));
      setTickets((L) => [...made.map((x) => x.tk), ...L]);
      setConvos((L) => L.map((c) => { const m = made.find((x) => x.c.id === c.id); return m ? { ...c, ticketId: m.tk.id } : c; }));
    };
    check(); const id = setInterval(check, 30000); return () => clearInterval(id);
  }, [convos]);
  const raiseTicket = (c) => {
    const tk = newTicket({ channel: c.channel, name: c.name, phone: c.channel === 'whatsapp' ? c.handle.replace('+91 ', '') : c.handle, summary: [...c.messages].reverse().find((m) => m.dir === 'in')?.text || '' });
    setTickets((L) => [tk, ...L]); setConvos((L) => L.map((x) => (x.id === c.id ? { ...x, ticketId: tk.id } : x))); setToast('Ticket raised');
  };
  const planFromConvo = (c) => {
    load(fresh(inboundText(c), nameOf(c), c.id)); setView('plan'); scrollTo({ top: 0, behavior: 'smooth' });
  };
  // A finished AI call opens in the plan builder with everything the caller said
  const openFromCall = (state, fields, transcript = []) => {
    load({ state: { ...BLANK, ...state }, meta: { fields, text: transcript.filter((x) => x[0] === 'caller').map((x) => x[1]).join('\n'), sourceId: null, questions: [], via: 'call', leadId: Math.random().toString(36).slice(2) } });
    setView('plan'); scrollTo({ top: 0, behavior: 'smooth' });
  };
  const missedCalls = open.filter((x) => x.channel === 'call').length;
  const overdue = open.some((x) => new Date(x.due) < new Date());

  const makeLink = () => {
    const id = Math.random().toString(36).slice(2, 9);
    setProposals((P) => ({ ...P, [id]: { name: input.name || 'Guest', state: input, created: new Date().toISOString() } }));
    setLinkId(id); setToast('Customer link created'); return id;
  };
  const preview = () => { const id = linkId || makeLink(); location.hash = `/plan/${id}`; };
  const exitCustomer = () => { location.hash = '/console'; setCustId(null); setView('tickets'); };
  const changeLang = (l) => { setLang(l); setReplyLang(l === 'hi' ? 'hi' : 'en'); };

  const customerSubmit = (resp) => {
    setProposals((P) => ({ ...P, [custId]: { ...P[custId], resp: { ...resp, at: new Date().toISOString() } } }));
    const p = proposals[custId];
    const summary = (resp.status === 'confirmed' ? 'Confirmed the plan. Hold the slots.' : 'Asked for changes: ' + (resp.changes.join('; ') || 'see note')) + (resp.note ? ' — Note: ' + resp.note : '') + ' — Total ' + resp.total;
    setTickets((L) => [newTicket({ channel: 'plan', name: p?.name || 'Customer', summary, pid: custId }), ...L]);
  };
  const openCustomerVersion = (tk) => {
    const p = proposals[tk.pid];
    if (p?.resp) { setInput(p.resp.state); setView('plan'); scrollTo({ top: 0, behavior: 'smooth' }); setToast("Loaded the customer's version"); }
    else setToast('Customer version not found');
  };
  const buildFromTicket = (tk) => {
    const c = convos.find((x) => x.ticketId === tk.id);
    load(c ? fresh(inboundText(c), nameOf(c), c.id) : fresh(tk.summary, tk.name && !/unknown|visitor/i.test(tk.name) ? tk.name.split(' ')[0] : '')); setView('plan'); scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (custId) {
    const p = proposals[custId];
    return (
      <LangContext.Provider value={ctx}>
        {p ? <CustomerView key={custId} proposal={p} setLang={changeLang} onSubmit={customerSubmit} onExit={exitCustomer} />
          : <div className="app"><main className="shell narrow"><div className="card empty-state"><h2>Plan not found</h2><p className="muted">This plan link has expired or was created on another device. Ask your operator for a new one.</p><button className="btn" onClick={exitCustomer}>Back</button></div></main></div>}
        <Assistant faqs={faqs} setFaqs={setFaqs} unanswered={unanswered} setUnanswered={setUnanswered}
          onUnanswered={(q) => setTickets((L) => [newTicket({ channel: 'chat', name: 'Website visitor', summary: q }), ...L])} planText={reply} operator={false} />
      </LangContext.Provider>
    );
  }

  return (
    <LangContext.Provider value={ctx}>
      <div className="app">
        <Header missedCalls={missedCalls} view={view} setView={setView} openTickets={open.length} overdue={overdue} unread={unread} setLang={changeLang} sum={sum} />
        <main className="shell" key={view}>
          {view === 'plan' ? (
            <div className="layout fade-in">
              <LeadForm key={meta.leadId} input={input} meta={meta} edit={edit} source={source} config={formConfig} setConfig={setFormConfig}
                onPaste={(txt) => load(fresh(txt, ''))} onAsk={askCustomer} flash={flash} />
              <div className="stack">
                <PlanView plan={plan} sum={sum} s={sv} update={update}
                  title={`${ctx.t(`${input.members.length} people`)} · ${ctx.t(`${input.days} days`)} · ${ctx.t(`from ${(ORIGINS[input.origin] || ORIGINS.other).short}`)}`} />
                <ReplyBox text={reply} replyLang={replyLang} setReplyLang={setReplyLang} showOptions={showOptions} setShowOptions={setShowOptions} link={link} onMakeLink={makeLink} onPreview={preview} />
              </div>
            </div>
          ) : view === 'calls' ? (
            <div className="fade-in"><CallCenter askKeys={formConfig.ask || DEFAULT_ASK} faqs={faqs} base={BLANK} tickets={tickets} setTickets={setTickets} newTicket={newTicket}
              onOpenPlan={openFromCall} onBooked={(b) => { setBookings((L) => [b, ...L]); setToast('Booked on the call'); }} /></div>
          ) : view === 'inbox' ? (
            <div className="fade-in"><Inbox askKeys={formConfig.ask || DEFAULT_ASK} convos={convos} setConvos={setConvos} faqs={faqs} planReply={reply} onBuildPlan={planFromConvo} onRaiseTicket={raiseTicket} /></div>
          ) : (
            <div className="fade-in"><Tickets tickets={tickets} setTickets={setTickets} faqs={faqs} onBuildPlan={buildFromTicket} onOpenCustomerVersion={openCustomerVersion} /></div>
          )}
          <p className="foot muted">{ctx.t('Sample data · prototype')}</p>
        </main>
        <Assistant faqs={faqs} setFaqs={setFaqs} unanswered={unanswered} setUnanswered={setUnanswered}
          onUnanswered={(q) => setTickets((L) => [newTicket({ channel: 'chat', name: 'Website visitor', summary: q }), ...L])} planText={reply} operator />
        {toast && <div className="toast" role="status">{ctx.t(toast)}</div>}
      </div>
    </LangContext.Provider>
  );
}
