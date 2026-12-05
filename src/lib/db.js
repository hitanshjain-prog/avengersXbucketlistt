// Supabase access for the live assistant. The browser only calls the tf_* database
// functions; the tables themselves are locked (row level security, no policies).
// The publishable key is meant to be public.
export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://wbejkbaaqsntbcwvsehy.supabase.co';
const KEY = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_QlVLSTdnbTQrlXoTPiOWlA_4YCG_sFa';

// The signed-in customer's token; customer functions only work for their own chats
let authToken = null;
export const setAuthToken = (t) => { authToken = t || null; };
export const getAuthToken = () => authToken;

export async function rpc(fn, args = {}, token = null) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  const t = token || authToken;
  if (t) headers.Authorization = `Bearer ${t}`;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers, body: JSON.stringify(args),
  });
  const text = await r.text();
  const body = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(body?.message || `Request failed (${r.status})`);
  return body;
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Seats for the next 5 weeks, keyed 'activity|day|time'
export async function loadInventory(from = new Date()) {
  const to = new Date(from); to.setDate(to.getDate() + 35);
  const rows = await rpc('tf_slots', { p_from: iso(from), p_to: iso(to) });
  const inv = {};
  for (const r of rows) inv[`${r.activity}|${r.day}|${r.slot}`] = { capacity: r.capacity, held: r.held };
  return inv;
}

// ---- Email one-time code (Supabase Auth) ----
const authErr = (status, body) => {
  const code = body?.error_code || body?.code || '';
  const msg = body?.msg || body?.message || body?.error_description || '';
  if (status === 429 || /rate limit/i.test(msg)) return 'Too many codes asked for. Please wait a minute and try again.';
  if (/not_authorized|not authorized/i.test(code + msg)) return 'We could not send a code to this email right now. Please try another email or contact the team.';
  if (/otp_expired|expired|invalid/i.test(code + msg)) return 'That code is wrong or has expired. Check the latest email, or ask for a new code.';
  if (/email_address_invalid|invalid.*email/i.test(code + msg)) return 'That email address does not look right.';
  return msg || `Something went wrong (${status}). Please try again.`;
};
async function auth(path, body) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await r.text(); const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(authErr(r.status, data));
  return data;
}
export const sendEmailCode = (email, meta = {}) => auth('otp', { email, create_user: true, data: meta });
export async function verifyEmailCode(email, token) {
  const s = await auth('verify', { type: 'email', email, token });
  return { token: s.access_token, refresh: s.refresh_token, expires: Date.now() + (s.expires_in || 3600) * 1000, email: s.user?.email || email };
}
export async function refreshSession(refresh) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: refresh }) });
  if (!r.ok) return null;
  const s = await r.json();
  return { token: s.access_token, refresh: s.refresh_token, expires: Date.now() + (s.expires_in || 3600) * 1000, email: s.user?.email };
}

// ---- Google sign-in (Supabase OAuth). Needs the Google provider switched on in Supabase Auth. ----
// Is Google sign-in switched on in Supabase? (Hide the button if not, so nobody gets stuck.)
let googleOn = null;
export async function googleEnabled() {
  if (googleOn !== null) return googleOn;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: KEY } });
    googleOn = r.ok ? !!(await r.json())?.external?.google : false;
  } catch { googleOn = false; }
  return googleOn;
}
export function googleSignIn(afterHash) {
  try { localStorage.setItem('tf-after-login', afterHash || location.hash || '#/'); } catch { /* private mode */ }
  location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`;
}
// Called once on page load: turns "#access_token=…" from the Google redirect into a saved session
export function captureOAuthRedirect() {
  const h = location.hash || '';
  if (!/access_token=/.test(h) && !/error_description=/.test(h)) return null;
  const q = new URLSearchParams(h.replace(/^#\/?/, ''));
  let back = '#/'; try { back = localStorage.getItem('tf-after-login') || '#/'; } catch { /* ignore */ }
  if (q.get('error_description')) { history.replaceState(null, '', location.pathname + back); return { error: q.get('error_description').replace(/\+/g, ' ') }; }
  const token = q.get('access_token');
  let email = ''; try { email = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { /* ignore */ }
  const s = { token, refresh: q.get('refresh_token'), expires: Date.now() + (+q.get('expires_in') || 3600) * 1000, email: email.toLowerCase() };
  try { localStorage.setItem('tf-session', JSON.stringify(s)); if (email) localStorage.setItem('tf-email', email.toLowerCase()); localStorage.setItem('tf-oauth-error', ''); } catch { /* ignore */ }
  history.replaceState(null, '', location.pathname + back);
  return s;
}
export const readSavedSession = () => { try { return JSON.parse(localStorage.getItem('tf-session') || 'null'); } catch { return null; } };
