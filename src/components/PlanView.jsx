import DayCard from './DayCard.jsx';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

export default function PlanView({ plan, sum, s, update, title }) {
  const { t, locale } = useLang();
  const cust = s.role === 'cust';
  const onRemove = (k) => update({ removed: [...s.removed, k] });
  const onPick = (k, i) => update({ choice: { ...s.choice, [k]: i } });
  const onToggleClosed = (i) => update({ closed: s.closed.includes(i) ? s.closed.filter((x) => x !== i) : [...s.closed, i] });
  const jump = (i) => document.getElementById(`day-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <section className="plan">
      <div className="plan-head">
        <h2>{title}</h2>
        <div className="row wrap">
          {!cust && (
            <label className="inline">{t('Pick for every activity')}
              <select value={s.pref} onChange={(e) => update({ pref: e.target.value, choice: {} })}>
                <option value="own">{t('Your own slots first')}</option><option value="cheap">{t('Cheapest option')}</option>
              </select>
            </label>
          )}
          <label className="switch">
            <input type="checkbox" checked={s.wantVid} onChange={(e) => update({ wantVid: e.target.checked })} />
            <span className="track" aria-hidden="true" />{cust ? t('Add photos/video of our activities') : t('Photos/video (all-in prices)')}
          </label>
          {s.removed.length > 0 && <button className="btn ghost sm" onClick={() => update({ removed: [] })}><Icon name="plus" size={15} />{t('Restore removed')} ({s.removed.length})</button>}
        </div>
      </div>

      <nav className="daynav" aria-label="Jump to day">
        {plan.days.map((d) => {
          const n = d.timeline.filter((e) => e.type === 'act').length;
          return <button key={d.i} onClick={() => jump(d.i)}><b>{t(`Day ${d.i + 1}`)}</b> {d.date.toLocaleDateString(locale, { weekday: 'short' })} · {n || t('free')}</button>;
        })}
      </nav>

      {sum.warnings.length > 0 && (
        <div className="callout" role="status">
          <b>{cust ? t('Good to know') : t('Check before sending')}</b>
          <ul>{sum.warnings.map((w, i) => <li key={i}>{t(w)}</li>)}</ul>
        </div>
      )}

      <div className="days">
        {plan.days.map((d, i) => <DayCard key={d.i} day={d} index={i} s={s} onRemove={onRemove} onPick={onPick} onToggleClosed={onToggleClosed} />)}
      </div>
    </section>
  );
}
