# Make the AI answer real phone calls

The AI answers on a **Twilio number**, because a normal SIM can't be answered by software. You can test in two ways:
- **A. Call the Twilio number from your mobile.** Works in about 20 minutes. Best for the demo.
- **B. Keep customers calling your mobile.** Calls you don't pick up forward to the AI.

## 1. Twilio number (one time, about 10 minutes)
1. Sign up at twilio.com (the free trial is fine).
2. Console → **Phone Numbers → Buy a number** with **Voice**. A US number is instant; an Indian +91 number needs KYC documents and takes days.
3. Trial accounts only take calls from verified numbers: Console → **Verified Caller IDs → add your mobile** and enter the code you get.
4. Copy your **Account SID** and **Auth Token** (Console home → Account info).

## 2. Fill in `.env` (in Desktop/tripflow)
```
OWNER_MOBILE=<your mobile>
VOICE_NUMBER=<your Twilio number, e.g. +14155550123>
TWILIO_ACCOUNT_SID=<AC...>
TWILIO_AUTH_TOKEN=<auth token>
PUBLIC_URL=<from step 3>
STAFF_NUMBER=              # optional: a DIFFERENT number to ring when a caller asks for a person
```

## 3. Start everything (3 terminal tabs, in Desktop/tripflow)
```
npm install                                         # first time only
npm run server                                      # tab 1: the AI phone bridge on port 8787
npx cloudflared tunnel --url http://localhost:8787  # tab 2: prints https://xxxx.trycloudflare.com
```
Put that https address in `.env` as `PUBLIC_URL`, then restart tab 1 (Ctrl+C, `npm run server`).
```
npm run phone:connect                               # tab 3: points your Twilio number at the bridge
echo "VITE_API_URL=http://localhost:8787" > .env.local
npm run dev                                         # open the URL it prints, go to Calls
```
The Calls tab should say **Phone line live**.

## 4. Call it
**A. Direct:** from your mobile, dial your Twilio number. On a trial you hear a short Twilio message (press a key), then: "Namaste, Ganga Adventures! What would you like to book?" Talk in English, Hindi or Hinglish. The transcript and form fill live in the Calls tab.

**B. Missed calls on your mobile go to the AI:** on your phone dial `**61*<Twilio number>#` (forward when unanswered). To turn it off, dial `##61#`. Ask your operator first: Jio and Airtel may block forwarding to international numbers or charge ISD rates. With a +91 Twilio number this works normally.

## If something fails
- `npm run phone:connect` explains what's missing.
- Twilio Console → **Monitor → Logs → Errors** shows the exact error for each call.
- Calls drop straight after the greeting: `PUBLIC_URL` is wrong or the tunnel restarted. The free cloudflared address changes every restart, so update `.env` and run `phone:connect` again.
- `.env` has your Auth Token, so never commit or share it (it's already in .gitignore).
