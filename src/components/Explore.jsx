import { useState } from 'react';
import IndiaMap3D from './IndiaMap3D.jsx';
import { DESTINATIONS } from '../data/places.js';
import { guideActs } from '../lib/plans.js';
import { rupees } from '../lib/planner.js';
import Icon from './Icon.jsx';

const durationText = (d) => (d >= 600 ? 'Overnight' : d >= 60 ? `${Math.round(d / 30) / 2} h` : `${d} min`);

// Traveller's first screen after sign-in: pick a destination on the 3D map
export default function Explore({ name, onPick, onSignOut }) {
  const [sel, setSel] = useState(null);
  const [picks, setPicks] = useState([]);
  const choose = (id) => { setSel(id); setPicks([]); };
  const toggle = (n) => setPicks((P) => (P.includes(n) ? P.filter((x) => x !== n) : [...P, n]));
  const p = sel && DESTINATIONS[sel];
  const tiles = p ? guideActs(sel).map((a) => [a.emoji, a.name + (a.sub ? ' · ' + a.sub : ''), a.p, durationText(a.d), a.key]) : [];
  return (
    <div className="explore">
      <header className="ex-head">
        <span className="mark"><Icon name="route" size={18} /></span>
        <div><b>{name ? `Hey ${name.split(' ')[0]}, where to?` : 'Where to?'}</b><small>{Object.keys(DESTINATIONS).length} places · live seats · book in chat</small></div>
        {onSignOut && <button className="btn sm" onClick={onSignOut}>Sign out</button>}
      </header>
      <IndiaMap3D selected={sel} onSelect={choose} />
      {!p && (
        <div className="ex-chips" role="group" aria-label="Destinations">
          {Object.values(DESTINATIONS).map((d) => <button key={d.id} aria-pressed={sel === d.id} onClick={() => choose(d.id)}><span>{d.emoji}</span>{d.name}</button>)}
        </div>
      )}
      {p && (
        <section className="sheet" aria-label={`${p.name} activities`}>
          <div className="sheet-top">
            <span className="big-emoji">{p.emoji}</span>
            <div><h2>{p.name}</h2><small>{p.state} · best {p.best}</small></div>
            <button className="icon-btn neutral x" onClick={() => choose(null)} aria-label="Close"><Icon name="x" size={18} /></button>
          </div>
          <p className="muted" style={{ margin: '8px 0 0' }}>{p.tagline}</p>
          <div className="op-line"><Icon name="check" size={14} /><span>Run by <b>{p.operator.name}</b> · {p.operator.base}</span></div>
          <p className="pick-hint">Tap what you fancy — then I’ll guide you step by step 👇</p>
          <div className="act-grid" role="group" aria-label="Choose activities">
            {tiles.map(([e, n, price, dur, key]) => {
              const on = picks.includes(key);
              return (
                <button type="button" key={n} className={'act-tile pick' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggle(key)}>
                  <span className="tick" aria-hidden="true">{on ? '✓' : '+'}</span>
                  <span className="e">{e}</span><b>{n.split(' · ')[0]}</b><span>{n.split(' · ')[1] || dur}</span><strong>{rupees(price)}<small className="muted"> / person</small></strong>
                </button>
              );
            })}
          </div>
          <div className="sheet-cta">
            {picks.length > 0 && <small className="muted">{picks.length} picked · {rupees(tiles.filter((t) => picks.includes(t[4])).reduce((a, t) => a + t[2], 0))} / person</small>}
            <button className="btn primary full big" onClick={() => onPick(sel, picks, 'guide')}><Icon name="route" size={18} />{picks.length ? `Plan ${picks.length === 1 ? 'it' : 'these ' + picks.length} step by step →` : 'Build my plan step by step →'}</button>
            <button className="btn ghost full" onClick={() => onPick(sel, picks, 'chat')}><Icon name="chat" size={16} />Or chat with Bucky instead</button>
          </div>
        </section>
      )}
    </div>
  );
}
