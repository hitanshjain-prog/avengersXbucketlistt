// "Call me" — Bucky phones the signed-in traveller (Twilio Programmable Voice) and talks with them.
// It only ever calls the customer's own verified phone number, at most 3 times an hour.
// Needs Vercel env vars: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (your Twilio number).
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://wbejkbaaqsntbcwvsehy.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_KEY || 'sb_publishable_QlVLSTdnbTQrlXoTPiOWlA_4YCG_sFa';
const SITE = process.env.PUBLIC_SITE_URL || 'https://deploymentavengers.vercel.app';
const recent = new Map();
const PLACES = ['rishikesh', 'mussoorie', 'manali', 'jaipur', 'goa', 'jimcorbett', 'tehri', 'mountabu', 'ranthambore', 'jawai'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: tok, TWILIO_FROM: from } = process.env;
  if (!sid || !tok || !from) return res.status(503).json({ error: 'Phone calls are not connected yet' });

  const auth = req.headers.authorization || '';
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/tf_my_phone`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) return res.status(401).json({ error: 'Sign in first' });
  const phone = String((await r.json()) || '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'No valid mobile number on your profile' });

  const now = Date.now(), list = (recent.get(phone) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 3) return res.status(429).json({ error: 'Bucky already called you a few times — try again later' });
  recent.set(phone, [...list, now]);

  const place = PLACES.includes(body.place) ? body.place : 'rishikesh';
  const name = String(body.name || '').replace(/[^\p{L} .'-]/gu, '').slice(0, 30);
  const url = `${SITE}/api/voice?place=${place}&name=${encodeURIComponent(name)}`;
  const form = new URLSearchParams({ To: '+91' + phone, From: from, Url: url, Method: 'POST', Timeout: '25' });
  const t = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: 'POST', body: form,
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const j = await t.json().catch(() => ({}));
  if (!t.ok) return res.status(502).json({ error: j.code === 21219 ? 'This number isn’t verified on the Twilio trial account yet' : (j.message || 'The call could not be started') });
  return res.status(200).json({ ok: true, to: '+91 ' + phone.slice(0, 2) + '•••••' + phone.slice(-3), status: j.status });
}
