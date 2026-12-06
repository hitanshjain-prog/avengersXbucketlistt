import { useEffect, useMemo, useState } from 'react';
import { DESTINATIONS } from '../data/places.js';
import { guideActs, plansFor, otherPlaces, fmt } from '../lib/plans.js';
import { loadInventory, rpc, setAuthToken } from '../lib/db.js';
import { slotWeather } from '../lib/live.js';
import { rupees } from '../lib/planner.js';
import Bucky from './Bucky.jsx';
import Icon from './Icon.jsx';
import PayButton from './PayButton.jsx';

const STEPS = ['When & who', 'Your budget', 'Pick a plan', 'Hold seats'];
const BUDGETS = [1500, 3000, 5000, 8000, 15000, 0];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayLabel = (s) => new Date(s + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return iso(d); });

// Step-by-step booking guide: date & group → budget → plans one by one (cheapest → most thrilling)
// → other destinations if nothing fits → hold seats.
export default function PlanGuide({ place: startPlace, picks = [], name, phone, getSession, onBack, onChat }) {
  const [step, setStep] = useState(0);
  const [place, setPlace] = useState(startPlace);
  const [day, setDay] = useState(days[0]);
  const [size, setSize] = useState(2);
  const [budget, setBudget] = useState(5000);
  const [inv, setInv] = useState(null);
  const [idx, setIdx] = useState(0);
  const [others, setOthers] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [wx, setWx] = useState({});
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null);
  const d = DESTINATIONS[place];

  useEffect(() => { loadInventory().then(setInv).catch(() => setInv({})); }, []);
  const plans = useMemo(() => (inv ? plansFor(place, { day, size, budget, picks: place === startPlace ? picks : [], inv }) : []), [inv, place, day, size, budget]);
  const plan = plans[idx];

  // Weather for the plan on screen
  useEffect(() => {
    const p = chosen || plan; if (!p) return;
    const D = DESTINATIONS[p.place];
    p.items.forEach((it) => {
      const k = `${p.place}|${p.day}|${it.time}`;
      if (wx[k] !== undefined) return;
      slotWeather(D.lat, D.lon, p.day, it.time).then((w) => setWx((W) => ({ ...W, [k]: w })));
    });
  }, [plan, chosen]);

  const go = (s) => { setErr(''); setStep(s); window.scrollTo?.(0, 0); };
  const pickedNames = guideActs(startPlace).filter((a) => picks.includes(a.key)).map((a) => a.name);

  async function hold() {
    setBusy(true); setErr('');
    try {
      const s = await getSession();
      if (!s) throw new Error('Please sign in again.');
      setAuthToken(s.token);
      const p = chosen;
      const r = await rpc('tf_start_verified', { p_phone: phone, p_name: name, p_place: p.place }, s.token);
      const lines = p.items.map((i) => `${i.name} ${dayLabel(p.day)} ${fmt(i.time)} × ${p.size}`);
      const state = { kind: 'guide', place: p.place, phase: 'done', outcome: 'booked', lang: 'en', state: { size: p.size, start: p.day, name }, quote: { items: p.items.map((i) => ({ activity: i.key, day: p.day, time: i.time, seats: p.size, price: i.p })), total: p.total } };
      const conv = await rpc('tf_new_conversation', { p_customer: r.customer.id, p_state: state, p_lang: 'en', p_place: p.place });
      const items = p.items.map((i) => ({ activity: i.key, day: p.day, time: i.time, seats: p.size, meet: i.meet || DESTINATIONS[p.place].operator.base }));
      const h = await rpc('tf_hold', { p_conv: conv, p_items: items, p_total: Math.round(p.total) });
      const until = new Date(h.expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      const msg = `Booked with the step-by-step guide: ${lines.join('; ')}. Total ${rupees(p.total)}. Booking ID ${h.id}, seats held until ${until}.`;
      await rpc('tf_save', { p_conv: conv, p_state: { ...state, booking: { id: h.id, total: p.total, expires_at: h.expires_at } }, p_status: 'booked', p_lang: 'en', p_profile: null,
        p_messages: [{ who: 'customer', text: `I'd like this plan: ${lines.join(', ')}` }, { who: 'ai', text: msg }], p_promises: [{ kind: 'hold', text: msg }], p_tickets: [] }).catch(() => {});
      setDone({ id: h.id, until, conv });
    } catch (e) {
      setErr(/FULL/.test(e.message) ? 'Someone just took those seats. Pick another plan — the list is updated.' : e.message);
      if (/FULL/.test(e.message)) { loadInventory().then(setInv).catch(() => {}); go(2); setChosen(null); }
    }
    setBusy(false);
  }

  const Wx = ({ p, it }) => {
    const w = wx[`${p.place}|${p.day}|${it.time}`];
    if (!w) return <span className="g-wx muted">checking weather…</span>;
    if (!w.ok) return <span className="g-wx muted">{w.reason === 'far' ? 'forecast opens nearer the date' : 'weather: couldn’t check'}</span>;
    return <span className={'g-wx ' + w.risk}>{w.icon} {w.temp}°C · rain {w.rain}%{w.risk === 'high' ? ' · risky' : ''}</span>;
  };

  const PlanCard = ({ p, i, n }) => {
    const D = DESTINATIONS[p.place];
    const fewSeats = Math.min(...p.items.map((x) => x.left));
    return (
      <article className="g-plan" aria-live="polite">
        <div className="g-plan-top">
          <span className="g-tag">{p.label}</span>
          {n > 1 && <span className="muted">{i + 1} of {n}</span>}
        </div>
        <h3>{D.emoji} {p.items.map((x) => x.name).join(' + ')}</h3>
        <div className="g-meter" aria-label={`Thrill ${Math.min(5, Math.round(p.thrill / 2))} of 5`}>
          <span>Thrill</span>{[1, 2, 3, 4, 5].map((k) => <i key={k} className={k <= Math.ceil(p.thrill / 2.4) ? 'on' : ''} />)}
        </div>
        <ul className="g-items">
          {p.items.map((it) => (
            <li key={it.key}>
              <b>{fmt(it.time)}</b>
              <div><span>{it.emoji} {it.name}</span>{it.sub && <small className="muted">{it.sub}</small>}<Wx p={p} it={it} /></div>
              <strong>{rupees(it.p)}</strong>
            </li>
          ))}
        </ul>
        <div className="g-total">
          <span>{rupees(p.per)} / person × {p.size}</span>
          <b>{rupees(p.total)}</b>
        </div>
        {fewSeats < 99 && <small className={fewSeats <= 4 ? 'g-few' : 'muted'}>{fewSeats <= 4 ? `🔥 Only ${fewSeats} seats left on one slot` : `${fewSeats}+ seats free on every slot`}</small>}
      </article>
    );
  };

  if (done) {
    return (
      <div className="guide">
        <div className="g-card g-done fade-in">
          <Bucky size={64} mood="happy" />
          <h2>Seats held! 🎉</h2>
          <p>Booking <b>{done.id}</b> · held until {done.until}. Pay now to confirm it — we’ll email you the payment link too.</p>
          <PlanCard p={chosen} i={0} n={1} />
          <PayButton conv={done.conv} amount={chosen.total} />
          <button className="btn full big" onClick={() => onChat(chosen.place, 'How do I get there from home?', { day: chosen.day, time: [...chosen.items].sort((a, b) => a.time.localeCompare(b.time))[0].time, size: chosen.size })}>🧭 Plan my journey from home</button>
          <button className="btn full" onClick={() => onChat(chosen.place, `I just booked ${done.id} with the guide. What should I carry, and how do I reach?`)}><Icon name="chat" size={16} />Other questions? Chat with Bucky</button>
          <button className="btn ghost full" onClick={onBack}>Back to the map</button>
        </div>
      </div>
    );
  }

  return (
    <div className="guide">
      <header className="g-head">
        <button className="btn ghost sm" onClick={() => (step === 0 ? onBack() : go(step === 3 ? 2 : step - 1))} aria-label="Back"><Icon name="back" size={16} /></button>
        <div><b>{d.emoji} {d.name}</b><small>Book in 4 quick steps</small></div>
        <button className="link-btn" onClick={() => onChat(place, pickedNames.length ? `I want to do ${pickedNames.join(' and ')}` : null)}>Rather chat?</button>
      </header>
      <ol className="g-steps">
        {STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}><span>{i < step ? '✓' : i + 1}</span>{s}</li>)}
      </ol>

      <div className="g-card fade-in" key={step}>
        {step === 0 && <>
          <div className="g-bucky"><Bucky size={44} /><p>{pickedNames.length ? `Nice picks — ${pickedNames.join(' + ')}! ` : ''}When are you going, and how many of you?</p></div>
          <h3 className="g-q">Pick a date</h3>
          <div className="g-days" role="group" aria-label="Date">
            {days.map((x) => <button key={x} aria-pressed={day === x} onClick={() => setDay(x)}>{dayLabel(x)}</button>)}
          </div>
          <h3 className="g-q">How many people?</h3>
          <div className="g-stepper">
            <button className="btn" onClick={() => setSize((n) => Math.max(1, n - 1))} aria-label="Fewer people">−</button>
            <b aria-live="polite">{size} {size === 1 ? 'person' : 'people'}</b>
            <button className="btn" onClick={() => setSize((n) => Math.min(15, n + 1))} aria-label="More people">+</button>
          </div>
          <button className="btn primary full big" onClick={() => go(1)}>Next: budget →</button>
        </>}

        {step === 1 && <>
          <div className="g-bucky"><Bucky size={44} /><p>What’s your budget per person for the day? I’ll only show plans that fit.</p></div>
          <div className="g-budgets" role="group" aria-label="Budget per person">
            {BUDGETS.map((b) => <button key={b} aria-pressed={budget === b} onClick={() => setBudget(b)}>{b ? `Up to ${rupees(b)}` : 'No limit'}</button>)}
          </div>
          <p className="muted g-note">For {size} {size === 1 ? 'person' : 'people'} that’s {budget ? `up to ${rupees(budget * size)}` : 'any amount'} in total.</p>
          <button className="btn primary full big" onClick={() => { setIdx(0); setOthers(null); go(2); }}>Show my plans →</button>
        </>}

        {step === 2 && <>
          {!inv && <p className="muted">Checking live seats…</p>}
          {inv && !others && plans.length > 0 && <>
            <div className="g-bucky"><Bucky size={44} mood="think" /><p>{idx === 0 ? `I found ${plans.length} plan${plans.length > 1 ? 's' : ''} for ${dayLabel(day)}. Starting with the cheapest, going up to the most thrilling:` : idx === plans.length - 1 ? 'And the wildest one I have:' : 'Next up, a bit more thrill:'}</p></div>
            <PlanCard p={plan} i={idx} n={plans.length} />
            <div className="g-actions">
              <button className="btn primary full big" onClick={() => { setChosen(plan); go(3); }}>✅ Go for it</button>
              {idx < plans.length - 1
                ? <button className="btn full" onClick={() => setIdx(idx + 1)}>Not this one — show the next →</button>
                : <button className="btn full" onClick={() => setOthers(otherPlaces(place, { day, size, budget, inv }))}>🧭 Show me plans in other places</button>}
              {idx > 0 && <button className="link-btn" onClick={() => setIdx(idx - 1)}>← previous plan</button>}
            </div>
          </>}
          {inv && !others && plans.length === 0 && <>
            <div className="g-bucky"><Bucky size={44} mood="think" /><p>Nothing in {d.name} fits {budget ? `${rupees(budget)} per person` : 'that'} on {dayLabel(day)} for {size}. Want to try something else?</p></div>
            <div className="g-actions">
              <button className="btn full" onClick={() => go(1)}>Change budget</button>
              <button className="btn full" onClick={() => go(0)}>Change date or group</button>
              <button className="btn primary full" onClick={() => setOthers(otherPlaces(place, { day, size, budget, inv }))}>🧭 Plans in other places</button>
            </div>
          </>}
          {others && <>
            <div className="g-bucky"><Bucky size={44} /><p>{others.length ? `Here’s what fits your budget in other places on ${dayLabel(day)}:` : 'Nothing else fits that budget on this date. Try a bigger budget or another date.'}</p></div>
            {others.map((o) => (
              <div key={o.place} className="g-other">
                <h4>{DESTINATIONS[o.place].emoji} {DESTINATIONS[o.place].name}<small className="muted"> · {DESTINATIONS[o.place].tagline}</small></h4>
                {o.plans.map((p, i) => (
                  <button key={i} className="g-mini" onClick={() => { setPlace(o.place); setChosen(p); go(3); }}>
                    <span className="g-tag">{i === 0 ? '💸 Cheapest' : '⚡ Most thrilling'}</span>
                    <b>{p.items.map((x) => `${x.emoji} ${x.name}`).join(' + ')}</b>
                    <span>{rupees(p.per)} / person · {rupees(p.total)} total →</span>
                  </button>
                ))}
              </div>
            ))}
            <div className="g-actions">
              <button className="link-btn" onClick={() => { setOthers(null); setIdx(0); }}>← back to {d.name} plans</button>
              <button className="link-btn" onClick={() => go(1)}>Change budget</button>
            </div>
          </>}
        </>}

        {step === 3 && chosen && <>
          <div className="g-bucky"><Bucky size={44} mood="happy" /><p>Great choice! Here’s everything before I hold your seats for 2 hours. Nothing is charged now.</p></div>
          <PlanCard p={chosen} i={0} n={1} />
          <ul className="g-facts">
            <li>📍 Meet at: {[...new Set(chosen.items.map((i) => i.meet || DESTINATIONS[chosen.place].operator.base))].join(' · ')}</li>
            <li>🧾 Price includes the activity and safety gear. Videos and transport are extra.</li>
            <li>🌧️ If weather makes it unsafe, the operator moves you to another slot or refunds.</li>
            {chosen.items.some((i) => i.age) && <li>🎂 Age limits: {chosen.items.filter((i) => i.age).map((i) => `${i.name} ${i.age[0]}–${i.age[1]}`).join(', ')}</li>}
          </ul>
          {err && <p className="note-warn">{err}</p>}
          <button className="btn primary full big" disabled={busy} onClick={hold}>{busy ? 'Holding your seats…' : `Hold ${chosen.size} seat${chosen.size > 1 ? 's' : ''} · ${rupees(chosen.total)}`}</button>
          <button className="btn ghost full" onClick={() => go(2)}>See other plans</button>
        </>}
      </div>
    </div>
  );
}
