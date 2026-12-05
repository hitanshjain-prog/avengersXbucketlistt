import { useEffect, useMemo, useState } from 'react';
import { ACTIVITIES, OPTIONS } from '../data/catalog.js';
import { DESTINATIONS, PLACE_ACTS, actsFor, placeOfActivity } from '../data/places.js';
import { rupees, fmtTime, toMin, shortName } from '../lib/planner.js';
import Icon from './Icon.jsx';

const day = (d) => new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const WET = new Set(['rafting', 'kayak', 'paragliding', 'parasailing', 'jetski', 'scuba', 'zipline', 'bungee', 'swing', 'balloon', 'atv', 'sunrise', 'cruise', 'waterfall']);
const clock = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

// Live adventure briefing: forecast for each slot + travel from the hotel
export function Briefing({ brief, loading }) {
  if (loading) return <div className="brief card-lite fade-in"><b>Checking live weather and travel time…</b><p className="typing"><i /><i /><i /></p></div>;
  if (!brief) return null;
  return (
    <div className="brief card-lite fade-in">
      <b>🧭 Your adventure briefing</b>
      {brief.hotel ? <small className="muted">From <b>{brief.hotel.name}</b></small> : <small className="muted">Tell me your hotel name to get the drive time and when to leave.</small>}
      <ul>
        {brief.rows.map((r, i) => {
          const w = r.weather;
          return (
            <li key={i}>
              <div className="b-top"><span>{shortName(r.activity)}</span><small>{day(r.day)} · {fmtTime(toMin(r.time))}</small></div>
              <div className="b-chips">
                {w?.ok ? <span className={`wx ${w.risk}`}>{w.icon} {w.temp}°C · {w.label} · rain {w.rain}%{w.wind >= 25 ? ` · wind ${w.wind} km/h` : ''}</span>
                  : <span className="wx na">{w?.reason === 'far' ? `🗓️ Forecast opens ${w.daysAhead - 15} day${w.daysAhead - 15 === 1 ? '' : 's'} before; I’ll check again closer to the date` : '🌡️ Couldn’t reach the weather service just now'}</span>}
                {r.drive && <span className="wx low">🚗 {r.drive.km} km · ~{r.drive.mins} min · leave by {r.leave}</span>}
              </div>
              {r.transport && <div className="b-trans">{r.transport.options.map((o) => <span key={o.mode}>{o.mode} ~{rupees(o.cost)}{o.per ? `/${o.per}` : ''}</span>)}<span className="tr">🚦 {r.transport.traffic}</span></div>}
              {r.gmaps && <a className="b-map" href={r.gmaps} target="_blank" rel="noreferrer">📍 {brief.hotel ? 'Route with live traffic in Google Maps' : 'Meeting point in Google Maps'} ↗</a>}
              {w?.ok && w.risk !== 'low' && <small className="b-warn">{w.risk === 'high' ? 'High chance of bad weather: see Plan B below.' : 'Some chance of rain: the operator decides on the day; Plan B is ready.'}</small>}
            </li>
          );
        })}
      </ul>
      {brief.map && <iframe className="b-osm" title="Map to the meeting point" src={brief.map} loading="lazy" />}
      {brief.rows.find((r) => r.transport)?.transport.tip && <small className="muted">🛺 {brief.rows.find((r) => r.transport).transport.tip}</small>}
      <small className="muted src">Fares are typical local estimates. Live: Open-Meteo forecast{brief.hotel ? ' · OpenStreetMap + OSRM route' : ''} · checked {clock(brief.checkedAt)}. The final go / no-go is the operator’s call on the day.</small>
    </div>
  );
}

// Every rupee before booking, and what isn't included
export function TruthReceipt({ items, total }) {
  const rows = items.filter((i) => i.seats).map((i) => {
    const a = ACTIVITIES[i.activity], local = !!a.place;
    const per = local ? i.price : Math.round(i.price / Math.max(1, i.seats));
    const vid = local ? PLACE_ACTS[i.activity].vid : (OPTIONS[i.activity]?.find((o) => o.op === 'own') || OPTIONS[i.activity]?.[0])?.vid;
    return { name: shortName(i.activity), seats: i.seats, per, amount: local ? i.price * i.seats : i.price, vid };
  });
  const place = items[0] ? placeOfActivity(items[0].activity) : 'rishikesh';
  return (
    <details className="receipt">
      <summary><Icon name="ticket" size={15} /> Truth receipt · every rupee, before you pay</summary>
      <table><tbody>
        {rows.map((r, n) => <tr key={n}><td>{r.name}</td><td>{rupees(r.per)} × {r.seats}</td><td>{rupees(r.amount)}</td></tr>)}
        {total - rows.reduce((t, r) => t + r.amount, 0) > 0 && <tr><td>Other items in your plan (entry tickets, sights)</td><td /><td>{rupees(total - rows.reduce((t, r) => t + r.amount, 0))}</td></tr>}
        <tr className="tot"><td>Total to pay</td><td /><td>{rupees(total)}</td></tr>
      </tbody></table>
      <ul>
        <li>✅ Included: guide, safety gear, briefing, taxes.</li>
        {rows.some((r) => r.vid) && <li>➕ Optional, only if you ask: video {rows.filter((r) => r.vid).map((r) => `${r.name} ${rupees(r.vid)}`).join(', ')} per person.</li>}
        <li>❌ Not included: food, getting to the meeting point, personal expenses.</li>
        <li>↩️ If {DESTINATIONS[place].operator.name} cancels (weather, river, wind): free move to another slot or full refund for that activity.</li>
      </ul>
      <small className="muted">Sample operator terms. These are saved with your booking so the team can check them later.</small>
    </details>
  );
}

const PACK = {
  rafting: ['Quick-dry clothes', 'Spare set of clothes', 'Sandals with a back strap', 'Sunscreen'], kayak: ['Quick-dry clothes', 'Spare set of clothes', 'Sandals with a back strap'],
  bungee: ['Comfortable clothes', 'Closed shoes', 'Light meal 2 h before'], swing: ['Comfortable clothes', 'Closed shoes'], paragliding: ['Closed shoes', 'Windcheater', 'Light meal only'],
  parasailing: ['Quick-dry clothes', 'Sunscreen', 'Towel'], jetski: ['Quick-dry clothes', 'Sunscreen', 'Towel'], scuba: ['Swimwear', 'Towel', 'No heavy meal before'],
  zipline: ['Closed shoes', 'Hair tie'], atv: ['Closed shoes', 'Sunglasses', 'Scarf for dust'], balloon: ['Warm layer for dawn', 'Cap'], safari: ['Warm layer', 'Cap', 'Earth-tone clothes'],
  cycle: ['Comfortable shoes', 'Water bottle'], camp: ['Warm layer', 'Torch', 'Mosquito repellent'], sunrise: ['Warm jacket'], cruise: ['Light jacket'],
};
// Tickable packing list after booking (remembered on this phone)
export function Checklist({ items, bookingId }) {
  const list = useMemo(() => ['Photo ID for everyone', 'Booking ID: ' + bookingId, 'Water bottle', ...new Set(items.flatMap((i) => PACK[ACTIVITIES[i.activity]?.cat] || []))], [items, bookingId]);
  const key = 'tf-pack-' + bookingId;
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(done)); } catch { /* private mode */ } }, [done]);
  return (
    <details className="receipt pack">
      <summary>🎒 Packing checklist · {done.length}/{list.length} ready</summary>
      <ul>{list.map((x) => <li key={x}><label><input type="checkbox" checked={done.includes(x)} onChange={() => setDone((d) => (d.includes(x) ? d.filter((y) => y !== x) : [...d, x]))} /> {x}</label></li>)}</ul>
    </details>
  );
}

// Plan B: other slots with seats, a less weather-dependent swap, or the team
export function PlanB({ items, inv, brief, onAsk, forced, onClose }) {
  const bad = brief?.rows?.filter((r) => r.weather?.ok && r.weather.risk !== 'low') || [];
  const target = forced ? items.find((i) => WET.has(ACTIVITIES[i.activity]?.cat)) || items[0] : bad[0] && items.find((i) => i.activity === bad[0].activity && i.day === bad[0].day);
  if (!target) return null;
  const k = target.activity, a = ACTIVITIES[k], place = placeOfActivity(k);
  const slots = []; // first slot with enough seats on each of the next 3 days
  for (let n = 1; n <= 4 && slots.length < 3; n++) {
    const d = new Date(target.day + 'T00:00'); d.setDate(d.getDate() + n);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const hit = Object.entries(inv || {}).filter(([key, r]) => key.startsWith(`${k}|${iso}|`) && r.capacity - r.held >= target.seats).sort()[0];
    if (hit) slots.push({ day: iso, time: hit[0].split('|')[2], left: hit[1].capacity - hit[1].held });
  }
  const swaps = place === 'rishikesh' ? [] : actsFor(place).filter((x) => !items.some((i) => i.activity === x.key) && !['paragliding', 'parasailing', 'jetski', 'scuba', 'balloon', 'zipline'].includes(x.cat)).slice(0, 2);
  return (
    <div className="planb fade-in">
      <div className="row between"><b>🛟 Plan B for {shortName(k)}{forced ? ' (demo: bad weather)' : ''}</b>{forced && <button className="icon-btn neutral" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>}</div>
      <p className="muted sm">{forced ? 'Imagine the forecast turns bad or the operator calls it off.' : `The forecast for ${day(target.day)} isn’t great.`} Your trip doesn’t have to break: pick one.</p>
      {slots.length > 0 && <><small className="pb-h">A · Move the plan to another day (seats checked)</small>
        <div className="pb-opts">{slots.map((s) => <button key={s.day + s.time} onClick={() => onAsk(`Move it to ${day(s.day)}`)}>{day(s.day)} · {fmtTime(toMin(s.time))}<small>{s.left} left</small></button>)}</div></>}
      {swaps.length > 0 && <><small className="pb-h">B · Swap for something less weather-dependent</small>
        <div className="pb-opts">{swaps.map((x) => <button key={x.key} onClick={() => onAsk(`Change to ${x.name.split(' ·')[0].toLowerCase()} only`)}>{x.emoji} {x.name.split(' ·')[0]}<small>{rupees(x.p)} pp</small></button>)}</div></>}
      <small className="pb-h">{slots.length || swaps.length ? 'C' : 'A'} · Ask the team</small>
      <div className="pb-opts"><button onClick={() => onAsk('If the operator cancels for weather, please reschedule or refund my booking')}>Reschedule or refund<small>team replies here</small></button></div>
      <small className="muted">Nothing changes until you choose. Refunds and confirmed changes are handled by the operator’s team.</small>
    </div>
  );
}
