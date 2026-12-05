import { useMemo, useState } from 'react';
import { ORIGINS } from '../data/catalog.js';
import { buildPlan, diffPlans, rupees, summarize } from '../lib/planner.js';
import { useLang } from '../lib/i18n.js';
import Header from './Header.jsx';
import PlanView from './PlanView.jsx';
import Icon from './Icon.jsx';

export default function CustomerView({ proposal, setLang, onSubmit, onExit }) {
  const { t } = useLang();
  const [s, setS] = useState(proposal.state);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(proposal.resp?.status || '');
  const update = (patch) => { setS((x) => ({ ...x, ...patch })); setSent(''); };
  const sv = { ...s, role: 'cust', originShort: (ORIGINS[s.origin] || ORIGINS.other).short };
  const plan = useMemo(() => buildPlan(sv), [s]);
  const sum = useMemo(() => summarize(plan, sv), [plan, s]);
  const changes = diffPlans(proposal.state, s, plan);
  const send = (status) => { onSubmit({ status, changes, note: note.trim(), state: s, total: rupees(sum.total) }); setSent(status); };

  return (
    <div className="app cust">
      <Header view="plan" setLang={setLang} sum={sum} customer onExit={onExit} />
      <main className="shell narrow">
        <div className="hero fade-in">
          <h1>{t('Your Rishikesh plan')}{s.name ? `, ${s.name}` : ''}</h1>
          <p>{t('Swap any activity for another option, skip what you don’t want, then send it back. Prices update as you go.')}</p>
        </div>
        <PlanView plan={plan} sum={sum} s={sv} update={update} title={`${t(`${s.members.length} people`)} · ${t(`${s.days} days`)}`} />
        <section className="card reply">
          <h2>{t('Happy with your plan?')}</h2>
          <div className="changes">
            {changes.length ? <><b>{t('Your changes')}</b><ul>{changes.map((c, i) => <li key={i}>{t(c)}</li>)}</ul></> : <p className="muted">{t('No changes yet.')}</p>}
          </div>
          <label className="field"><span>{t('Anything else? (optional)')}</span><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Can we do rafting on Day 3 instead?" /></label>
          <div className="row wrap">
            <button className="btn primary" onClick={() => send('confirmed')}><Icon name="check" size={16} />{t('Looks good, hold my slots')}</button>
            <button className="btn" disabled={!changes.length && !note.trim()} onClick={() => send('changed')}>{t('Send my changes')}</button>
          </div>
          {sent && <p className="success fade-in" role="status"><Icon name="check" size={16} />{t(sent === 'confirmed' ? 'Sent! Your operator will confirm availability and share a payment link.' : 'Changes sent! Your operator will check availability and reply on WhatsApp.')}</p>}
        </section>
      </main>
    </div>
  );
}
