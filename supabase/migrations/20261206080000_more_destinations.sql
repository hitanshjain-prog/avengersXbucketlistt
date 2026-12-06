-- Five more destinations from bucketlistt's list (Jim Corbett, Tehri, Mount Abu, Ranthambore, Jawai)
-- plus new activities in Mussoorie and Jaipur. Operators are made-up sample businesses with random PINs.
insert into operators (place, name, pin) values
  ('jimcorbett', 'Kosi Valley Thrills', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('tehri', 'Tehri Lake Riders', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('mountabu', 'Aravalli Sky Club', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('ranthambore', 'Ranthambore Wild Trails', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('jawai', 'Jawai Leopard Camp', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0'))
on conflict (place) do nothing;

insert into slots (activity, day, time, capacity, place)
select a.activity, d::date, a.time, a.capacity, a.place
from generate_series(current_date, '2027-01-31'::date, interval '1 day') d
cross join (values
  ('mus_swing','10:00',10,'mussoorie'),
  ('mus_swing','11:30',10,'mussoorie'),
  ('mus_swing','13:00',10,'mussoorie'),
  ('mus_swing','14:30',10,'mussoorie'),
  ('mus_swing','16:00',10,'mussoorie'),
  ('mus_skycycle','10:00',12,'mussoorie'),
  ('mus_skycycle','12:00',12,'mussoorie'),
  ('mus_skycycle','14:00',12,'mussoorie'),
  ('mus_skycycle','16:00',12,'mussoorie'),
  ('jai_tuktuk','09:00',9,'jaipur'),
  ('jai_tuktuk','17:00',9,'jaipur'),
  ('jai_elephant','09:30',16,'jaipur'),
  ('jai_elephant','15:00',16,'jaipur'),
  ('jai_handloom','11:00',14,'jaipur'),
  ('jai_handloom','15:00',14,'jaipur'),
  ('cor_bungee','10:00',10,'jimcorbett'),
  ('cor_bungee','12:00',10,'jimcorbett'),
  ('cor_bungee','14:00',10,'jimcorbett'),
  ('cor_swing','10:30',10,'jimcorbett'),
  ('cor_swing','12:30',10,'jimcorbett'),
  ('cor_swing','14:30',10,'jimcorbett'),
  ('cor_safari','06:00',12,'jimcorbett'),
  ('cor_safari','13:30',12,'jimcorbett'),
  ('cor_raft','10:00',16,'jimcorbett'),
  ('cor_raft','13:00',16,'jimcorbett'),
  ('teh_jetski','10:00',8,'tehri'),
  ('teh_jetski','11:00',8,'tehri'),
  ('teh_jetski','12:00',8,'tehri'),
  ('teh_jetski','14:00',8,'tehri'),
  ('teh_jetski','15:00',8,'tehri'),
  ('teh_jetski','16:00',8,'tehri'),
  ('teh_parasail','10:30',10,'tehri'),
  ('teh_parasail','12:00',10,'tehri'),
  ('teh_parasail','14:00',10,'tehri'),
  ('teh_parasail','15:30',10,'tehri'),
  ('teh_flyboard','11:00',4,'tehri'),
  ('teh_flyboard','13:00',4,'tehri'),
  ('teh_flyboard','15:00',4,'tehri'),
  ('teh_banana','10:00',12,'tehri'),
  ('teh_banana','11:30',12,'tehri'),
  ('teh_banana','13:00',12,'tehri'),
  ('teh_banana','14:30',12,'tehri'),
  ('teh_banana','16:00',12,'tehri'),
  ('teh_para','10:00',6,'tehri'),
  ('teh_para','12:00',6,'tehri'),
  ('abu_skydive','08:00',4,'mountabu'),
  ('abu_skydive','10:30',4,'mountabu'),
  ('abu_skydive','13:00',4,'mountabu'),
  ('abu_boating','10:00',20,'mountabu'),
  ('abu_boating','12:00',20,'mountabu'),
  ('abu_boating','15:00',20,'mountabu'),
  ('abu_boating','17:00',20,'mountabu'),
  ('abu_trek','16:00',15,'mountabu'),
  ('ran_gypsy','06:30',12,'ranthambore'),
  ('ran_gypsy','14:30',12,'ranthambore'),
  ('ran_canter','06:30',40,'ranthambore'),
  ('ran_canter','14:30',40,'ranthambore'),
  ('ran_fort','11:00',20,'ranthambore'),
  ('jaw_safari','06:00',12,'jawai'),
  ('jaw_safari','16:00',12,'jawai'),
  ('jaw_village','10:00',15,'jawai'),
  ('jaw_dam','07:00',12,'jawai'),
  ('jaw_dam','16:30',12,'jawai')
) as a(activity, time, capacity, place)
on conflict do nothing;

-- General FAQ answers for the new operators too (same rows the other places got)
insert into kb (place, question, answer)
select o.place, k.question, k.answer from operators o
join (select distinct question, answer from kb where place = 'goa') k on true
where o.place in ('jimcorbett','tehri','mountabu','ranthambore','jawai')
  and not exists (select 1 from kb x where x.place = o.place and x.question = k.question);
