// Twilio voice webhook: Bucky on the phone. Listens (speech recognition), answers from the
// operator's knowledge base with a fast model via Vercel AI Gateway, and keeps the call going.
// Every request is checked with Twilio's signature, so only Twilio can drive it.
import crypto from 'node:crypto';
import { KB_SECTIONS } from './_kb.js';

const SITE = process.env.PUBLIC_SITE_URL || 'https://deploymentavengers.vercel.app';
const MODELS = (process.env.AI_GATEWAY_MODELS || 'anthropic/claude-haiku-5.5,anthropic/claude-haiku-4.5').split(',');
const NAMES = { rishikesh: 'Ganga Adventures, Rishikesh', mussoorie: 'Cloud End Flyers, Mussoorie', manali: 'Solang Thrill Co., Manali', jaipur: 'Pink City Trails, Jaipur', goa: 'Baga Splash Co., Goa', jimcorbett: 'Kosi Valley Thrills, Jim Corbett', tehri: 'Tehri Lake Riders, Tehri', mountabu: 'Aravalli Sky Club, Mount Abu', ranthambore: 'Ranthambore Wild Trails', jawai: 'Jawai Leopard Camp' };
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const VOICE = 'Polly.Aditi'; // Indian-English voice

function validTwilio(req, params) {
  const tok = process.env.TWILIO_AUTH_TOKEN; if (!tok) return false;
  const url = SITE + req.url;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  const sig = crypto.createHmac('sha1', tok).update(Buffer.from(data, 'utf-8')).digest('base64');
  const got = req.headers['x-twilio-signature'] || '';
  return got.length === sig.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(sig));
}

function knowledge(q, place) {
  const words = (s) => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const qs = new Set(words(q));
  return KB_SECTIONS.map((s) => ({ s, sc: (/^C[1-4]\.|^B6|^B7/.test(s.title) || s.title.toLowerCase().includes(place) ? 100 : 0) + words(s.text).filter((w) => qs.has(w)).length / 10 }))
    .sort((a, b) => b.sc - a.sc).slice(0, 7).map((x) => x.s.text).join('\n\n').slice(0, 7000);
}

// Live seats for the next 7 days, so Bucky can answer "is 10 am free on Saturday?" on the call
async function seats(place) {
  try {
    const from = new Date(), to = new Date(Date.now() + 6 * 864e5), d = (x) => x.toISOString().slice(0, 10);
    const r = await fetch(`${process.env.VITE_SUPABASE_URL || 'https://wbejkbaaqsntbcwvsehy.supabase.co'}/rest/v1/rpc/tf_slots`, { method: 'POST', headers: { apikey: process.env.VITE_SUPABASE_KEY || 'sb_publishable_QlVLSTdnbTQrlXoTPiOWlA_4YCG_sFa', 'Content-Type': 'application/json' }, body: JSON.stringify({ p_from: d(from), p_to: d(to) }) });
    if (!r.ok) return '';
    const rows = (await r.json()).filter((x) => { const P = { mussoorie: 'mus_', manali: 'man_', jaipur: 'jai_', goa: 'goa_', jimcorbett: 'cor_', tehri: 'teh_', mountabu: 'abu_', ranthambore: 'ran_', jawai: 'jaw_' }; return P[place] ? x.activity.startsWith(P[place]) : !/^(mus|man|jai|goa|cor|teh|abu|ran|jaw)_/.test(x.activity); }).map((x) => `${x.activity} ${x.day} ${x.slot || x.time}: ${(x.capacity - x.held)} free`);
    return rows.slice(0, 120).join('; ');
  } catch { return ''; }
}

async function answer(q, place, history, oidc) {
  const token = oidc || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!token) return null;
  const live = await seats(place);
  const sys = `You are Bucky, TripFlow's friendly travel buddy, ON A PHONE CALL for ${NAMES[place]}. Speak naturally in short sentences (max 3, under 60 words), no lists, no emojis, no URLs. Use Indian English; Hinglish is fine if the caller uses it. Answer ONLY from the knowledge below for prices, timings, limits and policies. If unsure, say the team will WhatsApp them. You cannot take payment on the call: say they'll get a payment link by email after booking in the app. End by asking one helpful question.\nFor bookings on the call: collect activity, date, time and number of people, confirm seats from LIVE SEATS, then say you'll hold them and the payment link arrives by email/WhatsApp once they book in the TripFlow app (you can't take payment on a call).\n\nLIVE SEATS (next 7 days)\n${live || 'not available right now'}\n\nKNOWLEDGE\n${knowledge(q, place)}`;
  for (const model of MODELS) {
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST', signal: ctl.signal, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: model.trim(), max_tokens: 160, temperature: 0.4, messages: [{ role: 'system', content: sys }, ...history, { role: 'user', content: q }] }),
      });
      clearTimeout(tm);
      if (!r.ok) continue;
      const t = (await r.json()).choices?.[0]?.message?.content?.trim();
      if (t) return t.replace(/[*#_`]/g, '').slice(0, 600);
    } catch { /* next model */ }
  }
  return null;
}

export default async function handler(req, res) {
  const params = typeof req.body === 'object' && req.body ? req.body : Object.fromEntries(new URLSearchParams(req.body || ''));
  res.setHeader('Content-Type', 'text/xml');
  if (!validTwilio(req, params)) return res.status(403).send('<Response><Reject/></Response>');
  const q = new URL(req.url, SITE).searchParams;
  const place = NAMES[q.get('place')] ? q.get('place') : 'rishikesh';
  const name = (q.get('name') || '').slice(0, 30);
  const turn = +(q.get('t') || 0);
  let hist = []; try { hist = JSON.parse(Buffer.from(q.get('h') || '', 'base64url').toString() || '[]'); } catch { hist = []; }
  const said = (params.SpeechResult || '').trim();

  const gather = (say, h) => {
    const next = `${SITE}/api/voice?place=${place}&name=${encodeURIComponent(name)}&t=${turn + 1}&h=${Buffer.from(JSON.stringify(h.slice(-4))).toString('base64url')}`;
    return `<Response><Gather input="speech" language="en-IN" speechTimeout="auto" actionOnEmptyResult="true" action="${xml(next)}" method="POST"><Say voice="${VOICE}">${xml(say)}</Say></Gather><Say voice="${VOICE}">I didn't hear anything, so I'll leave you to it. Message me in the app anytime. Bye!</Say></Response>`;
  };

  if (!turn) return res.status(200).send(gather(`Hi${name ? ' ' + name : ''}! This is Bucky, your travel buddy from TripFlow, calling for ${NAMES[place]}. Ask me anything about activities, prices, timings, weather or how to reach. What would you like to know?`, []));
  if (!said) return res.status(200).send(gather('Sorry, I missed that. Could you say it again?', hist));
  if (/\b(bye|goodbye|that'?s all|no thanks|nothing else|thank you bye|ok bye|bas|rakho)\b/i.test(said) || turn > 8) {
    return res.status(200).send(`<Response><Say voice="${VOICE}">Lovely talking to you! Your chat with me is still open in the TripFlow app. Have an amazing trip. Bye!</Say><Hangup/></Response>`);
  }
  const reply = (await answer(said, place, hist, req.headers['x-vercel-oidc-token'])) || 'Good question! Let me get the team to confirm that on WhatsApp. Anything else I can help with?';
  return res.status(200).send(gather(reply, [...hist, { role: 'user', content: said.slice(0, 300) }, { role: 'assistant', content: reply.slice(0, 300) }]));
}
