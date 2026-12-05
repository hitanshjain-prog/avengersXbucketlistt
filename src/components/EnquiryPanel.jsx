import { useState } from 'react';
import { INTERESTS, ORIGINS, STAYS, ACTIVITIES } from '../data/catalog.js';
import { parseEnquiry } from '../lib/parseEnquiry.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

export default function EnquiryPanel({ input, update, message, setMessage }) {
  const { t } = useLang();
  const [flash, setFlash] = useState(false);
  const read = () => {
    update(parseEnquiry(message, input), { resetEdits: true });
    setFlash(true); setTimeout(() => setFlash(false), 900);
  };
  const setSize = (n) => {
    n = Math.max(1, Math.min(20, +n || 1));
    update({ size: n, members: Array.from({ length: n }, (_, i) => input.members[i] || { a: 25, w: 70 }) });
  };
  const toggle = (k) => update({ interests: input.interests.includes(k) ? input.interests.filter((x) => x !== k) : [...input.interests, k] });
  const setMember = (i, key, v) => update({ members: input.members.map((m, j) => (j === i ? { ...m, [key]: +v } : m)) });

  return (
    <aside className={`card panel ${flash ? 'flash' : ''}`}>
      <h2>{t('Incoming enquiry')}</h2>
      <p className="muted sm">{t('Paste the WhatsApp message and read it. Check the fields before building.')}</p>
      <label htmlFor="msg">{t('WhatsApp message')}</label>
      <textarea id="msg" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
      <button className="btn primary full" onClick={read}><Icon name="spark" size={16} />{t('Read message')}</button>

      <div className="grid2">
        <Field label={t('Customer name')}><input value={input.name} onChange={(e) => update({ name: e.target.value })} /></Field>
        <Field label={t('Group size')}><input type="number" min="1" max="20" value={input.size} onChange={(e) => setSize(e.target.value)} /></Field>
        <Field label={t('Arrival date')}><input type="date" value={input.start} onChange={(e) => update({ start: e.target.value })} /></Field>
        <Field label={t('Days')}><input type="number" min="1" max="7" value={input.days} onChange={(e) => update({ days: +e.target.value })} /></Field>
      </div>
      <Field label={t('Starting from')}>
        <select value={input.origin} onChange={(e) => update({ origin: e.target.value })}>
          {Object.entries(ORIGINS).map(([k, o]) => <option key={k} value={k}>{t(o.label)}</option>)}
        </select>
      </Field>
      <div className="grid2">
        <Field label={t('Leaves origin at')}><input type="time" value={input.leave} onChange={(e) => update({ leave: e.target.value })} /></Field>
        <Field label={t('Staying in')}>
          <select value={input.stay} onChange={(e) => update({ stay: e.target.value })}>
            {Object.entries(STAYS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
          </select>
        </Field>
        <Field label={t('Leaves Rishikesh at')}><input type="time" value={input.depart} onChange={(e) => update({ depart: e.target.value })} /></Field>
        <Field label={t('Rafting stretch')}>
          <select value={input.stretch} onChange={(e) => update({ stretch: e.target.value })}>
            {['raft9', 'raft16', 'raft24'].map((k) => <option key={k} value={k}>{t(ACTIVITIES[k].name.replace('River rafting · ', ''))}</option>)}
          </select>
        </Field>
      </div>
      <label>{t('Wants to do')}</label>
      <div className="chips">
        {INTERESTS.map(([k, l]) => (
          <button key={k} type="button" className="chip" aria-pressed={input.interests.includes(k)} onClick={() => toggle(k)}>{t(l)}</button>
        ))}
      </div>
      <label>{t('Group members')} <span className="muted">({t('age')}, {t('weight kg')})</span></label>
      <div className="members">
        {input.members.map((m, i) => (
          <div key={i} className="mem">
            <span>#{i + 1}</span>
            <input type="number" aria-label={`Member ${i + 1} age`} value={m.a} onChange={(e) => setMember(i, 'a', e.target.value)} />
            <input type="number" aria-label={`Member ${i + 1} weight`} value={m.w} onChange={(e) => setMember(i, 'w', e.target.value)} />
          </div>
        ))}
      </div>
    </aside>
  );
}

const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;
