// Demo payment link: creates (or reuses) a payment link for the customer's held booking and
// emails it to their verified email address. NO real money moves — the link opens TripFlow's
// demo checkout, which only simulates a payment.
// Email is sent through Resend when RESEND_API_KEY is set (add Resend from the Vercel Marketplace);
// without it the link is still returned and shown in the chat.

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://wbejkbaaqsntbcwvsehy.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_KEY || 'sb_publishable_QlVLSTdnbTQrlXoTPiOWlA_4YCG_sFa';
const SITE = process.env.PUBLIC_SITE_URL || 'https://deploymentavengers.vercel.app';
const sent = new Map(); // payment token -> last email time (avoid spamming the same inbox)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const mask = (e) => (e ? e.replace(/^(.{2}).*(@.*)$/, '$1•••$2') : '');

function emailHtml({ name, amount, holdId, link, items, place }) {
  const rows = (items || []).map((i) => `<tr><td style="padding:6px 0">${esc(i.activity)}</td><td style="padding:6px 0">${esc(i.day)} · ${esc(i.time)}</td><td style="padding:6px 0;text-align:right">× ${esc(i.seats)}</td></tr>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#f3f6f6;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:16px;padding:24px" cellpadding="0" cellspacing="0">
  <tr><td><p style="margin:0;font-size:13px;color:#0f766e;font-weight:bold">TripFlow · ${esc(place)}</p>
  <h1 style="margin:8px 0 4px;font-size:22px">Complete your booking ${esc(holdId)}</h1>
  <p style="margin:0 0 16px;color:#475569">Hi ${esc(name || 'there')}, your seats are held. Pay to confirm them.</p>
  <table role="presentation" width="100%" style="font-size:14px;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;margin-bottom:16px">${rows}</table>
  <p style="margin:0 0 16px;font-size:18px"><b>Total ${esc(rupees(amount))}</b></p>
  <a href="${esc(link)}" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Pay ${esc(rupees(amount))} securely →</a>
  <p style="margin:18px 0 0;font-size:12px;color:#94a3b8">DEMO PAYMENT — this is a hackathon prototype (team avengers, The Next Bet). No money will be charged. If you didn't ask for this, ignore this email.</p>
  </td></tr></table></td></tr></table></body></html>`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Sign in first' });
  const conv = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}).conv;
  if (!/^[0-9a-f-]{36}$/i.test(conv || '')) return res.status(400).json({ error: 'Missing booking' });

  // Create the link as the signed-in customer (the database checks they own this chat)
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/tf_pay_create`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_conv: conv }),
  });
  const p = await r.json().catch(() => ({}));
  if (!r.ok) return res.status(400).json({ error: p.message || 'Could not create the payment link' });
  const link = `${SITE}/#/pay/${p.token}`;
  if (p.status === 'paid') return res.status(200).json({ link, status: 'paid', emailed: false });

  // Booking details for the email
  const g = await fetch(`${SUPABASE_URL}/rest/v1/rpc/tf_pay_get`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: p.token }) });
  const info = g.ok ? await g.json() : {};

  let emailed = false, note = '';
  const last = sent.get(p.token) || 0;
  if (!p.email) note = 'No email on file';
  else if (!process.env.RESEND_API_KEY) note = 'Email sending is not connected yet';
  else if (Date.now() - last < 60000) { emailed = true; note = 'Already sent a moment ago'; }
  else {
    const m = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || 'TripFlow <onboarding@resend.dev>', to: [p.email],
        subject: `Pay ${rupees(p.amount)} to confirm booking ${p.hold_id} (demo)`,
        html: emailHtml({ name: info.name, amount: p.amount, holdId: p.hold_id, link, items: info.items, place: info.place }),
        text: `Your seats are held (${p.hold_id}). Pay ${rupees(p.amount)} to confirm: ${link}\nDEMO PAYMENT — no money will be charged.`,
      }),
    }).catch(() => null);
    emailed = !!m?.ok; if (emailed) sent.set(p.token, Date.now()); else note = 'The email could not be sent';
  }
  return res.status(200).json({ link, status: p.status, amount: p.amount, hold_id: p.hold_id, emailed, to: mask(p.email), note });
}
