import { useEffect, useState } from 'react';
import { rpc, sendEmailCode, verifyEmailCode, googleSignIn, googleEnabled, readSavedSession, refreshSession } from '../lib/db.js';
import { DESTINATIONS } from '../data/places.js';
import Icon from './Icon.jsx';

const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };

const G = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);

// Operator sign-in: PIN for every day, or create an account (Google / email code) and set your own PIN
export default function OperatorAuth({ onPin, err: pinErr, pin, setPin }) {
  const [gOn, setGOn] = useState(false);
  useEffect(() => { googleEnabled().then(setGOn); }, []);
  const [mode, setMode] = useState(() => (/signup/.test(location.hash) ? 'create' : 'pin'));
  const [session, setSession] = useState(null), [account, setAccount] = useState(null);
  const [email, setEmail] = useState(store.get('tf-email') || ''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const [f, setF] = useState({ business: '', name: '', place: 'rishikesh', pin: '', pin2: '' });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(store.get('tf-oauth-error') || '');

  useEffect(() => { // already signed in (e.g. just back from Google)?
    (async () => {
      let s = readSavedSession();
      if (s && s.expires - Date.now() < 60000 && s.refresh) { const n = await refreshSession(s.refresh).catch(() => null); if (n) { n.email = n.email || s.email; store.set('tf-session', JSON.stringify(n)); s = n; } else s = null; }
      if (s && s.expires > Date.now()) {
        setSession(s);
        const a = await rpc('tf_op_account', {}, s.token).catch(() => null);
        if (a) { setAccount(a); setF((x) => ({ ...x, business: a.business, name: a.name, place: a.place })); }
      }
    })();
    store.set('tf-oauth-error', '');
  }, []);

  const sendCode = async () => {
    if (!validEmail(email)) { setErr('Enter a valid email'); return; }
    setBusy(true); setErr('');
    try { await sendEmailCode(email.trim().toLowerCase(), { role: 'operator' }); setSent(true); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const verify = async () => {
    setBusy(true); setErr('');
    try {
      const s = await verifyEmailCode(email.trim().toLowerCase(), code.replace(/\D/g, ''));
      store.set('tf-session', JSON.stringify(s)); setSession(s);
      const a = await rpc('tf_op_account', {}, s.token).catch(() => null);
      if (a) { setAccount(a); setF((x) => ({ ...x, business: a.business, name: a.name, place: a.place })); }
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const register = async () => {
    if (!/^\d{6}$/.test(f.pin)) { setErr('PIN must be exactly 6 digits'); return; }
    if (f.pin !== f.pin2) { setErr('The two PINs don’t match'); return; }
    setBusy(true); setErr('');
    try { await rpc('tf_op_register', { p_business: f.business, p_place: f.place, p_name: f.name, p_pin: f.pin }, session.token); setPin(f.pin); onPin(f.pin); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div className="cust"><div className="cust-card fade-in op-auth">
      <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>TripFlow for operators</b><small>Your enquiries, promises, seats and growth</small></div></div>
      <div className="seg op-tabs" role="tablist">
        <button aria-pressed={mode === 'pin'} onClick={() => { setMode('pin'); setErr(''); }}>Sign in with PIN</button>
        <button aria-pressed={mode === 'create'} onClick={() => { setMode('create'); setErr(''); }}>New account</button>
      </div>

      {mode === 'pin' ? (
        <>
          <h1>Welcome back</h1>
          <p className="muted">Your PIN opens your business only.</p>
          <form className="cust-form" onSubmit={(e) => { e.preventDefault(); onPin(pin); }}>
            <label className="field"><span>PIN</span><input type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\s/g, ''))} inputMode="numeric" autoComplete="current-password" autoFocus /></label>
            {pinErr && <p className="note-warn">{pinErr}. Forgot it? Use “Create account”, sign in with Google or email, and set a new PIN.</p>}
            <button className="btn primary full big" disabled={!pin}>Open my dashboard</button>
          </form>
        </>
      ) : !session ? (
        <>
          <h1>Create your operator account</h1>
          <p className="muted">Step 1 of 2 · sign in so the account is really yours.</p>
          {gOn && <button className="btn full big g-btn" onClick={() => googleSignIn('#/live?signup')}><G /> Continue with Google</button>}
          {gOn && <div className="or"><span>or use an email code</span></div>}
          <div className="cust-form">
            <label className="field"><span>Work email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="you@business.com" autoComplete="email" disabled={sent} /></label>
            {sent && <label className="field"><span>Code from the email</span><input className="otp" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" /></label>}
            {err && <p className="note-warn">{err}</p>}
            {!sent ? <button className="btn primary full big" onClick={sendCode} disabled={busy || !validEmail(email)}>{busy ? 'Sending…' : 'Send code'}</button>
              : <button className="btn primary full big" onClick={verify} disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Verify'}</button>}
          </div>
        </>
      ) : (
        <>
          <h1>{account ? 'Welcome back' : 'Set up your business'}</h1>
          <p className="muted">Step 2 of 2 · signed in as <b>{session.email || 'you'}</b>.{account ? ' You can update your details or set a new PIN.' : ''}</p>
          <div className="cust-form">
            <label className="field"><span>Business name</span><input value={f.business} onChange={(e) => setF({ ...f, business: e.target.value.slice(0, 80) })} placeholder="e.g. Red Rock Rafting" /></label>
            <label className="field"><span>Your name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value.slice(0, 60) })} placeholder="e.g. Aman Negi" autoComplete="name" /></label>
            <label className="field"><span>Where you operate</span>
              <select value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })}>{Object.values(DESTINATIONS).map((d) => <option key={d.id} value={d.id}>{d.emoji} {d.name}, {d.state}</option>)}</select></label>
            <div className="grid2">
              <label className="field"><span>Create a 6-digit PIN</span><input type="password" inputMode="numeric" value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} autoComplete="new-password" /></label>
              <label className="field"><span>Repeat PIN</span><input type="password" inputMode="numeric" value={f.pin2} onChange={(e) => setF({ ...f, pin2: e.target.value.replace(/\D/g, '').slice(0, 6) })} autoComplete="new-password" /></label>
            </div>
            {err && <p className="note-warn">{err}</p>}
            <button className="btn primary full big" onClick={register} disabled={busy || f.business.trim().length < 2 || f.name.trim().length < 2 || f.pin.length !== 6}>{busy ? 'Saving…' : account ? 'Save and open dashboard' : 'Create account and open dashboard'}</button>
            <button className="link-btn" onClick={() => { store.set('tf-session', ''); setSession(null); setAccount(null); }}>Use a different account</button>
          </div>
        </>
      )}
    </div></div>
  );
}
