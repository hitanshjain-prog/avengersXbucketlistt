// One command to wire your Twilio number to the TripFlow AI agent.
//   npm run phone:connect
// Reads .env, checks the bridge is reachable at PUBLIC_URL, then points the Twilio
// number's voice webhook and status callback at it. Prints what to do if anything is missing.
import fs from 'node:fs';

const env = {};
try {
  for (const line of fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
} catch { console.log('✗ No .env file. Copy .env.example to .env first.'); process.exit(1); }

const need = { TWILIO_ACCOUNT_SID: 'Twilio Console → Account info (starts with AC)', TWILIO_AUTH_TOKEN: 'Twilio Console → Account info', VOICE_NUMBER: 'the Twilio number you bought, e.g. +14155550123', PUBLIC_URL: 'the https address from cloudflared or ngrok' };
const missing = Object.keys(need).filter((k) => !env[k]);
if (missing.length) { console.log('✗ Fill these in .env, then run again:'); for (const k of missing) console.log(`   ${k}  ← ${need[k]}`); process.exit(1); }

const base = env.PUBLIC_URL.replace(/\/$/, '');
const auth = 'Basic ' + Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
const api = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}`;

try {
  const r = await fetch(`${base}/api/status`); const j = await r.json();
  console.log(`✓ Bridge reachable at ${base} (phone line ${j.voice?.number || 'not set'})`);
} catch { console.log(`✗ Can't reach ${base}/api/status. Is "npm run server" running, and is the tunnel up?`); process.exit(1); }

const number = env.VOICE_NUMBER.replace(/[^\d+]/g, '');
const list = await (await fetch(`${api}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(number)}`, { headers: { Authorization: auth } })).json();
const pn = list.incoming_phone_numbers?.[0];
if (!pn) { console.log(`✗ ${number} isn't a number on this Twilio account. ${list.message || ''}`); process.exit(1); }

const body = new URLSearchParams({ VoiceUrl: `${base}/voice/incoming`, VoiceMethod: 'POST', StatusCallback: `${base}/voice/status`, StatusCallbackMethod: 'POST' });
const up = await fetch(`${api}/IncomingPhoneNumbers/${pn.sid}.json`, { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' }, body });
const res = await up.json();
if (!up.ok) { console.log('✗ Twilio refused the update:', res.message); process.exit(1); }
console.log(`✓ ${pn.phone_number} now answers with the AI agent → ${res.voice_url}`);
console.log(`\nCall ${pn.phone_number} from ${env.OWNER_MOBILE || 'your phone'} and watch the Calls tab.`);
if (env.OWNER_MOBILE) console.log(`To send missed calls on ${env.OWNER_MOBILE} to the AI, dial on that phone:  **61*${pn.phone_number}#   (turn off: ##61#)`);
