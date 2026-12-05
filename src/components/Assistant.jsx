import { useEffect, useRef, useState } from 'react';
import { answerQuestion } from '../lib/assistant.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

export default function Assistant({ faqs, setFaqs, unanswered, setUnanswered, onUnanswered, planText, operator }) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('chat');
  const [log, setLog] = useState([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ q: '', a: '' });
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [log]);
  useEffect(() => { const k = (e) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  const ask = async (text) => {
    const question = (text ?? q).trim(); if (!question || busy) return;
    setQ(''); setBusy(true); setLog((L) => [...L, { me: true, text: question }]);
    const r = await answerQuestion(question, { faqs, planText, lang });
    if (r.covered) setLog((L) => [...L, { text: r.answer, src: r.source }]);
    else {
      setLog((L) => [...L, { text: t('Good question! Let me confirm with the team and get back to you shortly.'), src: t('Not in your FAQs: ticket raised') }]);
      setUnanswered((U) => [{ id: Date.now().toString(36), q: question }, ...U]); onUnanswered(question);
    }
    setBusy(false);
  };
  const save = (e) => {
    e.preventDefault(); if (!form.q.trim() || !form.a.trim()) return;
    setFaqs((F) => [{ id: Date.now().toString(36), q: form.q.trim(), a: form.a.trim() }, ...F]);
    if (form.from) setUnanswered((U) => U.filter((x) => x.id !== form.from));
    setForm({ q: '', a: '' });
  };

  return (
    <>
      <button className={`fab ${open ? 'hide' : ''}`} onClick={() => setOpen(true)} aria-expanded={open}><Icon name="chat" size={20} />{t('Ask TripFlow')}</button>
      {open && (
        <section className="assistant" aria-label={t('Customer assistant')}>
          <header>
            <div><b>{t('Customer assistant')}</b><small>{t('Answers from your FAQs and this plan.')}</small></div>
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><Icon name="x" /></button>
          </header>
          {operator && (
            <div className="seg tabs">
              <button aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>{t('Chat')}</button>
              <button aria-pressed={tab === 'faq'} onClick={() => setTab('faq')}>{t('FAQs')} {unanswered.length > 0 && <span className="badge">{unanswered.length}</span>}</button>
            </div>
          )}
          {tab === 'chat' ? (
            <>
              <div className="log">
                {log.length === 0 && <div className="sugg">{faqs.slice(0, 3).map((f) => <button key={f.id} onClick={() => ask(f.q)}>{f.q}</button>)}</div>}
                {log.map((m, i) => (
                  <div key={i} className={`msg ${m.me ? 'me' : ''}`}>
                    {m.text}
                    {m.src && <small>{m.src}</small>}
                    {!m.me && <button className="copy" onClick={() => navigator.clipboard?.writeText(m.text).catch(() => {})}>{t('Copy for WhatsApp')}</button>}
                  </div>
                ))}
                {busy && <div className="msg typing"><i /><i /><i /></div>}
                <div ref={end} />
              </div>
              <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Can non-swimmers raft?" aria-label="Customer question" />
                <button className="btn primary" disabled={busy}>{t('Ask')}</button>
              </form>
            </>
          ) : (
            <div className="log faqs">
              {unanswered.length > 0 && <h4>{t('Unanswered questions')}</h4>}
              {unanswered.map((u) => (
                <div key={u.id} className="faq warn"><b>{u.q}</b>
                  <div className="row"><button className="btn sm" onClick={() => setForm({ q: u.q, a: '', from: u.id })}>{t('Answer & add')}</button><button className="btn ghost sm" onClick={() => setUnanswered((U) => U.filter((x) => x.id !== u.id))}>{t('Dismiss')}</button></div>
                </div>
              ))}
              <form className="faq-form" onSubmit={save}>
                <h4>{t('Add FAQ')}</h4>
                <input placeholder={t('Question')} value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} aria-label={t('Question')} />
                <textarea rows={3} placeholder={t('Answer')} value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} aria-label={t('Answer')} />
                <button className="btn primary sm">{t('Save')}</button>
              </form>
              {faqs.map((f) => (
                <div key={f.id} className="faq"><b>{f.q}</b><p>{f.a}</p><button className="btn ghost sm" onClick={() => setFaqs((F) => F.filter((x) => x.id !== f.id))}>{t('Delete')}</button></div>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
