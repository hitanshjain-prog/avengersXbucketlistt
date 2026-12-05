import { useMemo, useState } from 'react';
import { INTERESTS, ORIGINS, STAYS, ACTIVITIES } from '../data/catalog.js';
import { QUESTIONS, STEPS, DEFAULT_ASK, askMessage } from '../lib/extract.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

// Step-by-step lead form. Every field is filled from the customer's messages;
// the operator only checks, edits, or asks the customer for what's missing.
export default function LeadForm({ input, meta, edit, source, config, setConfig, onPaste, onAsk, flash }) {
  const { t, lang } = useLang();
  const [step, setStep] = useState(0);
  const [showMsg, setShowMsg] = useState(true);
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState('');
  const [customising, setCustomising] = useState(false);
  const [newQ, setNewQ] = useState('');

  const askKeys = config.ask || DEFAULT_ASK;
  const visible = QUESTIONS.filter((q) => q.core || !config.hidden.includes(q.key));
  const raw = (k) => meta.fields[k]?.src || 'default';
  // Missing and worth asking = amber; missing but fine to assume = grey "default"
  const src = (k) => (raw(k) === 'default' ? (askKeys.includes(k) ? 'default' : 'assumed') : raw(k));
  const missing = visible.filter((q) => src(q.key) === 'default');
  const filled = visible.filter((q) => raw(q.key) !== 'default').length;
  const customOpen = config.custom.filter((q) => !(input.custom || {})[q]);
  const missingIn = (stepKey) => missing.filter((q) => q.step === stepKey).length + (stepKey === 'extras' ? customOpen.length : 0);
    const ask = askMessage({ name: input.name, missing, custom: customOpen, lang: lang === 'hi' ? 'hi' : 'en' });
  const cur = STEPS[step][0];

  const setSize = (v) => {
    const size = Math.max(1, Math.min(20, +v || 1));
    edit({ size, members: Array.from({ length: size }, (_, i) => input.members[i] || { a: 25, w: 70 }) }, ['size']);
  };
  const toggle = (k) => edit({ interests: input.interests.includes(k) ? input.interests.filter((x) => x !== k) : [...input.interests, k] }, ['interests']);
  const setMember = (i, key, v) => edit({ members: input.members.map((m, j) => (j === i ? { ...m, [key]: +v } : m)) }, ['members']);

  const marked = useMemo(() => highlight(meta.text || '', Object.values(meta.fields).filter((f) => f.src === 'msg' || f.src === 'call').map((f) => f.quote)), [meta]);

  return (
    <aside className={`card panel lead ${flash ? 'flash' : ''}`}>
      <div className="row between">
        <h2>{t('New enquiry')}</h2>
        <button className="icon-btn neutral" onClick={() => setCustomising(!customising)} aria-pressed={customising} title={t('Customise questions')}><Icon name="gear" size={17} /></button>
      </div>

      <div className="source">
        {source ? <><span className={`chan-dot ${source.channel}`}>{source.channel === 'whatsapp' ? 'WA' : 'IG'}</span><span><b>{source.name}</b> <small className="muted">{t('Updates as they message')}</small></span></>
          : meta.via === 'call' ? <><span className="chan-dot phone"><Icon name="phone" size={12} /></span><span><b>{input.name || t('Caller')}</b> <small className="muted">{t('Filled by the AI call agent')}</small></span></>
          : <><span className="chan-dot paste"><Icon name="chat" size={12} /></span><span><b>{t('Pasted message')}</b></span></>}
        <button className="link-btn" onClick={() => setShowMsg(!showMsg)}>{showMsg ? t('Hide') : t('Show')}</button>
      </div>
      {showMsg && <p className="msg-read" title={t('Highlighted words filled the form')}>{marked}</p>}
      {showMsg && meta.questions?.length > 0 && (
        <div className="asked"><small>{t('Customer asked')}</small>{meta.questions.map((q) => <span key={q}>{q}</span>)}</div>
      )}
      {!pasting ? <button className="link-btn" onClick={() => setPasting(true)}><Icon name="plus" size={13} />{t('Paste a message from a call or another app')}</button> : (
        <div className="paste-box">
          <textarea rows={3} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t('Message')} placeholder={t('Paste the customer’s message')} />
          <div className="row"><button className="btn sm primary" disabled={!draft.trim()} onClick={() => { onPaste(draft); setPasting(false); setDraft(''); setStep(0); }}>{t('Fill the form')}</button>
            <button className="btn sm ghost" onClick={() => setPasting(false)}>{t('Cancel')}</button></div>
        </div>
      )}

      {customising && (
        <div className="customise fade-in">
          <b>{t('Questions in this form')}</b>
          <p className="muted sm">{t('Choose which questions show, and which ones to ask the customer when the message doesn’t answer them. The rest use your defaults.')}</p>
          <div className="qtable" role="table">
            <div className="qrow head" role="row"><span>{t('Question')}</span><span>{t('Show')}</span><span>{t('Ask if missing')}</span></div>
            {QUESTIONS.map((q) => {
              const shown = q.core || !config.hidden.includes(q.key);
              return (
                <div key={q.key} className="qrow" role="row">
                  <span>{t(q.label)}</span>
                  <input type="checkbox" aria-label={`Show ${q.label}`} checked={shown} disabled={q.core} title={q.core ? t('Needed for the plan') : ''}
                    onChange={(e) => setConfig({ ...config, hidden: e.target.checked ? config.hidden.filter((k) => k !== q.key) : [...config.hidden, q.key] })} />
                  <input type="checkbox" aria-label={`Ask ${q.label}`} checked={askKeys.includes(q.key)} disabled={!shown}
                    onChange={(e) => setConfig({ ...config, ask: e.target.checked ? [...askKeys, q.key] : askKeys.filter((k) => k !== q.key) })} />
                </div>
              );
            })}
          </div>
          <button className="link-btn" onClick={() => setConfig({ hidden: [], custom: config.custom, ask: DEFAULT_ASK })}>{t('Reset to default')}</button>
          {config.custom.map((q) => (
            <div key={q} className="tog"><span>{q}</span><button className="icon-btn" aria-label={`Remove ${q}`} onClick={() => setConfig({ ...config, custom: config.custom.filter((x) => x !== q) })}><Icon name="x" size={14} /></button></div>
          ))}
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (newQ.trim()) { setConfig({ ...config, custom: [...config.custom, newQ.trim()] }); setNewQ(''); } }}>
            <input value={newQ} onChange={(e) => setNewQ(e.target.value)} placeholder={t('Add a question, e.g. Any birthday in the group?')} aria-label={t('New question')} />
            <button className="btn sm" disabled={!newQ.trim()}>{t('Add')}</button>
          </form>
        </div>
      )}

      <div className="progress" aria-hidden="true"><i style={{ width: `${(filled / visible.length) * 100}%` }} /></div>
      <p className="muted sm progress-txt">{t(`${filled} of ${visible.length} filled from the message`)}</p>

      <ol className="steps">
        {STEPS.map(([k, l], i) => {
          const m = k === 'review' ? 0 : missingIn(k);
          return (
            <li key={k}><button className={`stepbtn ${i === step ? 'on' : ''} ${i < step ? 'done' : ''}`} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
              <span className="num">{k !== 'review' && m === 0 ? <Icon name="check" size={12} /> : i + 1}</span>{t(l)}{m > 0 && <span className="miss">{m}</span>}
            </button></li>
          );
        })}
      </ol>

      <div className="stepbody" key={step}>
        {cur === 'when' && <>
          <Q src={src} k="start" meta={meta} t={t}><input type="date" value={input.start} onChange={(e) => edit({ start: e.target.value }, ['start'])} /></Q>
          <div className="grid2">
            <Q src={src} k="days" meta={meta} t={t}><input type="number" min="1" max="7" value={input.days} onChange={(e) => edit({ days: Math.max(1, Math.min(7, +e.target.value || 1)) }, ['days'])} /></Q>
            <Q src={src} k="depart" meta={meta} t={t}><input type="time" value={input.depart} onChange={(e) => edit({ depart: e.target.value }, ['depart'])} /></Q>
          </div>
        </>}
        {cur === 'where' && <>
          <Q src={src} k="origin" meta={meta} t={t}>
            <select value={input.origin} onChange={(e) => edit({ origin: e.target.value }, ['origin'])}>
              {Object.entries(ORIGINS).map(([k, o]) => <option key={k} value={k}>{t(o.label)}</option>)}
            </select>
          </Q>
          <div className="grid2">
            <Q src={src} k="leave" meta={meta} t={t}><input type="time" value={input.leave} onChange={(e) => edit({ leave: e.target.value }, ['leave'])} /></Q>
            <Q src={src} k="stay" meta={meta} t={t}>
              <select value={input.stay} onChange={(e) => edit({ stay: e.target.value }, ['stay'])}>
                {Object.entries(STAYS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </select>
            </Q>
          </div>
        </>}
        {cur === 'who' && <>
          <div className="grid2">
            <Q src={src} k="name" meta={meta} t={t}><input value={input.name} onChange={(e) => edit({ name: e.target.value }, ['name'])} /></Q>
            <Q src={src} k="size" meta={meta} t={t}><input type="number" min="1" max="20" value={input.size} onChange={(e) => setSize(e.target.value)} /></Q>
          </div>
          <Q src={src} k="members" meta={meta} t={t} hint={`${t('age')}, ${t('weight kg')}`}>
            <div className="members">
              {input.members.map((m, i) => (
                <div key={i} className="mem">
                  <span>#{i + 1}</span>
                  <input type="number" aria-label={`Member ${i + 1} age`} value={m.a} onChange={(e) => setMember(i, 'a', e.target.value)} />
                  <input type="number" aria-label={`Member ${i + 1} weight`} value={m.w} onChange={(e) => setMember(i, 'w', e.target.value)} />
                </div>
              ))}
            </div>
          </Q>
        </>}
        {cur === 'what' && <>
          <Q src={src} k="interests" meta={meta} t={t}>
            <div className="chips">
              {INTERESTS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={input.interests.includes(k)} onClick={() => toggle(k)}>{t(l)}</button>)}
            </div>
          </Q>
          <Q src={src} k="stretch" meta={meta} t={t}>
            <select value={input.stretch} onChange={(e) => edit({ stretch: e.target.value }, ['stretch'])}>
              {['raft9', 'raft16', 'raft24'].map((k) => <option key={k} value={k}>{t(ACTIVITIES[k].name.replace('River rafting · ', ''))}</option>)}
            </select>
          </Q>
        </>}
        {cur === 'extras' && <>
          {visible.filter((q) => q.step === 'extras').length + config.custom.length === 0 && <p className="muted sm">{t('No extra questions. Add some with the settings button.')}</p>}
          {!config.hidden.includes('budget') && <Q src={src} k="budget" meta={meta} t={t}>
            <div className="row"><input type="number" min="0" step="500" placeholder="₹" value={input.budget?.amount || ''} onChange={(e) => edit({ budget: e.target.value ? { amount: +e.target.value, per: true } : null }, ['budget'])} />
              {input.budget?.amount > 0 && <span className="muted sm nowrap">{t('per person')}</span>}</div>
          </Q>}
          {!config.hidden.includes('pickup') && <Q src={src} k="pickup" meta={meta} t={t}><input value={input.pickup || ''} placeholder={t('e.g. pickup from Laxman Jhula')} onChange={(e) => edit({ pickup: e.target.value }, ['pickup'])} /></Q>}
          {!config.hidden.includes('food') && <Q src={src} k="food" meta={meta} t={t}><input value={input.food || ''} placeholder={t('e.g. veg only')} onChange={(e) => edit({ food: e.target.value }, ['food'])} /></Q>}
          {!config.hidden.includes('notes') && <Q src={src} k="notes" meta={meta} t={t}><input value={input.notes || ''} placeholder={t('e.g. two non-swimmers')} onChange={(e) => edit({ notes: e.target.value }, ['notes'])} /></Q>}
          {config.custom.map((q) => (
            <label key={q} className="field"><span className="qhead">{q}<Tag src={(input.custom || {})[q] ? 'edited' : 'default'} t={t} /></span>
              <input value={(input.custom || {})[q] || ''} onChange={(e) => edit({ custom: { ...(input.custom || {}), [q]: e.target.value } }, [])} /></label>
          ))}
        </>}
        {cur === 'review' && <Review input={input} visible={visible} src={src} t={t} setStep={setStep} customOpen={customOpen} />}
      </div>

      {(missing.length > 0 || customOpen.length > 0) && (
        <div className="askbar">
          <div><b>{t(`${missing.length + customOpen.length} to ask the customer`)}</b><small>{t('The plan uses defaults until they reply. Their answer fills the form.')}</small></div>
          <button className={`btn sm ${source ? 'primary' : ''}`} onClick={() => onAsk(ask, missing.map((q) => q.key))} title={ask}>
            <Icon name="chat" size={14} />{source ? t(`Ask on ${source.channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'}`) : t('Copy questions')}
          </button>
        </div>
      )}

      <div className="row between stepnav">
        <button className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><Icon name="back" size={15} />{t('Back')}</button>
        {step < STEPS.length - 1
          ? <button className="btn primary" onClick={() => setStep(step + 1)}>{t('Next')}: {t(STEPS[step + 1][1])}</button>
          : <span className="muted sm">{t('The plan on the right updates as you edit.')}</span>}
      </div>
    </aside>
  );
}

function Q({ k, meta, src, t, hint, children }) {
  const q = QUESTIONS.find((x) => x.key === k), f = { ...(meta.fields[k] || {}), src: src(k) };
  return (
    <div className={`field q s-${f.src}`}>
      <span className="qhead">{t(q.label)}{hint && <span className="muted"> ({hint})</span>}<Tag src={f.src} quote={f.quote} partial={f.partial} t={t} /></span>
      {children}
    </div>
  );
}

function Tag({ src, quote, partial, t }) {
  const L = { call: partial ? 'Partly from call' : 'From call', msg: partial ? 'Partly from message' : 'From message', profile: 'From profile', edited: 'Edited', default: 'Not in message · ask', assumed: 'Default' };
  return <span className={`tag s-${src}`} title={quote ? `“${quote}”` : undefined}>{(src === 'msg' || src === 'call') && <Icon name="check" size={11} />}{t(L[src])}{quote && (src === 'msg' || src === 'call') && <em>“{quote.length > 34 ? quote.slice(0, 32) + '…' : quote}”</em>}</span>;
}

function Review({ input, visible, src, t, setStep, customOpen }) {
  const show = (k) => {
    const v = input[k];
    if (k === 'origin') return t((ORIGINS[v] || ORIGINS.other).label);
    if (k === 'stay') return t(STAYS[v]);
    if (k === 'interests') return v.map((x) => t(INTERESTS.find((i) => i[0] === x)[1])).join(', ') || '—';
    if (k === 'stretch') return t(ACTIVITIES[v].name.replace('River rafting · ', ''));
    if (k === 'members') return input.members.map((m) => `${m.a}y/${m.w}kg`).join(', ');
    if (k === 'budget') return v?.amount ? `₹${v.amount.toLocaleString('en-IN')} ${t('per person')}` : '—';
    if (k === 'start') return new Date(v + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return v || '—';
  };
  return (
    <dl className="review">
      {visible.map((q) => (
        <div key={q.key} className={`s-${src(q.key)}`}>
          <dt>{t(q.label)}</dt>
          <dd>{show(q.key)}</dd>
          <button className="link-btn" onClick={() => setStep(STEPS.findIndex((s) => s[0] === q.step))}>{src(q.key) === 'default' ? t('Check') : t('Edit')}</button>
        </div>
      ))}
      {customOpen.map((q) => <div key={q} className="s-default"><dt>{q}</dt><dd>—</dd><button className="link-btn" onClick={() => setStep(4)}>{t('Check')}</button></div>)}
    </dl>
  );
}

// Wrap the words that filled the form in <mark> so the operator sees where each came from.
function highlight(text, quotes) {
  const spans = [];
  for (const q of quotes) for (const part of (q || '').split(/, | · /)) {
    if (part.length < 2) continue;
    const i = text.toLowerCase().indexOf(part.toLowerCase());
    if (i >= 0) spans.push([i, i + part.length]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const out = []; let at = 0;
  for (const [s, e] of spans) { if (s < at) continue; out.push(text.slice(at, s), <mark key={s}>{text.slice(s, e)}</mark>); at = e; }
  out.push(text.slice(at));
  return out;
}
