// Demo payments: ask the server for a payment link (emailed to the customer) and run the demo checkout.
import { getAuthToken, rpc } from './db.js';

const HOST = 'https://deploymentavengers.vercel.app';
const base = () => (typeof location !== 'undefined' && /deploymentavengers.*vercel\.app$|localhost/.test(location.host) ? '' : HOST);

export async function requestPayLink(conv) {
  const token = getAuthToken();
  if (!token) throw new Error('Please sign in again.');
  const r = await fetch(base() + '/api/pay-link', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ conv }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Could not create the payment link');
  return j; // { link, status, amount, hold_id, emailed, to, note }
}
export const payInfo = (token) => rpc('tf_pay_get', { p_token: token });
export const payComplete = (token, method, ok) => rpc('tf_pay_complete', { p_token: token, p_method: method, p_ok: ok });
