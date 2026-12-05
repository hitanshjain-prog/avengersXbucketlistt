-- Seats for the sample operator (Ganga Adventures, Rishikesh): every day from 5 Dec 2026 to 10 Jan 2027.
-- Run once after the migrations. Safe to re-run: existing slots are left alone.
insert into slots (activity, day, time, capacity)
select a.activity, d::date, a.time, a.capacity
from generate_series('2026-12-05'::date, '2027-01-10'::date, interval '1 day') d
cross join (values
  ('raft9',  '09:00', 16), ('raft9',  '11:30', 16), ('raft9',  '14:00', 16),
  ('raft16', '08:30', 16), ('raft16', '11:00', 16),
  ('raft24', '08:30', 16),
  ('bungee', '09:00', 12), ('bungee', '11:00', 12), ('bungee', '13:00', 12), ('bungee', '14:30', 12),
  ('swing',  '09:00', 10), ('swing',  '11:00', 10), ('swing',  '13:00', 10), ('swing',  '14:30', 10),
  ('kayak',  '10:00', 6),  ('kayak',  '14:00', 6),
  ('kunja',  '05:30', 12), ('yoga',   '07:00', 20), ('camp',   '19:00', 40)
) as a(activity, time, capacity)
on conflict (activity, day, time) do nothing;

-- Saturday 12 Dec is deliberately busy, so the assistant has to find other options
update slots set held = least(capacity, held + v.n)
from (values ('raft16','08:30',11), ('raft16','11:00',16), ('bungee','09:00',12), ('kayak','10:00',6), ('camp','19:00',34)) v(activity, time, n)
where slots.day = '2026-12-12' and slots.activity = v.activity and slots.time = v.time and slots.held = 0;
