import { useState } from 'react';
import IndiaMap3D from './IndiaMap3D.jsx';
import { DESTINATIONS, actsFor } from '../data/places.js';
import { rupees } from '../lib/planner.js';
import Icon from './Icon.jsx';

const durationText = (d) => (d >= 600 ? 'Overnight' : d >= 60 ? `${Math.round(d / 30) / 2} h` : `${d} min`);

// Traveller's first screen after sign-in: pick a destination on the 3D map
export default function Explore({ name, onPick, onSignOut }) {
  const [sel, setSel] = useState(null);
  const p = sel && DESTINATIONS[sel];
  const tiles = p ? (p.show || actsFor(sel).map((a) => [a.emoji, a.name, a.p, durationText(a.d)])) : [];
  return (
    <div className="explore">
      <header className="ex-head">
        <span className="mark"><Icon name="route" size={18} /></span>
        <div><b>{name ? `Hey ${name.split(' ')[0]}, where to?` : 'Where to?'}</b><small>5 places · live seats · book in chat</small></div>
        {onSignOut && <button className="btn sm" onClick={onSignOut}>Sign out</button>}
      </header>
      <IndiaMap3D selected={sel} onSelect={setSel} />
      {!p && (
        <div className="ex-chips" role="group" aria-label="Destinations">
          {Object.values(DESTINATIONS).map((d) => <button key={d.id} aria-pressed={sel === d.id} onClick={() => setSel(d.id)}><span>{d.emoji}</span>{d.name}</button>)}
        </div>
      )}
      {p && (
        <section className="sheet" aria-label={`${p.name} activities`}>
          <div className="sheet-top">
            <span className="big-emoji">{p.emoji}</span>
            <div><h2>{p.name}</h2><small>{p.state} · best {p.best}</small></div>
            <button className="icon-btn neutral x" onClick={() => setSel(null)} aria-label="Close"><Icon name="x" size={18} /></button>
          </div>
          <p className="muted" style={{ margin: '8px 0 0' }}>{p.tagline}</p>
          <div className="op-line"><Icon name="check" size={14} /><span>Run by <b>{p.operator.name}</b> · {p.operator.base}</span></div>
          <div className="act-grid">
            {tiles.map(([e, n, price, dur]) => (
              <div key={n} className="act-tile"><span className="e">{e}</span><b>{n.split(' · ')[0]}</b><span>{n.split(' · ')[1] || dur}</span><strong>{rupees(price)}<small className="muted"> / person{n.includes('9 / 16') ? ' from' : ''}</small></strong></div>
            ))}
          </div>
          <button className="btn primary full big" onClick={() => onPick(sel)}><Icon name="chat" size={18} />Chat & book {p.name}</button>
        </section>
      )}
    </div>
  );
}
