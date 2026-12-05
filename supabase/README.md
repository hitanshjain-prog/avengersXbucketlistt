# TripFlow backend (Supabase)

The backend is a Supabase project: Postgres for data, Supabase Auth for the email one-time code, and
database functions for every action. The browser never touches a table directly. Every table has row
level security on with no policies, so the only way in is through the `tf_*` functions below.

```
Browser (Vercel)  ──►  Supabase Auth   /auth/v1/otp, /auth/v1/verify     email code → signed-in session
                  ──►  Postgres RPC    /rest/v1/rpc/tf_*                 every read and write
```

## Tables

| Table | What it holds |
|---|---|
| `customers` | name, 10-digit mobile (unique), verified email, `user_id` of the signed-in account, saved profile (memory) |
| `conversations` | one chat per enquiry: full agent state, status (open / booked / human / closed), language |
| `messages` | every line: customer, ai, human (team), system |
| `slots` | seats per activity, day and time: `capacity` and `held` (never more held than capacity) |
| `holds` | seats held for a customer for 2 hours (TF-xxxx), then released automatically |
| `promises` | everything the assistant told the customer: prices, availability, quotes, holds, hand-overs |
| `tickets` | safety, health, refund, complaint and "talk to a person" questions handed to the team |
| `operators` | one made-up operator per destination (Rishikesh, Mussoorie, Manali, Jaipur, Goa) and its PIN |
| `settings` | old single operator PIN (kept for history) |

## Functions

| Function | Who can call it | What it does |
|---|---|---|
| `tf_slots(from, to)` | anyone | live seats, after releasing expired holds |
| `tf_start_verified(phone, name)` | signed-in customer | finds or creates the customer, links the verified email, returns the open chat |
| `tf_new_conversation`, `tf_save`, `tf_since` | signed-in customer, own chats only | start a chat, save turns / promises / tickets, fetch team replies |
| `tf_hold`, `tf_release` | signed-in customer, own chats only | hold seats all-or-nothing (raises `FULL:…` if a slot filled up), give them back |
| `tf_op_overview`, `tf_op_conversation`, `tf_op_reply`, `tf_op_resolve`, `tf_op_confirm`, `tf_op_slots` | operator, with their PIN | operator screen for **their destination only**: enquiries, transcript, promises, tickets, holds, seats; reply, resolve, confirm. 20 wrong PINs in 10 minutes locks sign-in for a while |

Rules the database enforces, not just the app:
- a chat can only start after the email code is verified;
- one mobile number stays with one email, so nobody can open someone else's chat by typing their number;
- a customer can only read and write their own conversations;
- each chat and each seat belongs to one destination, and an operator's PIN only opens that destination;
- seats can't be oversold: holds are checked and taken in one step.

## Set up from scratch

1. Create a Supabase project (region Mumbai, `ap-south-1`).
2. SQL editor: run the files in `migrations/` in name order, then `seed.sql`.
3. Change the operator PIN: `update settings set value = '<your pin>' where key = 'operator_pin';`
4. Settings → API: copy the project URL and the publishable key into Vercel as
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (both are safe to be public).
5. Do the email code setup below.

## Email one-time code: setup

The app code is already done (`src/lib/db.js`, `src/components/CustomerChat.jsx`). Supabase needs three settings.

### 1. Send emails from your own account (required)

Supabase's built-in sender only delivers to people on your Supabase team, and only a few an hour. Real
visitors need your own sender.

Authentication → Emails → **SMTP Settings** → Enable custom SMTP.

Quickest: Gmail
1. Turn on 2-step verification on the Gmail account.
2. Google Account → Security → **App passwords** → create one called "TripFlow" → copy the 16 characters.
3. In Supabase fill in:
   - Sender email: that Gmail address; Sender name: `Ganga Adventures`
   - Host: `smtp.gmail.com`, Port: `587`
   - Username: the Gmail address; Password: the 16-character app password
4. Save.

Alternatively, Resend (free tier, better delivery): sign up, verify a domain or use their test sender,
create an API key, then Host `smtp.resend.com`, Port `465`, Username `resend`, Password = the API key.

### 2. Put the code in the email (required)

Authentication → Emails → **Templates** → **Magic link**:
- Subject: `{{ .Token }} is your Ganga Adventures code`
- Body: paste `templates/magic_link.html`

Without `{{ .Token }}` the email contains a link instead of a code, and the code screen can't be used.

### 3. Limits and expiry (recommended)

- Authentication → **Rate limits**: emails per hour ~100 for judging day (it starts at 30 once custom SMTP is on).
- Authentication → Sign In / Providers → **Email**: Email provider on, "Confirm email" on, Email OTP expiration `3600` seconds.
- Authentication → **URL configuration**: Site URL `https://deploymentavengers.vercel.app`.

### 4. Test

1. Open https://deploymentavengers.vercel.app/#/chat on a phone.
2. Name, 10-digit mobile, an email that is **not** on your Supabase team → Send code.
3. The email arrives within a minute (check spam the first time) → enter the 6 digits → the chat opens.
4. Authentication → Users shows the new user; `select name, phone, email from customers order by updated_at desc limit 5;` shows the customer with the email filled in.
5. Try a wrong code (error message), and "Resend code" (unlocks after 60 seconds).

Errors you might see:
- "We could not send a code to this email right now": custom SMTP isn't on yet (step 1).
- "Too many codes asked for": rate limit reached (step 3), or the same email asked again within 60 seconds.
- The email has a link but no code: template not updated (step 2).


## Google sign-in (customers and operators)

1. Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
   - Authorised JavaScript origins: `https://deploymentavengers.vercel.app`
   - Authorised redirect URI: `https://wbejkbaaqsntbcwvsehy.supabase.co/auth/v1/callback`
2. Copy the Client ID and Client secret.
3. Supabase → Authentication → Sign In / Providers → Google → enable, paste both, save.
4. Supabase → Authentication → URL configuration → Redirect URLs: add `https://deploymentavengers.vercel.app/**`.

## Bucky's AI brain (Vercel AI Gateway)

`api/ask.js` runs on Vercel and calls a model through AI Gateway using the deployment's OIDC token, so no API key is stored in code. Vercel → your team → AI Gateway: make sure it's enabled (it has free monthly credits; add credits if requests fail with 402). Optional env var `AI_GATEWAY_MODELS` overrides the model list.
