import { useState } from 'react';
import { DESTINATIONS } from '../data/places.js';
import { timeline, hrs } from '../lib/travel.js';
import { rupees } from '../lib/planner.js';

// Four ways to come (flight / train / bus / car), Bucky's pick, and the full doorstep → activity plan
export default function TravelCard({ data, start = '10:00' }) {
  const [sel, setSel] = useState(data.best.mode);
  const o = data.opts.find((x) => x.mode === sel) || data.best;
  const D = DESTINATIONS[data.place];
  const tl = timeline(o, start, data.day);
  const live = `https://www.google.com/maps/dir/?api=1&destination=${data.base[0]},${data.base[1]}&travelmode=driving`;
  return (
    <div className="jcard fade-in">
      <b className="tc-title">🧭 {data.from.name.split(',')[0]} → {D.name}</b>
      <small className="muted">{data.roadKm.toLocaleString('en-IN')} km by road · for {data.size} {data.size === 1 ? 'person' : 'people'} · prices per person</small>
      <div className="tc-opts" role="tablist" aria-label="Ways to travel">
        {data.opts.map((x) => (
          <button key={x.mode} role="tab" aria-selected={x.mode === sel} className={'tc-opt' + (x.mode === sel ? ' on' : '')} onClick={() => setSel(x.mode)}>
            {x.best && <span className="tc-badge">⭐ Best for you</span>}
            <span className="tc-ic">{x.icon}</span><b>{x.label}</b>
            <span>{hrs(x.mins)}</span><strong>{rupees(x.cost)}</strong>
            <small>{x.cheapest && !x.best ? '💸 cheapest' : x.fastest && !x.best ? '⚡ fastest' : ' '}</small>
          </button>
        ))}
      </div>
      {o.best && <p className="tc-why">I’d come by <b>{o.label.toLowerCase()}</b>: {data.why}.</p>}
      {tl.longTrip && <p className="tc-warn">I’ve planned for you to arrive the day before ({tl.reach}) so you’re rested for the activity — no 3 am starts.</p>}
      <ol className="tc-steps">
        {tl.steps.map((s, i) => (
          <li key={i}>
            <span className="tc-dot">{s.icon}</span>
            <div>
              <small className="tc-when">{s.when}</small>
              <b>{s.title}</b>
              <span className="muted">{hrs(s.mins)}{s.cost ? ` · ~${rupees(s.cost)} per person` : ''}</span>
              {s.note && <small>{s.note}</small>}
              {s.link && <a href={s.link} target="_blank" rel="noreferrer">{s.linkText} ↗</a>}
            </div>
          </li>
        ))}
        <li><span className="tc-dot">🏁</span><div><small className="tc-when">{tl.reach}</small><b>At {D.operator.base}</b><span className="muted">{D.operator.name} meets you here</span></div></li>
      </ol>
      <div className="tc-total"><span>Door to door ≈ {hrs(o.mins)}</span><b>~{rupees(o.cost)} / person</b></div>
      <div className="tc-live">
        <a className="btn primary sm" href={live} target="_blank" rel="noreferrer">📍 Live navigation from where you are ↗</a>
        <small className="muted">Opens Google Maps with live traffic and tracks you all the way to the spot. Fares are estimates from public fare levels — tap the links above for today’s live prices and seats.</small>
      </div>
    </div>
  );
}
