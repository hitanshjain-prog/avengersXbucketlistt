import { useEffect, useState } from 'react';
import { DESTINATIONS, PLACE_ACTS } from '../data/places.js';
import { ACTIVITIES } from '../data/catalog.js';
import { payInfo, payComplete } from '../lib/pay.js';
import { rupees } from '../lib/planner.js';

const nameOf = (k) => (PLACE_ACTS[k] || ACTIVITIES[k])?.name?.split(' · ')[0] || k;
const when = (d, t) => `${new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${t}`;
const METHODS = [['UPI', '📱'], ['Card', '💳'], ['Netbanking', '🏦']];

// TripFlow demo checkout. Nothing here takes real money or real card details.
export default function PayPage({ token }) {
  const [info, setInfo] = useState(null), [err, setErr] = useState('');
  const [method, setMethod] = useState('UPI'), [busy, setBusy] = useState(false), [result, setResult] = useState(null);
  useEffect(() => { payInfo(token).then(setInfo).catch((e) => setErr(e.message)); }, [token]);

  async function pay(ok) {
    setBusy(true); setErr('');
    try {
      await new Promise((r) => setTimeout(r, 1400)); // feels like a gateway
      const r = await payComplete(token, method, ok);
      setResult(r); setInfo(await payInfo(token));
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  if (err && !info) return <div className="pay"><div className="pay-card"><h1>Payment link</h1><p className="note-warn">{err}</p><a className="btn" href="#/chat">Back to TripFlow</a></div></div>;
  if (!info) return <div className="pay"><div className="pay-card"><p className="muted">Loading your booking…</p></div></div>;
  const D = DESTINATIONS[info.place] || {};
  const paid = info.status === 'paid';

  return (
    <div className="pay">
      <div className="pay-demo" role="note">🧪 DEMO CHECKOUT — no real money is charged and no card details are collected.</div>
      <div className="pay-card">
        <div className="pay-top"><span className="mark">₹</span><div><b>TripFlow Pay</b><small>{D.operator?.name || 'Operator'} · {D.name}</small></div><span className={'pay-st ' + info.status}>{paid ? 'Paid' : info.status === 'failed' ? 'Retry' : 'Pending'}</span></div>
        <h1>{paid ? 'Payment successful 🎉' : `Pay ${rupees(info.amount)}`}</h1>
        <p className="muted">Booking <b>{info.hold_id}</b>{info.name ? ` · ${info.name}` : ''}</p>
        <ul className="pay-items">{(info.items || []).map((i, n) => <li key={n}><span>{nameOf(i.activity)}</span><small>{when(i.day, i.time)}</small><b>× {i.seats}</b></li>)}</ul>
        <div className="pay-total"><span>Total</span><b>{rupees(info.amount)}</b></div>

        {paid ? (
          <div className="pay-ok">
            <p>✅ Booking confirmed. Receipt <b>{info.ref}</b> · paid by {info.method} · {new Date(info.paid_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <p className="muted">Bucky has posted this in your chat and the operator can see it in their console.</p>
            <a className="btn primary full big" href="#/chat">Back to my chat with Bucky</a>
          </div>
        ) : info.hold_status !== 'held' && info.hold_status !== 'confirmed' ? (
          <p className="note-warn">These seats are no longer held (the 2-hour hold ran out). Please book again in the chat.</p>
        ) : (
          <>
            <div className="pay-methods" role="tablist" aria-label="Payment method">
              {METHODS.map(([m, e]) => <button key={m} role="tab" aria-selected={method === m} onClick={() => setMethod(m)}>{e} {m}</button>)}
            </div>
            <div className="pay-box">
              {method === 'UPI' && <><div className="pay-qr" aria-hidden="true">{Array.from({ length: 49 }, (_, i) => <i key={i} className={(i * 7 + i * i) % 3 ? '' : 'on'} />)}</div><p>Demo UPI ID <b>tripflow.demo@upi</b> · scan or tap below to simulate approving it in your UPI app.</p></>}
              {method === 'Card' && <><p>Test card <b>4111 1111 1111 1111</b> · 12/30 · CVV 123</p><p className="muted">Demo only — please don’t enter a real card anywhere on this page.</p></>}
              {method === 'Netbanking' && <p>Demo bank: <b>TripFlow Test Bank</b>. You’d normally be sent to your bank’s page to approve.</p>}
            </div>
            {info.status === 'failed' && <p className="note-warn">The last attempt was declined (demo). No money was taken — try again.</p>}
            {err && <p className="note-warn">{err}</p>}
            <button className="btn primary full big" disabled={busy} onClick={() => pay(true)}>{busy ? 'Processing…' : `Pay ${rupees(info.amount)} (demo)`}</button>
            <button className="btn ghost full" disabled={busy} onClick={() => pay(false)}>Simulate a declined payment</button>
          </>
        )}
      </div>
      <p className="tiny pay-foot">Built by team avengers for The Next Bet. Sample operators; no payments are processed.</p>
    </div>
  );
}
