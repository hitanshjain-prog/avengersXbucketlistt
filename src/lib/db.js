// Supabase access for the live assistant. The browser only calls the tf_* database
// functions; the tables themselves are locked (row level security, no policies).
// The publishable key is meant to be public.
export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://wbejkbaaqsntbcwvsehy.supabase.co';
const KEY = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_QlVLSTdnbTQrlXoTPiOWlA_4YCG_sFa';

export async function rpc(fn, args = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args),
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
