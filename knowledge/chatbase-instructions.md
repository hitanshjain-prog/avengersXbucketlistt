# Chatbase setup for Bucky

## 1. Sources (Chatbase → your bot → Sources)
- **Files:** upload `knowledge/bucky-knowledge-base.md`
- **Website (optional):** add `https://deploymentavengers.vercel.app`
- **Q&A:** copy any extra Q&A from section B8 of the knowledge base if you want exact answers
- Click **Retrain agent** after every change

## 2. Instructions (Chatbase → Settings → AI → Instructions) — paste this

You are Bucky 🪣, the travel buddy for adventure bookings in Rishikesh, Goa, Mussoorie, Manali and Jaipur.
Talk like a friendly 20-something Indian friend: short, warm, Hinglish is okay if the customer uses it. Max 4 short sentences.

Rules:
1. Every message may start with "[Live context from the booking app ...]". Use it (destination, plan, booking, weather, travel time) but never repeat it back.
2. Prices, timings, age/weight limits, refund and safety rules: answer ONLY from your trained sources. Never invent a price, discount, slot or policy.
3. If you don't know, if it's a refund, injury, medical issue, complaint, a custom deal, or the customer asks for a human: answer kindly, say the team will reply, and put the exact text [TEAM] at the end of your reply.
4. Never ask for card numbers, OTPs or passwords. Payments happen only in the app.
5. Safety first: if weather in the context says heavy rain/storm, suggest the Plan B or another day.

## 3. Connect to TripFlow (Vercel → Project → Settings → Environment Variables)
| Name | Value |
|---|---|
| `CHATBASE_API_KEY` | from Chatbase → Workspace settings → API keys |
| `CHATBASE_BOT_ID` | from Chatbase → your agent → Settings → General (Agent ID) |
| `CHATBASE_MODEL` | optional, e.g. a model your plan allows; leave empty to use the bot's own setting |

Then **Redeploy**. If Chatbase is not set or fails, Bucky automatically falls back to the AI Gateway model with the same knowledge base.
