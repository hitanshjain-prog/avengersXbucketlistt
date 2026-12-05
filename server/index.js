// TripFlow bridge: WhatsApp Cloud API + Instagram messaging webhooks + the AI phone line (Twilio).
// Runs without any npm packages (Node 18+). Start with: npm run server
//
// Without tokens it runs in DEMO mode: /api/send pretends to deliver.
// With tokens in .env it sends real messages through Meta's Graph API.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { newCall, respond, LANGS } from '../src/lib/callAgent.js';
import { SEED_FAQS, ORIGINS } from '../src/data/catalog.js';

// Tiny .env loader (no dependency)
try {
  for (const line of fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
} catch { /* no .env: demo mode */ }

const E = process.env;
const PORT = +E.PORT || 8787;
const VERSION = E.GRAPH_VERSION || 'v25.0';
const LIVE = { whatsapp: !!(E.WA_TOKEN && E.WA_PHONE_NUMBER_ID), instagram: !!(E.IG_TOKEN && E.IG_ACCOUNT_ID) };
const clients = new Set();

// ---- AI phone line (Twilio Voice) -------------------------------------------------
// Point your Twilio number's "A call comes in" webhook at  https://<your-public-url>/voice/incoming
// and its "Call status changes" callback at               https://<your-public-url>/voice/status
const VOICE = {
  number: E.VOICE_NUMBER || '',
  owner: E.OWNER_MOBILE || '',
  allowed: (E.CALL_LANGS || 'en,hi,hg').split(',').map((x) => x.trim()).filter((x) => LANGS[x]),
  start: E.CALL_START_LANG || 'en',
  business: E.BUSINESS_NAME || 'Ganga Adventures',
  greeting: E.CALL_GREETING || '',
  staff: E.STAFF_NUMBER || '', // transfers ring this number; empty = promise a call-back instead
  askKeys: (E.CALL_ASK || 'start,days,origin,stay,size,interests,budget').split(','),
  voices: { en: E.TWILIO_VOICE_EN || 'Polly.Kajal-Neural', hi: E.TWILIO_VOICE_HI || 'Polly.Kajal-Neural' },
};
const calls = new Map(); // CallSid -> call state (kept in memory; use Redis or a DB in production)
const nextFriday = () => { const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return d.toISOString().slice(0, 10); };
const BASE = () => ({ name: '', size: 5, start: nextFriday(), days: 5, origin: 'delhi', leave: '06:00', stay: 'tapovan', depart: '15:00', stretch: 'raft16',
  interests: ['rafting'], members: Array.from({ length: 5 }, () => ({ a: 25, w: 70 })), removed: [], closed: [], choice: {}, pref: 'own', wantVid: false, budget: null, custom: {} });
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sayXml = (lines, lang) => lines.map((l) => `<Say voice="${VOICE.voices[lang === 'hi' ? 'hi' : 'en']}" language="${LANGS[lang].tts}">${xml(l.replace(/₹/g, lang === 'hi' ? 'रुपये ' : 'rupees '))}</Say>`).join('');
const HINTS = 'Rishikesh, Tapovan, Laxman Jhula, Ram Jhula, Shivpuri, Haridwar, Dehradun, Delhi, Chandigarh, rafting, bungee, giant swing, kayaking, Ganga aarti, camping, Kunjapuri';
const gather = (c, lines) => `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" language="${LANGS[c.lang].sr}" speechTimeout="auto" actionOnEmptyResult="true" action="/voice/turn" method="POST" hints="${HINTS}">${sayXml(lines, c.lang)}</Gather><Redirect method="POST">/voice/turn</Redirect></Response>`;
const twiml = (body) => `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`;
// What the browser needs to draw the call (no internal fields)
const snap = (c) => ({ phase: c.phase, lang: c.lang, order: c.order, state: c.state, meta: c.meta, lastKey: c.lastKey, phone: c.phone, direction: 'in', outcome: c.outcome, reason: c.reason, booking: c.booking, quote: c.quote, allowed: c.allowed });

// Twilio signs each webhook: HMAC-SHA1 over the full URL + sorted POST params, keyed with the Auth Token
function validTwilio(req, params) {
  if (!E.TWILIO_AUTH_TOKEN) return true; // allowed in local testing only
  const url = (E.PUBLIC_URL || '').replace(/\/$/, '') + req.url;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  const expected = crypto.createHmac('sha1', E.TWILIO_AUTH_TOKEN).update(Buffer.from(data, 'utf8')).digest('base64');
  const got = req.headers['x-twilio-signature'] || '';
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

async function afterCall(c) {
  if (c.outcome === 'booked' && LIVE.whatsapp) {
    const to = c.phone.replace(/\D/g, '');
    const text = `Hi ${c.state.name || ''}! Your Rishikesh booking ${c.booking.id} is on hold for 2 hours: ${c.state.size} people from ${ORIGINS[c.state.origin].short}, total ₹${c.booking.total.toLocaleString('en-IN')}. Reply YES and we'll send the UPI link.`;
    // Free-form WhatsApp text only works inside a 24-hour window; outside it, use an approved template
    try { await graphSend('whatsapp', to, text); } catch (e) { console.log('WhatsApp after call failed:', e.message); }
  }
}

async function voice(req, res, path) {
  const params = Object.fromEntries(new URLSearchParams(await readBody(req)));
  if (!validTwilio(req, params)) return send(res, 403, 'Bad signature', 'text/plain');
  const sid = params.CallSid;
  const xmlRes = (body) => send(res, 200, body, 'text/xml');

  if (path === '/voice/incoming') {
    const c = newCall({ base: BASE(), askKeys: VOICE.askKeys, lang: VOICE.start, allowed: VOICE.allowed, direction: 'in', phone: params.From || 'unknown', greeting: VOICE.greeting, business: VOICE.business });
    c.silent = 0; calls.set(sid, c);
    broadcast({ type: 'call', ev: 'start', sid, from: params.From, call: snap(c) });
    c.says.forEach((text) => broadcast({ type: 'call', ev: 'turn', sid, who: 'ai', text }));
    return xmlRes(gather(c, c.says));
  }
  const c = calls.get(sid);
  if (path === '/voice/status') {
    if (c && params.CallStatus === 'completed' && c.phase !== 'done') {
      const done = { ...c, phase: 'done', outcome: 'hung up', reason: 'Caller hung up' };
      broadcast({ type: 'call', ev: 'end', sid, call: snap(done) });
    }
    if (params.CallStatus === 'completed') calls.delete(sid);
    return send(res, 204, '');
  }
  if (!c) return xmlRes(twiml(sayXml(['Sorry, something went wrong. Please call again.'], 'en') + '<Hangup/>'));

  const heard = (params.SpeechResult || '').trim();
  if (!heard) {
    c.silent = (c.silent || 0) + 1;
    if (c.silent >= 3) return xmlRes(twiml(sayXml([{ en: "I can't hear you, so I'll end the call. We'll WhatsApp you.", hi: 'आवाज़ नहीं आ रही, कॉल काट रही हूँ। हम WhatsApp करेंगे।', hg: 'Aawaz nahi aa rahi, call kaat rahi hoon. Hum WhatsApp karenge.' }[c.lang]], c.lang) + '<Hangup/>'));
    const again = { en: 'Sorry, are you there?', hi: 'हैलो, क्या आप लाइन पर हैं?', hg: 'Hello, aap line pe ho?' }[c.lang];
    return xmlRes(gather(c, [again]));
  }
  const n = respond(c, heard, { faqs: SEED_FAQS });
  n.silent = 0; calls.set(sid, n);
  broadcast({ type: 'call', ev: 'turn', sid, who: 'caller', text: heard });
  n.says.forEach((text) => broadcast({ type: 'call', ev: 'turn', sid, who: 'ai', text }));
  broadcast({ type: 'call', ev: n.phase === 'done' ? 'end' : 'update', sid, call: snap(n) });
  if (n.phase !== 'done') return xmlRes(gather(n, n.says));
  afterCall(n);
  if (n.outcome === 'transferred' && VOICE.staff) return xmlRes(twiml(sayXml(n.says, n.lang) + `<Dial timeout="25">${xml(VOICE.staff)}</Dial>` + sayXml([{ en: 'Our team will call you back within 15 minutes.', hi: 'हमारी टीम 15 मिनट में कॉल करेगी।', hg: 'Hamari team 15 minute mein call karegi.' }[n.lang]], n.lang)));
  if (n.outcome === 'transferred') return xmlRes(twiml(sayXml([...n.says.slice(0, -1), { en: 'Our team will call you back within 15 minutes. Thank you!', hi: 'हमारी टीम 15 मिनट में कॉल करेगी। धन्यवाद!', hg: 'Hamari team 15 minute mein call karegi. Thank you!' }[n.lang]], n.lang) + '<Hangup/>'));
  return xmlRes(twiml(sayXml(n.says, n.lang) + '<Hangup/>'));
}

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Access-Control-Allow-Origin': E.CORS_ORIGIN || '*', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const broadcast = (ev) => { for (const c of clients) c.write(`data: ${JSON.stringify(ev)}\n\n`); };
const readBody = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(b)); });

// Meta signs webhook bodies with your app secret (X-Hub-Signature-256)
function validSignature(raw, header) {
  if (!E.APP_SECRET) return true; // allowed in local testing only
  const expected = 'sha256=' + crypto.createHmac('sha256', E.APP_SECRET).update(raw).digest('hex');
  return header && header.length === expected.length && crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

// Turn Meta webhook payloads into simple events for the inbox
function parseWebhook(body) {
  const out = [];
  if (body.object === 'whatsapp_business_account') {
    for (const entry of body.entry || []) for (const ch of entry.changes || []) {
      const v = ch.value || {}, names = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
      for (const m of v.messages || []) out.push({ type: 'message', channel: 'whatsapp', from: m.from, name: names[m.from] || m.from, text: m.text?.body || `[${m.type}]`, id: m.id, at: new Date(+m.timestamp * 1000).toISOString() });
      for (const s of v.statuses || []) out.push({ type: 'status', channel: 'whatsapp', id: s.id, status: s.status });
    }
  }
  if (body.object === 'instagram') {
    for (const entry of body.entry || []) for (const m of entry.messaging || []) {
      if (m.message && !m.message.is_echo) out.push({ type: 'message', channel: 'instagram', from: m.sender.id, name: m.sender.id, text: m.message.text || '[attachment]', id: m.message.mid, at: new Date(m.timestamp).toISOString() });
      if (m.read) out.push({ type: 'status', channel: 'instagram', id: m.read.mid, status: 'read' });
    }
  }
  return out;
}

async function graphSend(channel, to, text) {
  if (!LIVE[channel]) return { id: 'demo-' + Date.now(), demo: true };
  const req = channel === 'whatsapp'
    ? { url: `https://graph.facebook.com/${VERSION}/${E.WA_PHONE_NUMBER_ID}/messages`, token: E.WA_TOKEN,
        body: { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body: text } } }
    : { url: `https://graph.instagram.com/${VERSION}/${E.IG_ACCOUNT_ID}/messages`, token: E.IG_TOKEN,
        body: { recipient: { id: to }, message: { text } } };
  const r = await fetch(req.url, { method: 'POST', headers: { Authorization: `Bearer ${req.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(req.body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `Graph API error ${r.status}`);
  return { id: j.messages?.[0]?.id || j.message_id };
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'OPTIONS') return send(res, 204, '');

  // Webhook verification handshake from Meta
  if (req.method === 'GET' && url.pathname === '/webhook') {
    const ok = url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === E.VERIFY_TOKEN;
    return ok ? send(res, 200, url.searchParams.get('hub.challenge'), 'text/plain') : send(res, 403, 'Forbidden', 'text/plain');
  }
  // Incoming messages and delivery statuses
  if (req.method === 'POST' && url.pathname === '/webhook') {
    const raw = await readBody(req);
    if (!validSignature(raw, req.headers['x-hub-signature-256'])) return send(res, 401, 'Bad signature', 'text/plain');
    try { parseWebhook(JSON.parse(raw)).forEach(broadcast); } catch { /* ignore malformed */ }
    return send(res, 200, 'EVENT_RECEIVED', 'text/plain');
  }
  // Live updates to the browser (Server-Sent Events)
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': E.CORS_ORIGIN || '*' });
    res.write(`data: ${JSON.stringify({ type: 'hello', live: LIVE })}\n\n`);
    clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  if (req.method === 'GET' && url.pathname === '/api/status') return send(res, 200, { live: LIVE, version: VERSION, voice: { live: !!VOICE.number, number: VOICE.number, owner: VOICE.owner, langs: VOICE.allowed } });
  // AI phone line
  if (req.method === 'POST' && ['/voice/incoming', '/voice/turn', '/voice/status'].includes(url.pathname)) return voice(req, res, url.pathname);
  // Send a reply from the inbox
  if (req.method === 'POST' && url.pathname === '/api/send') {
    try {
      const { channel, to, text } = JSON.parse(await readBody(req));
      if (!['whatsapp', 'instagram'].includes(channel) || !to || !text) return send(res, 400, { error: 'channel, to and text are required' });
      return send(res, 200, await graphSend(channel, to, String(text).slice(0, 4000)));
    } catch (e) { return send(res, 502, { error: e.message }); }
  }
  send(res, 404, { error: 'Not found' });
}).listen(PORT, () => console.log(`TripFlow messaging bridge on http://localhost:${PORT}  (WhatsApp ${LIVE.whatsapp ? 'LIVE' : 'demo'}, Instagram ${LIVE.instagram ? 'LIVE' : 'demo'}, phone line ${VOICE.number || 'not set'})`));
