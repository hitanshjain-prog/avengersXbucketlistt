// Messaging connector for the inbox.
// DEMO (default): everything is simulated in the browser.
// LIVE: set VITE_API_URL to the TripFlow bridge (server/index.js), which talks to
// the WhatsApp Cloud API and Instagram messaging with tokens kept on the server.
export const API = (() => { try { return import.meta.env?.VITE_API_URL || ''; } catch { return ''; } })();
export const IS_DEMO = !API;

export async function sendMessage(convo, text) {
  if (IS_DEMO) { await new Promise((r) => setTimeout(r, 350)); return { id: 'demo-' + Date.now() }; }
  const r = await fetch(`${API}/api/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: convo.channel, to: convo.externalId, text }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Send failed'); return j;
}

// Live incoming messages + delivery statuses from the bridge (no-op in demo)
export function subscribe(onEvent) {
  if (IS_DEMO || typeof EventSource === 'undefined') return () => {};
  const es = new EventSource(`${API}/events`);
  es.onmessage = (e) => { try { onEvent(JSON.parse(e.data)); } catch { /* ignore */ } };
  return () => es.close();
}

// Sample conversations for the demo (fictional people)
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
export const DEMO_CONVOS = [
  { id: 'c1', channel: 'whatsapp', name: 'Priya Sharma', handle: '+91 98100 00002', externalId: '919810000002', unread: 1,
    messages: [{ id: 'm1', dir: 'in', text: 'Hi! Rafting price for 8 people this Sunday? Do you give pickup from Laxman Jhula?', at: ago(38) }] },
  { id: 'c2', channel: 'instagram', name: 'wanderlust.riya', handle: '@wanderlust.riya', externalId: 'igsid-1001', unread: 1,
    messages: [{ id: 'm2', dir: 'in', text: 'Saw your bungee reel 😍 is it safe for first timers? we are 3 girls from Delhi, coming next weekend', at: ago(12) }] },
  { id: 'c3', channel: 'whatsapp', name: 'Neha', handle: '+91 98100 00004', externalId: '919810000004', unread: 0,
    messages: [
      { id: 'm3', dir: 'in', text: 'We are 4 friends from Chandigarh, 3 days, want rafting and camping. Budget around 3000 each.', at: ago(26 * 60) },
      { id: 'm4', dir: 'out', text: 'Hi Neha! Sending you a plan with prices in a few minutes.', at: ago(25 * 60), status: 'read' }] },
  { id: 'c4', channel: 'instagram', name: 'trek.with.arjun', handle: '@trek.with.arjun', externalId: 'igsid-1002', unread: 0,
    messages: [{ id: 'm5', dir: 'in', text: 'Do you do kayaking lessons? Price?', at: ago(4 * 60) },
      { id: 'm6', dir: 'out', text: 'Yes! Intro session is ₹1,500 per person, 3 hours at Shivpuri.', at: ago(3.5 * 60), status: 'delivered' }] },
];

export const DEMO_INCOMING = [
  { channel: 'whatsapp', name: 'Rohan', handle: '+91 98100 00010', externalId: '919810000010', text: 'Hi! We are 5 friends coming from Delhi by car, leaving 6am Friday. 5 days, staying in Tapovan. Want rafting, bungee and the Ganga aarti. One of us is 118 kg.' },
  { channel: 'instagram', name: 'mountain.megha', handle: '@mountain.megha', externalId: 'igsid-1003', text: 'Hey! Is the camp open in December? Need a bonfire night for 6 people 🔥' },
  { channel: 'whatsapp', name: 'Karan', handle: '+91 98100 00011', externalId: '919810000011', text: 'Can non-swimmers do rafting? My parents are 58 and 61.' },
  { channel: 'instagram', name: 'solo.saanvi', handle: '@solo.saanvi', externalId: 'igsid-1004', text: 'solo traveller here, any group I can join for rafting tomorrow morning?' },
];
export const DEMO_FOLLOWUPS = ['Perfect, thank you! 🙏', 'Great, can you hold it for us?', 'Okay, sending the payment now', 'Can we shift it to the afternoon?'];
