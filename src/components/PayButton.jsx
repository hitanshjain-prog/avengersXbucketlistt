import { useState } from 'react';
import { requestPayLink } from '../lib/pay.js';
import { rupees } from '../lib/planner.js';

// "Pay now" for a held booking: emails a demo payment link and offers to open it here
export default function PayButton({ conv, amount }) {
  const [busy, setBusy] = useState(false), [res, setRes] = useState(null), [err, setErr] = useState('');
  async function go() {
    setBusy(true); setErr('');
    try { setRes(await requestPayLink(conv)); } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  const local = (l) => (l && typeof location !== 'undefined' && l.startsWith(location.origin) ? l.slice(location.origin.length) : l);
  return (
    <div className="paybtn">
      {!res && <button className="btn primary full" disabled={busy || !conv} onClick={go}>{busy ? 'Creating your payment link…' : `💳 Pay ${amount ? rupees(amount) : 'now'} to confirm (demo)`}</button>}
      {res && res.status === 'paid' && <p className="pay-sent">✅ Already paid — your booking is confirmed.</p>}
      {res && res.status !== 'paid' && (
        <div className="pay-sent">
          <p>{res.emailed ? <>📧 Payment link sent to <b>{res.to}</b>. Check your inbox (and spam).</> : <>🔗 Your payment link is ready{res.note ? ` (${res.note.toLowerCase()} — open it here)` : ''}.</>}</p>
          <a className="btn primary full" href={local(res.link)}>Open the payment page →</a>
          <button className="link-btn" disabled={busy} onClick={go}>Send the email again</button>
        </div>
      )}
      {err && <p className="note-warn">{err}</p>}
      <small className="muted">Demo payment · no real money is charged</small>
    </div>
  );
}
