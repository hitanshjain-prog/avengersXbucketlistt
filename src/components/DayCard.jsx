import { useState } from 'react';
import { ACTIVITIES, OPTIONS } from '../data/catalog.js';
import { activity, allIn, choiceIndex, fmtTime, lineFor, placeName, rupees } from '../lib/planner.js';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

function CompareTable({ k, s, yes, onPick }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const L = OPTIONS[k]; if (!L || L.length < 2) return null;
  const c = choiceIndex(k, s), min = Math.min(...L.map((o) => allIn(o, s.wantVid)));
  return (
    <div className={`compare ${open ? 'open' : ''}`}>
      <button className="compare-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{t(`Compare ${L.length} options`)} · {t(`from ${rupees(min)}`)}</span><span className="chev" aria-hidden="true">▾</span>
      </button>
      <div className="compare-body"><div>
        <div className="opts">
          {L.map((o, i) => {
            const a = { ...ACTIVITIES[k], ...o }, price = allIn(o, s.wantVid);
            const times = a.sl ? a.sl.map((x) => fmtTime(+x.split(':')[0] * 60 + +x.split(':')[1])).join(', ') : `open ${a.win.join('–')}`;
            return (
              <label key={i} className={`opt ${i === c ? 'sel' : ''}`}>
                <input type="radio" name={`opt-${k}`} checked={i === c} onChange={() => onPick(k, i)} />
                <div className="opt-main">
                  <b>{t(o.pn)}</b>
                  {o.op === 'own' && <span className="tag brand">{s.role === 'cust' ? t('Your operator') : t('Yours')}</span>}
                  {price === min && <span className="tag good">{t('Cheapest')}</span>}
                  <small>{times}{a.s !== ACTIVITIES[k].s ? ' · ' + t(`at ${placeName(a.s)}`) : ''}</small>
                  <small>{t(o.inc)}{o.vid === null ? ' · ' + t('no video') : o.vid ? ' · ' + t(s.wantVid ? 'video added' : `video +${rupees(o.vid)}`) : ''}</small>
                </div>
                <div className="opt-price"><b>{rupees(price)}</b><small>{rupees(price * yes)}</small></div>
              </label>
            );
          })}
        </div>
      </div></div>
    </div>
  );
}

export default function DayCard({ day, s, index, onRemove, onPick, onToggleClosed }) {
  const { t, locale } = useLang();
  const cust = s.role === 'cust';
  const route = [placeName(day.stay), ...day.timeline.filter((e) => e.type === 'drive').map((e) => placeName(e.to))];
  const label = day.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const sub = day.i === 0 ? t(`arrives ${fmtTime(day.start - 30)} from ${s.originShort}`) : day.last ? t(`leaves ${fmtTime(+s.depart.split(':')[0] * 60 + +s.depart.split(':')[1])}`) : '';
  return (
    <article className="card day" id={`day-${day.i}`} style={{ '--i': index }}>
      <header className="day-head">
        <div>
          <h3>{t(`Day ${day.i + 1}`)} <small>{label}{sub ? ' · ' + sub : ''}</small></h3>
          <p className="route">{route.map((r, i) => <span key={i}>{t(r)}</span>)}</p>
        </div>
        {!cust && (
          <label className="switch">
            <input type="checkbox" checked={s.closed.includes(day.i)} onChange={() => onToggleClosed(day.i)} />
            <span className="track" aria-hidden="true" />{t('River closed')}
          </label>
        )}
      </header>
      {day.timeline.length === 0 ? <p className="empty">{t('Free day, nothing booked.')}</p> : (
        <ol className="timeline">
          {day.timeline.map((ev, j) => {
            if (ev.type === 'lunch') return <li key={j} className="leg"><time>{fmtTime(ev.start)}</time><span>{t('Lunch break')}</span></li>;
            if (ev.type === 'drive') return (
              <li key={j} className="leg"><time>{fmtTime(ev.start)}</time>
                <span><Icon name="car" size={15} />{t(`Drive ${ev.mins} min`)} · {t(placeName(ev.from))} → {t(ev.home ? `${placeName(ev.to).split(' ')[0]} (stay)` : placeName(ev.to))}</span></li>
            );
            const L = lineFor(ev.k, s), a = activity(ev.k, s);
            const tag = a.op === 'own' ? <span className="tag brand">{cust ? t('Your operator') : t('Your slot')}</span>
              : a.op === 'partner' ? <span className="tag">{t('Partner')} · {a.pn}</span> : <span className="tag ghost">{t('No booking needed')}</span>;
            return (
              <li key={j} className="act">
                <time><b>{fmtTime(ev.start)}</b><small>{t(`until ${fmtTime(ev.end)}`)}</small></time>
                <div className="act-main">
                  <h4>{t(a.name)}</h4>
                  <p className="meta">{tag}{a.inc && <span>{t(a.inc)}</span>}{a.vid ? <span>{t(s.wantVid ? 'video added' : `video +${rupees(a.vid)}`)}</span> : null}</p>
                  {L.extra && <p className="note-warn">{t(L.extra)}</p>}
                  <CompareTable k={ev.k} s={s} yes={L.yes} onPick={onPick} />
                </div>
                <div className="act-price">
                  <b>{L.amount ? rupees(L.amount) : t('Free')}</b>
                  {a.p ? <small>{L.alt ? t(`${L.yes} + ${L.alt} on swing`) : t(`${L.yes} people`)}</small> : null}
                  <button className="icon-btn" title={cust ? t('Skip') : t('Remove')} aria-label={`${cust ? 'Skip' : 'Remove'} ${a.name}`} onClick={() => onRemove(ev.k)}><Icon name="x" size={16} /></button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}
