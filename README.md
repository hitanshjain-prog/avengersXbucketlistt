# TripFlow · AI booking assistant for adventure operators

**Live links (after deploy):**
- Customer chat: `https://<your-vercel-url>/#/chat` ← send this to reviewers
- Operator screen: `https://<your-vercel-url>/#/live` · PIN `4826`
- Full console demo (plan builder, inbox, AI calls): `/#/console`

Made-up operator (**Ganga Adventures, Rishikesh**) and made-up data. No real payments.

## What a visitor sees

1. **Who are you?** Traveller or activity business.
2. **Traveller:** sign in with name, 10-digit mobile and an email code → a **3D map of India** (drag to turn) with 5 destinations: Rishikesh, Mussoorie, Manali, Jaipur, Goa → tap one to see its activities and prices → chat with that destination's operator. Live seats, exact prices, holds, and a trip companion until the last activity is done.
3. **Desi mode** (on by default, one tap to turn off): GenZ Hindi meme lines on top of replies (“Kitne aadmi the?”, “Mogambo khush hua!”, “Moye moye”). Never on safety, health, refund or complaint messages; facts always come from the assistant underneath.
4. **Operator:** PIN opens only their own business: their enquiries, what was promised, open tickets, holds and their seat board.

5. **Live adventure briefing** under every plan: real hourly forecast for each slot (Open-Meteo), real drive time from the customer's hotel to the meeting point (OpenStreetMap + OSRM) and a leave-by time. Free public services, no API keys.
6. **Truth receipt** (every rupee, what's included and what isn't), **packing checklist** after booking, and **Plan B** (other days with seats, a less weather-dependent swap, or the team) when the forecast is bad.
7. **Self-improving knowledge base**: small details (lockers, washrooms, spectators, glasses, parking, payment…) answered from the operator's facts; anything unknown becomes a "couldn't answer" ticket, the operator answers once, and every future customer gets that verified answer.
8. **Operator Growth Centre**: empty seats in the next 3 days and the money at stake, why enquiries didn't book, follow-up drafts for people who saw a price, and a WhatsApp + Instagram campaign draft for the emptiest slot (approve and copy; nothing is sent automatically).

9. **Bucky 🪣**, bucketlistt's AI travel buddy (an original mascot): friendly chat UI with quick actions, and an AI brain (`api/ask.js`, Vercel Function → Vercel AI Gateway, no key in code) that answers anything the booking flow can't, using only the operator's real data for prices and policies; unsure answers still go to the team.
10. **Transport**: typical fares (auto / taxi / scooter), busy-hour traffic advice, a map, and a "route with live traffic" link to Google Maps.
11. **Operator accounts**: "New account" → Google or email code → business, destination and a 6-digit PIN (stored hashed). Forgot the PIN? Sign in again and set a new one.

Google sign-in needs the Google provider switched on in Supabase (see `supabase/README.md`).

Operators are made-up sample businesses; destinations are ones bucketlistt lists. No payments are taken.

### Bucky's brain (knowledge base + Chatbase)
- `knowledge/bucky-knowledge-base.md` — product, business and operational knowledge, destination guides, review-based worries. Edit it, then run `node scripts/build-kb.mjs` to rebuild `api/_kb.js`.
- `api/ask.js` asks your **Chatbase** bot first (if `CHATBASE_API_KEY` + `CHATBASE_BOT_ID` are set in Vercel), sending the live trip context with each question. A `[TEAM]` marker in the reply creates a ticket for the operator.
- If Chatbase isn't set or fails, it uses the AI Gateway model with the matching knowledge-base sections.
- Setup steps for Chatbase: `knowledge/chatbase-instructions.md`.

## Backend

Supabase (Postgres + Auth). Tables, functions, security rules, seed data and the email one-time code setup are in [`supabase/`](supabase/README.md). Customers verify their email with a 6-digit code before chatting, and can only see their own chats.

## How the live assistant works
- **One operator's data.** Activities, prices and rules come from `src/data/catalog.js`. Seats per slot live in Supabase (`slots` table, 4 weeks ahead).
- **Never promises what isn't there.** Before every quote the chat loads live seats, and the planner skips any slot without enough seats for the group. If a rafting stretch is full it tries the other stretches, otherwise it says so and asks for another date. "Yes" holds the seats in one database transaction (`tf_hold`), all or nothing; a slot that filled meanwhile is never confirmed. Holds expire after 2 hours and the seats go back.
- **Hands safety, health, refund and complaint questions to a person.** These, and "can I talk to someone", raise a ticket. The customer is told the team will reply in the same chat. The operator replies from `/#/live`, and the reply appears in the customer's chat.
- **Remembers each customer** by phone number: name, group, where they start and stay, and activities. Coming back with the same number picks up the conversation; a new enquiry starts with what we already know. Changing their mind (date, people, activities) after a hold releases it and re-quotes.
- **Operator screen** (`/#/live`): every enquiry, the full transcript, **what the assistant promised** (prices, seat info, quotes, holds, hand-overs), what's open (tickets, holds with expiry), what we know about the customer, and a live seat board per day.
- English, Hindi and Hinglish; voice input in Chrome.

## Code map
- `src/components/CustomerChat.jsx` – customer chat page (mobile first)
- `src/components/OperatorLive.jsx` – live operator screen
- `src/lib/chatAgent.js` – the assistant's rules (hand-over, price and seat answers, holds, memory)
- `src/lib/callAgent.js` – the form-filling conversation (shared with the AI call demo)
- `src/lib/extract.js` – reads details out of free text
- `src/lib/planner.js` – builds the day-by-day plan around drive times and full slots
- `src/lib/db.js` – calls the Supabase database functions (`tf_*`). Tables are locked with row level security; the browser can only call these functions, and operator functions need the PIN.

## Run and deploy
```
npm install
npm run dev            # local
npx vercel --prod      # deploy (first time: log in and accept the defaults)
```

---

# TripFlow — operator console (React)

Prototype for Upstart's "The Next Bet" buildathon (Bucketlistt / OkGhumo).
Sample operators, prices and drive times. Bungee pickup times and the 12–45 yrs / 40–110 kg limits follow Jumpin Heights' published details.

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
npm run build      # production build in dist/
```

No install? Open `TripFlow-preview.html` in a browser: it's the same app, prebuilt into one file.

## What's inside

| Area | What it does |
|---|---|
| Plan builder | Reads a WhatsApp enquiry, builds a day-by-day plan from start point, stay and drive times; age/weight checks; river-closed days |
| Compare options | 2–3 operators per activity with price, times, meeting point and video price; picking one rebuilds the day |
| Reply | WhatsApp reply in English, हिन्दी or Hinglish; operator approves and copies |
| Customer link | Customer gets their own page (`#/plan/<id>`) to swap options, skip activities and send it back |
| Inbox | WhatsApp + Instagram DMs in one place: reply with plan or FAQ shortcuts, read ticks, 24-hour reply window, build a plan or raise a ticket from any chat |
| Tickets | Missed calls, unanswered WhatsApp, chat questions and plan responses with reply deadlines, owners and notes |
| Assistant | Floating FAQ assistant; questions it can't answer become tickets and land in "Unanswered" |
| Languages | Whole UI in English or Hindi |

## WhatsApp + Instagram (demo → live)

The Inbox runs in **demo mode** by default: messages are simulated in the browser.

To connect for real:
1. Create a Meta app with the WhatsApp product and/or Instagram API with Instagram Login.
2. `cp .env.example .env` and fill in `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `IG_TOKEN`, `IG_ACCOUNT_ID`, `VERIFY_TOKEN`, `APP_SECRET`.
3. `npm run server` (starts the bridge on port 8787; no extra packages needed, Node 18+).
4. Expose it with a public HTTPS URL (e.g. a tunnel) and set the webhook in the Meta App Dashboard to `https://<your-url>/webhook` with the same verify token. Subscribe to `messages` for both products.
5. Create `.env.local` with `VITE_API_URL=http://localhost:8787` and restart `npm run dev`. The Inbox badges switch from Demo to Live.

Tokens stay on the server; the browser only talks to the bridge. Both platforms only allow free-form replies within 24 hours of the customer's last message: the Inbox shows the time left.

## Structure

```
src/
  App.jsx                 routes operator vs customer view, holds app state
  data/catalog.js         places, drive times, activities, operator options, FAQs (sample data)
  lib/planner.js          scheduling engine, pricing, eligibility, plan diff
  lib/parseEnquiry.js     pulls group size, days, city, stay, interests from a message
  lib/reply.js            WhatsApp reply in 3 languages
  lib/i18n.js             Hindi translations + language context
  lib/assistant.js        FAQ answers (set VITE_AI_URL to plug in an LLM endpoint)
  lib/channels.js         inbox connector: demo simulation or live via the bridge
server/index.js           WhatsApp Cloud API + Instagram webhook/send bridge (no dependencies)
  hooks/                  useStored (localStorage), useAnimatedNumber
  components/             Header, EnquiryPanel, PlanView, DayCard, ReplyBox, Inbox, Tickets, Assistant, CustomerView
```

## Prototype limits

- Data is saved in this browser only (localStorage). A real version needs a backend so customer links and tickets work across devices.
- Message reading uses keyword rules; swap `parseEnquiry` for an LLM call in production.
- Unanswered WhatsApp/Instagram chats become tickets after 60 minutes. Missed calls still need a call provider hooked up.
- Templates (needed to message on WhatsApp after the 24-hour window) aren't built yet.

## AI call agent (Calls tab)

The agent answers the phone, asks the same questions as the lead form (the ones switched on under "Ask if missing"), repeats each answer back, reads out the plan and price, and books on the call when the caller says yes. It hands over to staff, with everything said so far, when the caller asks for a person, wants to change an existing booking, or it fails to understand twice. It also calls back missed calls.

The demo runs in the browser: simulated callers, the browser's own voice, and your microphone for "Be the caller" (Chrome).

To take real calls, put a telephony provider in front of `src/lib/callAgent.js`:

1. Get a number from Exotel, Plivo or Twilio and point its voice webhook at the bridge (`server/index.js`).
2. Stream the call audio to a speech-to-text service that handles Indian English and Hindi.
3. Send each transcribed turn to `respond(call, text)` and play `call.says` back with a text-to-speech voice.
4. On `outcome === 'booked'`, create the booking in OkGhumo and send the payment link through the WhatsApp Cloud API.

`respond()` is plain rules so it behaves the same every time. An LLM can replace `hear()` (understanding answers) without changing the rest.

## Real phone line: call a number from your phone and the AI answers

The bridge (`server/index.js`) answers real calls with the same agent as the Calls tab. Every turn shows up live in the Calls tab, and bookings, tickets and hand-overs land in the app.

**What you need:** a Twilio account and a Twilio phone number with Voice (a trial account works for testing), Node 18+, and a way to give your laptop a public https address (ngrok or cloudflared).

1. **Fill in `.env`** (copy `.env.example`): `VOICE_NUMBER` (your Twilio number), `TWILIO_AUTH_TOKEN`, and later `PUBLIC_URL`. Optional: `STAFF_NUMBER`, `CALL_LANGS`, `CALL_START_LANG`.
2. **Start the bridge:** `npm run server` (port 8787).
3. **Make it reachable:** in another terminal run `npx cloudflared tunnel --url http://localhost:8787` (or `ngrok http 8787`). Copy the https address into `PUBLIC_URL` in `.env` and restart the bridge.
4. **Point the number at it:** Twilio Console → Phone Numbers → your number → Voice:
   - "A call comes in": Webhook, `https://<PUBLIC_URL>/voice/incoming`, HTTP POST
   - "Call status changes": `https://<PUBLIC_URL>/voice/status`
5. **Connect the app to the bridge:** create `.env.local` with `VITE_API_URL=http://localhost:8787`, then `npm run dev` and open the Calls tab. The badge says "Phone line live".
6. **Call the number from your phone.** The agent greets you, asks the questions, reads out the plan and books it. Watch the transcript and the form fill in the Calls tab.

**Notes**
- **Using your existing business number:** customers can keep dialling your current mobile. Set call forwarding on that SIM to your Twilio number, either for all calls or only when busy or unanswered (most Indian networks: `**61*<number>#` for no-answer, `**67*<number>#` for busy). Then the AI picks up the calls you miss.
- **Trial accounts:** Twilio only lets verified numbers call a trial number, and plays a short trial message first. Verify your own mobile in the Twilio console.
- **Indian numbers:** a +91 Twilio number needs Twilio's regulatory documents. Until then, use a US or UK Twilio number with forwarding. Exotel and Plivo also sell Indian numbers, but their webhooks differ, so `voice()` in `server/index.js` would need adapting.
- **How speech works here:** Twilio's `<Gather input="speech">` recognises each answer (en-IN for English and Hinglish, hi-IN for Hindi). The agent replies with `<Say>`, then listens again. Hindi answers arrive in Devanagari, and `romanize()` in `callAgent.js` maps them to the words the form understands.
- **Faster, more natural calls:** for lower delay and talking over the agent on the phone, move to Twilio ConversationRelay (a WebSocket stream). The `respond()` loop stays the same.

## Contributors
- Deepesh
