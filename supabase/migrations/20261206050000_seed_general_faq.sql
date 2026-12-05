-- Seed the knowledge base with the general FAQ from knowledge/bucky-knowledge-base.md (B8)
-- Added once for every destination, so Bucky can answer them even when the AI is offline
insert into kb (place, question, answer)
select o.place, v.question, v.answer from operators o join (values
(null,'Which activity is best for first-timers?','Rafting on the shorter stretch (Rishikesh 9 km), zipline (Mussoorie) or parasailing (Goa) are gentle starts; bungee and paragliding are for when you''re ready.'),
('rishikesh','Can we do rafting and bungee on the same day?','Usually yes: morning rafting, afternoon bungee; Bucky plans the gap including travel.'),
('rishikesh','How many days do we need in Rishikesh?','2 days covers rafting, bungee/swing, a café walk and the Ganga Aarti comfortably.'),
(null,'Best time of day?','Rafting and paragliding are best in the morning (calmer wind, cooler); sunset cruise and aarti in the evening.'),
(null,'Can kids join?','Each activity has a minimum age (shown on each activity card). Below that, kids can watch.'),
(null,'Is it OK for seniors?','Gentle activities (aarti, yoga, cruise, cycle tour, safari) suit all ages; for adventure activities check the age limit and ask the team about health.'),
(null,'Couple / honeymoon ideas?','Rishikesh: sunrise at Kunjapuri + aarti; Goa: sunset cruise + parasailing; Jaipur: sunrise balloon.'),
('rishikesh','College group on a budget?','Rafting 9 km + camp night + aarti in Rishikesh is the classic budget combo.'),
(null,'Any hidden charges?','No. Price includes guide, gear, briefing and taxes. Optional: video. Not included: food, travel to the meeting point.'),
('rishikesh','Why do I see cheaper rafting elsewhere?','Prices differ by stretch length, inclusions (jeep, cliff jump, video) and group size; compare the same stretch and inclusions.'),
(null,'Is there a student / group discount?','Prices are the same for everyone; groups of 10+ can ask the team for a group quote.'),
(null,'Can I pay at the spot?','Payment details come from the team after your seats are held.'),
(null,'What to wear?','Rafting/kayak: quick-dry clothes, spare set, strap sandals. Bungee/swing/paragliding: comfortable clothes, closed shoes, eat light. Water sports: swimwear or quick-dry, sunscreen. Dawn activities: warm layer.'),
('rishikesh','Do I need to know swimming for rafting?','Swimming isn''t required on these stretches; everyone wears a life jacket and helmet with a trained guide on every raft.'),
(null,'How long is the wait?','Arrive 20 min early; after check-in the usual wait is 15–30 minutes.'),
(null,'Where exactly do we meet?','Each activity has a meeting point; Bucky gives it with your plan and a Google Maps link.'),
(null,'Can I bring my phone?','Lock it in the free locker; no phones during water or jump activities.'),
(null,'Can I get a video?','Yes, optional per activity, sent on WhatsApp after.'),
(null,'What if it rains?','The operator decides on the day. If they cancel, free move or full refund. Bucky checks the live forecast for your slot when he makes your plan (up to 15 days ahead) and offers a Plan B if it looks bad.'),
(null,'My date is more than 15 days away; what''s the weather?','No reliable forecast yet; Bucky gives the usual season pattern and checks again closer to the date.')
) as v(only_place, question, answer) on v.only_place is null or v.only_place = o.place
where not exists (select 1 from kb k where k.place = o.place and k.question = v.question);
