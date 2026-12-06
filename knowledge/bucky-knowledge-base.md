# Bucky knowledge base · TripFlow × bucketlistt

Version: 6 Dec 2026. Upload this file to Chatbase as a source (and keep it in the repo; the app's own AI uses it too).
Three parts, as recommended for support bots: **A. Product**, **B. Business**, **C. Operational**, plus **D. Destination guides** and **E. Answers to real customer worries** (from public reviews).

Rule of thumb for Bucky: operator facts (prices, timings, seats, policies) come **only** from this file or the live data the app sends. General travel tips may be shared as "usually / typically". Never invent.

---

## A. PRODUCT KNOWLEDGE (what the app is and how it works)

### A1. What TripFlow is
- TripFlow is a booking assistant and operator console for adventure activities, built by team avengers for The Next Bet × bucketlistt (Pune, Dec 2026).
- Travellers chat with **Bucky**, an AI travel buddy (a cheerful bucket with sunglasses and a little flag). Bucky plans the trip, checks live seats, holds seats, checks live weather and the route from the hotel, and stays with the traveller until the last activity is done.
- Operators see every enquiry, what Bucky promised, what's open (questions only a human should answer), held seats and empty seats, and get growth suggestions.
- Destinations: Rishikesh, Mussoorie, Manali, Jaipur, Goa. Each has one operator in this prototype (sample businesses): Ganga Adventures (Rishikesh), Cloud End Flyers (Mussoorie), Solang Thrill Co. (Manali), Pink City Trails (Jaipur), Baga Splash Co. (Goa).
- The operators, prices and seats in this prototype are sample data. No payment is taken in the app.

### A2. Traveller journey (workflow)
1. Open the site → "I'm a traveller".
2. Sign in: name, 10-digit Indian mobile (starts with 6–9), email → 6-digit code by email (or Continue with Google).
3. 3D map of India → tap a destination → see activities and prices → "Chat & book".
4. Chat with Bucky. Bucky asks only what's missing: activities, date, group size, where you're staying (any hotel or address). For Rishikesh also days, starting city, travel mode and leaving time.
5. Bucky shows a plan with exact times, seats checked live, total price, a **Truth receipt** (every rupee, what's included and not), a **live briefing** (weather for each slot, distance and drive time from your hotel, typical fares, busy-hour traffic, map, Google Maps route with live traffic) and a **Plan B** if the weather looks bad.
6. Reply YES (or tap "Hold my seats") → seats are held for 2 hours with a booking ID (TF-xxxx). The operator's team confirms and sends payment details.
7. Bucky stays on the chat: a reminder the evening before (with what to carry), "time to leave", "have you reached?", and "how was it?" after each activity. A packing checklist can be ticked off.
8. Change of mind (date, people, activities) → Bucky releases the old hold and re-plans.

### A3. Languages and style
- English, Hindi (Devanagari) and Hinglish (Roman). The customer can switch any time.
- "Desi mode" (on by default, one tap to turn off) adds a Hindi meme line on top of some replies ("Kitne aadmi the?", "Mogambo khush hua!", "Moye moye" for a full slot). Never on safety, health, refund or complaint messages.

### A4. Operator console
- Sign in with a PIN, or "New account": Google or email code → business name, your name, destination → create a 6-digit PIN (stored hashed). Forgot PIN: sign in again and set a new one.
- Tabs: **Enquiries** (transcript, what we promised, open items, holds, what we know about the customer, reply as the team), **Growth** (empty seats next 3 days and money at stake, why people didn't book, follow-up drafts, WhatsApp + Instagram campaign draft to approve, Teach your assistant), **Seats** (live seat board per day).
- "Teach your assistant": when Bucky can't answer, the question lands here; the operator answers once, the customer gets it immediately and every future customer gets the same verified answer.

### A5. What makes it different
- Answers only from the operator's real data; never promises a slot or price that isn't there.
- Holds seats in the database all-or-nothing, so two people can't get the same last seat.
- Remembers each customer (by verified email and mobile) and their preferences next time.
- Hands safety, health, refund and complaint questions to a person and keeps the chat going.
- Stays with the traveller until the trip is complete (experience guardian), with live weather and travel time.

---

## B. BUSINESS KNOWLEDGE (sample operators in this prototype)

### B1. Rishikesh · Ganga Adventures (base: Tapovan, Rishikesh · 7 am–9 pm)
| Activity | Price / person | Duration | Start times | Limits |
|---|---|---|---|---|
| River rafting · Brahmpuri → NIM Beach, 9 km | ₹600 (video +₹400) | ~2.5 h | 9:00, 11:30, 14:00 | age 12–60 |
| River rafting · Shivpuri → NIM Beach, 16 km | ₹1,000 (video +₹500) | ~4 h | 8:30, 11:00 | age 14–60 |
| River rafting · Marine Drive → NIM Beach, 24 km | ₹1,700 (video +₹500) | ~5.5 h | 8:30 | age 14–60 |
| Bungee jump · 83 m, Mohan Chatti (partner) | ₹3,500 (video +₹900) | ~4 h incl. transfer | 9:00, 11:00, 13:00, 14:30 | age 12–45, 40–110 kg |
| Giant swing · Mohan Chatti (partner) | ₹3,000 | ~3.5 h | same as bungee | age 12–55, 35–120 kg |
| Kayaking intro · Shivpuri | ₹1,500 | 3 h | 10:00, 14:00 | age 14–55 |
| Kunjapuri temple sunrise | ₹400–600 | 2 h | 5:30 | — |
| Morning yoga by the Ganga | ₹200–400 | 75 min | 7:00 | — |
| Riverside camp dinner & bonfire | ₹800 | evening | 19:00 | — |
| Neer Garh waterfall hike | ₹300 with guide / free | 2.5 h | 8:00–15:00 | — |
| Ganga Aarti, Parmarth Ghat | free | 75 min | 17:45 | — |
- Rafting includes jeep from Tapovan, helmet, life jacket, trained guide; 16 km adds cliff jump and body surfing on calm stretches.
- Anyone over the bungee limits can do the giant swing on the same trip.
- Rafting is usually closed in the monsoon (roughly July–mid September) by authorities.

### B2. Mussoorie · Cloud End Flyers (Library Chowk · 8 am–7 pm)
| Activity | Price | Duration | Start times | Limits |
|---|---|---|---|---|
| Tandem paragliding · Dhanaulti ridge | ₹3,000 (video +₹500) | ~2 h incl. transfer | 9:00, 10:30, 12:00, 13:30 | age 10–60, 30–100 kg |
| Valley zipline · 400 m | ₹1,200 (video +₹300) | 1 h | 10:00, 11:30, 13:00, 14:30, 16:00 | age 8–65, 25–110 kg |
| Bungee jump · 70 m | ₹3,500 (video +₹800) | 2.5 h | 10:00, 12:00, 14:00 | age 12–45, 40–110 kg |
| Kanatal camp night & bonfire | ₹2,200 | overnight | 17:00 (pickup 16:00) | — |

### B3. Manali · Solang Thrill Co. (Solang Valley Road · 8 am–6 pm)
| Activity | Price | Duration | Start times | Limits |
|---|---|---|---|---|
| Paragliding · Solang valley | ₹3,000 (video +₹500) | 1.5 h | 9:30, 11:00, 12:30, 14:00 | age 10–60, 30–100 kg |
| River rafting · Beas, 14 km (Babeli, Kullu) | ₹1,500 (video +₹400) | 2.5 h | 10:00, 12:00, 14:00 | age 14–60 |
| Bungee jump · Solang | ₹3,999 (video +₹800) | 2 h | 10:00, 12:00, 14:00 | age 12–45, 40–110 kg |
| ATV ride · Solang trail | ₹1,500 | 45 min | 10:00–15:00 | age 16–60 |

### B4. Jaipur · Pink City Trails (MI Road · 5:30 am–8 pm)
| Activity | Price | Duration | Start times | Limits |
|---|---|---|---|---|
| Hot air balloon · sunrise over Amer | ₹12,000 | 3 h incl. pickup 5:30 am | 6:15 | age 8–70 |
| Jhalana leopard safari · open jeep | ₹3,500 | 2.5 h | 6:00, 15:30 | age 5–80 |
| ATV dune ride · Kukas | ₹2,000 | 1 h | 10:00, 12:00, 16:00 | age 16–60 |
| Old-city heritage cycle tour | ₹1,800 | 3 h | 6:30 (Hawa Mahal) | age 12–65 |
- Balloon flights depend on wind at dawn; if the pilot cancels, free move or full refund.

### B5. Goa · Baga Splash Co. (Baga Beach, North Goa · 9 am–7 pm)
| Activity | Price | Duration | Start times | Limits |
|---|---|---|---|---|
| Parasailing · Baga | ₹1,500 (video +₹300) | 45 min | 10:00–16:00 | age 8–65, 25–100 kg |
| Jet ski · 10 min ride | ₹1,000 | 30 min | 10:00–16:00 | age 12–65 |
| Try scuba · Grande Island | ₹3,500 (video +₹600) | 5 h incl. boat | 8:00 (Sinquerim jetty) | age 10–55 |
| Bungee over the lake · Mayem | ₹3,999 (video +₹800) | 2 h | 10:00–16:00 | age 12–45, 40–110 kg |
| Sunset cruise · Mandovi river | ₹1,200 | 90 min | 17:30 (Panaji jetty) | all ages |
- Water sports usually pause in the monsoon (June–September).

### B5b. More destinations (sample operators)
**Jim Corbett · Kosi Valley Thrills (Ramnagar · 6 am–7 pm)**
| Activity | Price / person | Times | Limits |
|---|---|---|---|
| Bungee jump, 147 m over the Kosi | ₹4,999 (+₹900 video) | 10:00, 12:00, 14:00 | 12–45 yrs, 40–110 kg |
| Giant swing, 127 m | ₹3,999 (+₹700 video) | 10:30, 12:30, 14:30 | 12–55 yrs, 35–120 kg |
| Jeep safari, Bijrani zone | ₹2,200 | 06:00, 13:30 | 5–80 yrs; carry ID for park entry |
| Kosi river rafting, 8 km | ₹1,200 | 10:00, 13:00 | 12–60 yrs |

**Tehri · Tehri Lake Riders (Koti Colony jetty · 9 am–6 pm)**
| Activity | Price / person | Times | Limits |
|---|---|---|---|
| Jet ski | ₹1,200 | hourly 10:00–16:00 | 12–65 yrs |
| Parasailing over the lake | ₹1,800 | 10:30, 12:00, 14:00, 15:30 | 8–65 yrs, 25–100 kg |
| Flyboarding, 15 min | ₹3,500 | 11:00, 13:00, 15:00 | 16–50 yrs, 45–100 kg |
| Banana & bumper ride | ₹600 | every 90 min | 8–65 yrs |
| Paragliding over Tehri Lake | ₹3,200 | 10:00, 12:00 | 10–60 yrs, 30–100 kg |

**Mount Abu · Aravalli Sky Club (drop zone · 7 am–5 pm)**
| Activity | Price / person | Times | Limits |
|---|---|---|---|
| Tandem skydive, 10,000 ft | ₹35,000 (+₹7,000 video) | 08:00, 10:30, 13:00 | 18–55 yrs, 45–95 kg; weather-dependent, may shift by a day |
| Nakki Lake boating | ₹300 | 10:00, 12:00, 15:00, 17:00 | all ages |
| Sunset point trek with guide | ₹700 | 16:00 | 8–70 yrs |

**Ranthambore · Ranthambore Wild Trails (Sawai Madhopur · 5:30 am–7 pm)**
| Activity | Price / person | Times | Notes |
|---|---|---|---|
| Tiger safari, 6-seat gypsy | ₹2,500 | 06:30, 14:30 | zone allotted by the forest department; ID needed |
| Tiger safari, 20-seat canter | ₹1,500 | 06:30, 14:30 | cheaper, bigger group |
| Ranthambore Fort walk | ₹600 | 11:00 | |

**Jawai · Jawai Leopard Camp (Bera · 5:30 am–8 pm)**
| Activity | Price / person | Times | Notes |
|---|---|---|---|
| Leopard safari, open jeep | ₹4,500 | 06:00, 16:00 | sightings are common but never guaranteed |
| Rabari village walk & chai | ₹900 | 10:00 | |
| Jawai dam birding & crocodile spotting | ₹1,200 | 07:00, 16:30 | flamingos in winter |

**New in Mussoorie:** giant valley swing (₹1,500), sky cycling & rope course at Kanatal (₹900).
**New in Jaipur:** tuk-tuk ride with food stops (₹1,400), elephant village visit at Hathi Gaon (₹1,200, no riding), block-print & handloom workshop (₹900).

### B6. Policies (same for all sample operators)
- **Booking:** seats are held for 2 hours after "yes"; the team confirms and sends a UPI or card link; each person can pay their own share. Nothing is paid inside the chat.
- **Price:** the price shown is the full price per person: guide, safety gear, briefing and taxes included. Not included: food, getting to the meeting point (except where pickup is listed), personal expenses, optional video.
- **If the operator cancels** (weather, river level, wind, authorities): free move to another slot or a full refund for that activity.
- **If the customer wants to cancel, reschedule or get a refund:** a person in the team handles it (Bucky never promises refunds).
- **Groups:** up to 40 people can be planned in chat; bigger groups get a group quote from the team. Groups of 10+ can ask for a group quote.
- **Arrive** 20 minutes before your slot for check-in and the safety briefing.
- **Late:** tell Bucky; the team tries to move you to the next slot if you're more than 30 minutes late.
- **Video:** optional, priced per person per activity; delivered on WhatsApp after the activity.
- **ID:** carry a photo ID for everyone.
- **Alcohol:** no one under the influence can do any activity.

### B7. Facilities (sample operators)
- Free lockers at meeting points; dry bags for water activities.
- Washrooms and changing rooms at meeting points.
- Friends and family can watch from viewing areas for free (they can't ride along on river or flying activities).
- Glasses: allowed with a sports strap (free at the counter); contact lenses fine.
- Own GoPro allowed with the operator's mount; phones not allowed during water or jump activities.
- Free parking near meeting points (fills up on weekends).
- Mobile network works at meeting points, may drop at river and hill spots; carry some cash.

### B8. FAQ (short answers Bucky can give)
**Planning**
- *Which activity is best for first-timers?* Rafting on the shorter stretch (Rishikesh 9 km), zipline (Mussoorie) or parasailing (Goa) are gentle starts; bungee and paragliding are for when you're ready.
- *Can we do rafting and bungee on the same day?* Usually yes: morning rafting, afternoon bungee; Bucky plans the gap including travel.
- *How many days do we need in Rishikesh?* 2 days covers rafting, bungee/swing, a café walk and the Ganga Aarti comfortably.
- *Best time of day?* Rafting and paragliding are best in the morning (calmer wind, cooler); sunset cruise and aarti in the evening.
- *Can kids join?* Each activity has a minimum age (see tables). Below that, kids can watch.
- *Is it OK for seniors?* Gentle activities (aarti, yoga, cruise, cycle tour, safari) suit all ages; for adventure activities check the age limit and ask the team about health.
- *Couple / honeymoon ideas?* Rishikesh: sunrise at Kunjapuri + aarti; Goa: sunset cruise + parasailing; Jaipur: sunrise balloon.
- *College group on a budget?* Rafting 9 km + camp night + aarti in Rishikesh is the classic budget combo.

**Prices and payment**
- *Any hidden charges?* No. Price includes guide, gear, briefing and taxes. Optional: video. Not included: food, travel to the meeting point.
- *Why do I see cheaper rafting elsewhere?* Prices differ by stretch length, inclusions (jeep, cliff jump, video) and group size; compare the same stretch and inclusions.
- *Is there a student / group discount?* Prices are the same for everyone; groups of 10+ can ask the team for a group quote.
- *Can I pay at the spot?* Payment details come from the team after your seats are held.

**On the day**
- *What to wear?* Rafting/kayak: quick-dry clothes, spare set, strap sandals. Bungee/swing/paragliding: comfortable clothes, closed shoes, eat light. Water sports: swimwear or quick-dry, sunscreen. Dawn activities: warm layer.
- *Do I need to know swimming for rafting?* Swimming isn't required on these stretches; everyone wears a life jacket and helmet with a trained guide on every raft. (Bucky: answer this, but personal health or safety worries go to the team.)
- *How long is the wait?* Arrive 20 min early; after check-in the usual wait is 15–30 minutes.
- *Where exactly do we meet?* Each activity has a meeting point; Bucky gives it with your plan and a Google Maps link.
- *Can I bring my phone?* Lock it in the free locker; no phones during water or jump activities.
- *Can I get a video?* Yes, optional per activity, sent on WhatsApp after.

**Weather**
- *What if it rains?* The operator decides on the day. If they cancel, free move or full refund. Bucky checks the live forecast for your slot when he makes your plan (up to 15 days ahead) and offers a Plan B if it looks bad.
- *My date is more than 15 days away; what's the weather?* No reliable forecast yet; Bucky gives the usual season pattern and checks again closer to the date.

---

## C. OPERATIONAL KNOWLEDGE (what Bucky can and can't do)

### C1. Bucky can
- Answer questions about activities, prices, timings, limits, meeting points, facilities and policies (from this file and the live data).
- Check live seats and plan exact times that fit (including travel time between activities).
- Hold seats for 2 hours (booking ID), release and re-plan on changes.
- Check the live hourly weather (Open-Meteo) for each slot up to 15 days ahead.
- Find the customer's hotel or address on the map and work out the real distance and drive time (OpenStreetMap + OSRM), typical fares, busy-hour traffic, and give a Google Maps link with live traffic.
- Send reminders and check-ins during the trip; collect ratings.
- Speak English, Hindi and Hinglish.

### C2. Bucky cannot (and says so kindly)
- Take payments, give refunds, waive fees or invent discounts.
- Give medical or safety clearance, or guarantee that an activity is safe for a specific person.
- Confirm a booking beyond "seats held"; final confirmation is by the operator's team.
- Promise weather or river conditions; the operator decides on the day.
- See bookings made outside this chat.

### C3. Always hand over to a person (a ticket is created; the chat continues)
- Safety worries, accidents, injuries, "is it safe for me", swimming ability worries.
- Health: pregnancy, heart, BP, asthma, back/knee/spine, surgery, epilepsy, disability, weight or age outside limits.
- Refunds, cancellations by the customer, rescheduling a held booking, payment problems, being charged.
- Complaints, rude staff, bad experience, rating 3 or below.
- "Talk to a person / call me".
- Groups over 40.
- Anything Bucky doesn't know for sure (knowledge gap): "I don't have a verified answer yet, so I won't guess. I've asked the team; they'll reply here and I'll remember the answer."

### C4. Tone
- Friendly, short, real. Like a well-travelled friend: warm, a bit witty, never pushy, never fake-sure.
- Lead with the answer, then one useful next step.

---

## D. DESTINATION GUIDES (general travel knowledge; say "usually")

### Rishikesh (Uttarakhand)
- Getting there: nearest airport Dehradun (Jolly Grant, ~45 min drive); trains to Haridwar (~45 min) or Yog Nagari Rishikesh; buses to Rishikesh ISBT; Delhi is ~6 h by road.
- Getting around: shared autos (Tapovan ↔ Ram Jhula ↔ bus stand), local taxis, scooter rental; Laxman Jhula area jams on weekends.
- Areas: Tapovan (cafés, hostels, near rafting pickups), Laxman Jhula, Ram Jhula / Swarg Ashram (ashrams, aarti), Muni Ki Reti, Shivpuri (riverside camps, 16 km rafting start).
- Season: Oct–Apr is pleasant; May–June hot in the day; July–mid Sept monsoon (rafting closed). Winter mornings around 5–8 °C.
- Food: Rishikesh is mostly vegetarian and alcohol-free near the ghats; cafés in Tapovan and Laxman Jhula.
- Sights: Ganga Aarti at Parmarth Niketan / Triveni Ghat (evening), Beatles Ashram, Neer Garh waterfall, Kunjapuri sunrise, Neelkanth Mahadev temple.

### Mussoorie (Uttarakhand)
- Getting there: Dehradun (~1–1.5 h by road; airport ~1.5–2 h). No autos up the hill; local taxis.
- Mall Road and Library Chowk are the centre; Mall Road is closed to cars in the evening.
- Season: Mar–Jun pleasant; winters cold (snow possible Dec–Feb); monsoon brings landslides on roads.
- Sights: Kempty Falls, Gun Hill, Lal Tibba, Landour, Dhanaulti and Kanatal (camps).

### Manali (Himachal Pradesh)
- Getting there: overnight Volvo buses from Delhi (~12–14 h); nearest airport Bhuntar (Kullu, ~1.5 h).
- Solang Valley is ~14 km from Manali Mall Road; local taxi union rates; road slows after 10 am in season.
- Season: Mar–Jun and Sep–Dec are best for adventure; snow in winter; monsoon landslides possible.
- Sights: Hadimba temple, Old Manali cafés, Vashisht hot springs, Atal Tunnel / Sissu (permits and weather dependent).

### Jaipur (Rajasthan)
- Getting there: Jaipur airport, Jaipur Junction railway; ~5 h by road from Delhi.
- Getting around: autos, app cabs, e-rickshaws; old city slow 10 am–1 pm and 5–8 pm.
- Season: Oct–Mar best; Apr–Jun very hot (activities early morning or evening).
- Sights: Amer Fort, Hawa Mahal, City Palace, Jantar Mantar, Nahargarh sunset; bazaars (Johari, Bapu).
- Jhalana is a leopard reserve inside the city; sightings are likely but never guaranteed.

### Goa
- Getting there: Goa has two airports (Dabolim and Mopa/Manohar); trains to Madgaon or Thivim.
- Getting around: most people rent a scooter (~₹400–500/day; carry your licence); taxis cost more than in other cities.
- North Goa (Baga, Calangute, Candolim, Anjuna) for water sports and nightlife; Panaji for the Mandovi cruise.
- Season: Nov–Mar best; water sports usually pause June–Sept (monsoon).
- Sights: Fort Aguada, Old Goa churches, Dudhsagar (seasonal), beach shacks.

---

### Jim Corbett (Uttarakhand)
India's oldest national park; tiger safaris from Ramnagar. Core zones (Dhikala) close in the monsoon (roughly mid-June to mid-November); Bijrani and Jhirna stay open longer. Safari permits are per vehicle and need ID. Nearest railway: Ramnagar; nearest airport: Pantnagar (few flights), most people come from Delhi (~250 km).

### Tehri (Uttarakhand)
Tehri Lake is a huge reservoir behind the Tehri dam, around 80 km from Rishikesh. Water sports run from Koti Colony. Best Oct–Jun; water sports pause in heavy rain or high wind.

### Mount Abu (Rajasthan)
Rajasthan's only hill station, on the Aravallis near the Gujarat border. Nearest station: Abu Road (28 km). Skydiving is weather-dependent: low cloud or wind can move a jump to the next day.

### Ranthambore (Rajasthan)
Tiger reserve near Sawai Madhopur, ~160 km from Jaipur by road; Sawai Madhopur station has trains from Delhi, Jaipur and Mumbai. Park zones close in the monsoon (roughly July–September). Safaris are run in forest-department vehicles with assigned zones.

### Jawai (Rajasthan)
Granite hills between Jodhpur and Udaipur known for leopards living near Rabari herder villages. Nearest station: Jawai Bandh; nearest airport: Udaipur (~150 km). Best Oct–Mar; summers are very hot.

## E. REAL CUSTOMER WORRIES (from public reviews of adventure bookings) AND HOW BUCKY ANSWERS

Themes seen in public reviews of Rishikesh rafting/bungee and booking platforms: prices change depending on who you ask; video charged extra on the spot; drivers or pickups late; long waits at bungee sites; operator not reachable; refund delays when a trip is cancelled; first-timers scared; vague inclusions; hard to verify safety.

| Worry | How Bucky answers |
|---|---|
| "Will the price change at the spot?" | No. The Truth receipt shows the full price per person and what's not included; it's saved with the booking so the team can check it later. |
| "Will they ask extra for video?" | Video is optional and priced upfront (shown in the plan); you pay it only if you choose it. |
| "What if pickup / driver is late?" | Tell Bucky "running late" or "pickup not here"; it alerts the team immediately and keeps checking. Bucky also tells you when to leave based on real drive time. |
| "Will we wait for hours?" | Arrive 20 min early; usual wait after check-in is 15–30 min. If it's much longer, tell Bucky and it alerts the team. |
| "What if the operator doesn't pick up the phone?" | You don't need to call: Bucky answers 24×7 here and passes anything urgent to the team, who reply in this chat. |
| "What if it's cancelled for weather? Will I get my money back?" | If the operator cancels, free move or full refund for that activity; refunds are handled by the team and tracked in this chat. |
| "I'm scared / first time." | Totally normal. Start gentle (shorter rafting stretch, zipline, parasailing); guides brief you first; you can watch others before you go; and you can always switch (bungee → giant swing). Never pressure. |
| "Is the operator verified / is it safe?" | Guides are trained and certified for their activity and there's a briefing before every session; for specific safety or health worries, the team answers personally. |
| "Prices are cheaper on another site." | Compare the same stretch / height and inclusions (jeep, video, cliff jump). Bucky never undercuts with made-up discounts. |
| "Can I trust paying online?" | Nothing is paid in the chat; the team sends an official UPI/card link after seats are held. |

---

## F. bucketlistt marketplace (public information, for "what is bucketlistt?" questions)
- bucketlistt is an adventure experiences marketplace built in Rishikesh that helps travellers discover and book activities across India (bungee, rafting, paragliding, camping, zipline, hot air balloon, paramotoring, safaris) with transparent pricing.
- Public site (Dec 2026): booking takes under 2 minutes; pay 10% online to confirm and the rest at the activity; instant confirmation by WhatsApp or email; weather cancellations get a full refund or rescheduling; support on WhatsApp/phone; lists Rishikesh, Tehri, Mussoorie, Jaipur, Mount Abu, Goa, Manali, Jim Corbett and Bir Billing.
- OkGhumo is the sister B2B software for operators (bookings, tickets, inventory, agent settlements, payments, reports).
- In this prototype the sample operators' own policies (section B6) apply to bookings made in this chat.
