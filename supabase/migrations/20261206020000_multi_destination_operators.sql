-- Five destinations, one made-up operator each. Every chat and every seat belongs to one destination,
-- and each operator sees only their own. New operators get random 6-digit PINs:
--   select place, name, pin from operators;   (run in the SQL editor to see them)
create table if not exists operators (
  place text primary key,
  name text not null,
  pin text not null,
  created_at timestamptz not null default now()
);
alter table operators enable row level security;
create table if not exists op_failed_logins (id bigint generated always as identity primary key, at timestamptz not null default now());
alter table op_failed_logins enable row level security;

insert into operators (place, name, pin) values
  ('rishikesh', 'Ganga Adventures', (select value from settings where key = 'operator_pin')),
  ('mussoorie', 'Cloud End Flyers', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('manali', 'Solang Thrill Co.', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('jaipur', 'Pink City Trails', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0')),
  ('goa', 'Baga Splash Co.', lpad((floor(random() * 900000) + 100000)::int::text, 6, '0'))
on conflict (place) do nothing;

alter table conversations add column if not exists place text not null default 'rishikesh';
alter table slots add column if not exists place text not null default 'rishikesh';
create index if not exists conversations_place_idx on conversations (place, updated_at desc);

-- Seats for the four new destinations, 5 Dec 2026 – 10 Jan 2027
insert into slots (activity, day, time, capacity, place)
select a.activity, d::date, a.time, a.capacity, a.place
from generate_series('2026-12-05'::date, '2027-01-10'::date, interval '1 day') d
cross join (values
  ('mus_para','09:00',6,'mussoorie'),('mus_para','10:30',6,'mussoorie'),('mus_para','12:00',6,'mussoorie'),('mus_para','13:30',6,'mussoorie'),
  ('mus_zip','10:00',12,'mussoorie'),('mus_zip','11:30',12,'mussoorie'),('mus_zip','13:00',12,'mussoorie'),('mus_zip','14:30',12,'mussoorie'),('mus_zip','16:00',12,'mussoorie'),
  ('mus_bungee','10:00',10,'mussoorie'),('mus_bungee','12:00',10,'mussoorie'),('mus_bungee','14:00',10,'mussoorie'),
  ('mus_camp','17:00',30,'mussoorie'),
  ('man_para','09:30',8,'manali'),('man_para','11:00',8,'manali'),('man_para','12:30',8,'manali'),('man_para','14:00',8,'manali'),
  ('man_raft','10:00',16,'manali'),('man_raft','12:00',16,'manali'),('man_raft','14:00',16,'manali'),
  ('man_bungee','10:00',10,'manali'),('man_bungee','12:00',10,'manali'),('man_bungee','14:00',10,'manali'),
  ('man_atv','10:00',8,'manali'),('man_atv','11:00',8,'manali'),('man_atv','12:00',8,'manali'),('man_atv','14:00',8,'manali'),('man_atv','15:00',8,'manali'),
  ('jai_balloon','06:15',8,'jaipur'),
  ('jai_safari','06:00',12,'jaipur'),('jai_safari','15:30',12,'jaipur'),
  ('jai_atv','10:00',8,'jaipur'),('jai_atv','12:00',8,'jaipur'),('jai_atv','16:00',8,'jaipur'),
  ('jai_cycle','06:30',12,'jaipur'),
  ('goa_para','10:00',12,'goa'),('goa_para','11:30',12,'goa'),('goa_para','13:00',12,'goa'),('goa_para','14:30',12,'goa'),('goa_para','16:00',12,'goa'),
  ('goa_jetski','10:00',10,'goa'),('goa_jetski','11:00',10,'goa'),('goa_jetski','12:00',10,'goa'),('goa_jetski','14:00',10,'goa'),('goa_jetski','15:00',10,'goa'),('goa_jetski','16:00',10,'goa'),
  ('goa_scuba','08:00',12,'goa'),
  ('goa_bungee','10:00',10,'goa'),('goa_bungee','12:00',10,'goa'),('goa_bungee','14:00',10,'goa'),('goa_bungee','16:00',10,'goa'),
  ('goa_cruise','17:30',40,'goa')
) as a(activity, time, capacity, place)
on conflict (activity, day, time) do nothing;
-- a few busy slots so "full" shows up in demos
update slots set held = capacity where day = '2026-12-12' and activity in ('mus_para','goa_scuba','jai_balloon');
update slots set held = 7 where day = '2026-12-12' and activity = 'man_para' and time = '11:00';

-- Start or resume the chat for one destination
drop function if exists public.tf_start_verified(text, text);
create function public.tf_start_verified(p_phone text, p_name text, p_place text default 'rishikesh')
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_email text := lower(nullif(auth.jwt() ->> 'email', '')); v_res jsonb; v_cur text; v_digits text; c_id uuid; v conversations; msgs jsonb;
begin
  if auth.uid() is null or v_email is null then raise exception 'Please verify your email first.'; end if;
  if not exists (select 1 from operators where place = p_place) then raise exception 'Unknown destination'; end if;
  v_digits := right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 10);
  select email into v_cur from customers where phone = v_digits;
  if v_cur is not null and v_cur <> v_email then
    raise exception 'This mobile number is already linked to another email. Use that email, or a different number.';
  end if;
  v_res := tf_start(p_phone, p_name);
  c_id := (v_res->'customer'->>'id')::uuid;
  update customers set email = v_email, email_verified_at = now(), user_id = auth.uid() where id = c_id;
  select * into v from conversations where customer_id = c_id and place = p_place and status <> 'closed' order by updated_at desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.who, 'text', m.text, 'at', m.at) order by m.id), '[]') into msgs
    from (select * from messages where conversation_id = v.id order by id desc limit 60) m;
  return jsonb_set(jsonb_set(v_res, '{conversation}', case when v.id is null then 'null'::jsonb else to_jsonb(v) end), '{messages}', msgs);
end $$;
revoke all on function public.tf_start_verified(text, text, text) from public, anon;
grant execute on function public.tf_start_verified(text, text, text) to authenticated;

-- New chat for one destination; closes only the customer's older chat for that same destination
drop function if exists public.tf_new_conversation(uuid, jsonb, text);
create function public.tf_new_conversation(p_customer uuid, p_state jsonb, p_lang text, p_place text default 'rishikesh') returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null or not exists (select 1 from customers where id = p_customer and user_id = auth.uid()) then
    raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from operators where place = p_place) then raise exception 'Unknown destination'; end if;
  update conversations set status = 'closed' where customer_id = p_customer and place = p_place and status <> 'closed';
  insert into conversations (customer_id, state, lang, place) values (p_customer, p_state, left(coalesce(p_lang, 'en'), 4), p_place) returning id into cid;
  return cid;
end $$;
revoke all on function public.tf_new_conversation(uuid, jsonb, text, text) from public, anon;
grant execute on function public.tf_new_conversation(uuid, jsonb, text, text) to authenticated;

-- Operator sign-in: PIN → their destination. 20 wrong PINs in 10 minutes locks sign-in for a while.
create or replace function public.tf_op_place(p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare pl text;
begin
  if (select count(*) from op_failed_logins where at > now() - interval '10 minutes') >= 20 then
    raise exception 'Too many wrong PINs. Try again in a few minutes.'; end if;
  select place into pl from operators where pin = p_pin;
  if pl is null then insert into op_failed_logins default values; raise exception 'Wrong PIN'; end if;
  return pl;
end $$;

create or replace function public.tf_op_me(p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  return (select jsonb_build_object('place', place, 'name', name) from operators where place = pl);
end $$;

create or replace function public.tf_op_overview(p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin); out jsonb;
begin
  perform tf_cleanup();
  select jsonb_build_object(
    'operator', (select jsonb_build_object('place', place, 'name', name) from operators where place = pl),
    'conversations', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id', v.id, 'status', v.status, 'lang', v.lang, 'updated_at', v.updated_at, 'created_at', v.created_at,
        'name', c.name, 'phone', c.phone, 'returning', (select count(*) from conversations w where w.customer_id = c.id and w.place = pl) > 1,
        'last', (select jsonb_build_object('who', who, 'text', left(text, 140), 'at', at) from messages where conversation_id = v.id order by id desc limit 1),
        'open_tickets', (select count(*) from tickets t where t.conversation_id = v.id and t.status = 'open'),
        'hold', (select jsonb_build_object('id', id, 'total', total, 'expires_at', expires_at, 'status', status) from holds where conversation_id = v.id order by created_at desc limit 1)
      ) x from conversations v join customers c on c.id = v.customer_id where v.place = pl order by v.updated_at desc limit 100) q), '[]'),
    'tickets_open', (select count(*) from tickets t join conversations v on v.id = t.conversation_id where v.place = pl and t.status = 'open'),
    'holds_active', (select count(*) from holds h join conversations v on v.id = h.conversation_id where v.place = pl and h.status = 'held'),
    'held_value', (select coalesce(sum(h.total), 0) from holds h join conversations v on v.id = h.conversation_id where v.place = pl and h.status = 'held')
  ) into out;
  return out;
end $$;

create or replace function public.tf_op_conversation(p_pin text, p_conv uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  if not exists (select 1 from conversations where id = p_conv and place = pl) then raise exception 'Not your enquiry'; end if;
  return (select jsonb_build_object(
    'conversation', to_jsonb(v), 'customer', to_jsonb(c) - 'user_id',
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'who', who, 'text', text, 'at', at) order by id) from messages where conversation_id = v.id), '[]'),
    'promises', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'text', text, 'at', at) order by id) from promises where conversation_id = v.id), '[]'),
    'tickets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'reason', reason, 'question', question, 'status', status, 'at', at) order by id desc) from tickets where conversation_id = v.id), '[]'),
    'holds', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'items', items, 'total', total, 'status', status, 'expires_at', expires_at, 'created_at', created_at) order by created_at desc) from holds where conversation_id = v.id), '[]'),
    'history', (select count(*) from conversations w where w.customer_id = c.id and w.place = pl)
  ) from conversations v join customers c on c.id = v.customer_id where v.id = p_conv);
end $$;

create or replace function public.tf_op_reply(p_pin text, p_conv uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  if not exists (select 1 from conversations where id = p_conv and place = pl) then raise exception 'Not your enquiry'; end if;
  if length(coalesce(trim(p_text), '')) = 0 then return; end if;
  insert into messages (conversation_id, who, text) values (p_conv, 'human', left(p_text, 2000));
  insert into promises (conversation_id, kind, text) values (p_conv, 'staff', left(p_text, 1000));
  update conversations set updated_at = now() where id = p_conv;
end $$;

create or replace function public.tf_op_resolve(p_pin text, p_ticket bigint) returns void
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  update tickets t set status = 'resolved', resolved_at = now() from conversations v
   where t.id = p_ticket and v.id = t.conversation_id and v.place = pl;
end $$;

create or replace function public.tf_op_confirm(p_pin text, p_hold text) returns void
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  update holds h set status = 'confirmed', expires_at = now() + interval '30 days' from conversations v
   where h.id = p_hold and h.status = 'held' and v.id = h.conversation_id and v.place = pl;
end $$;

create or replace function public.tf_op_slots(p_pin text, p_from date, p_to date) returns table (activity text, day date, slot text, capacity int, held int)
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  perform tf_cleanup();
  return query select s.activity, s.day, s.time, s.capacity, s.held from slots s
   where s.place = pl and s.day between p_from and least(p_to, p_from + 40) order by s.day, s.activity, s.time;
end $$;

revoke all on function public.tf_op_place(text) from public, anon, authenticated;
revoke all on function public.tf_op_me(text), public.tf_op_overview(text), public.tf_op_conversation(text, uuid), public.tf_op_reply(text, uuid, text),
  public.tf_op_resolve(text, bigint), public.tf_op_confirm(text, text), public.tf_op_slots(text, date, date) from public;
grant execute on function public.tf_op_me(text), public.tf_op_overview(text), public.tf_op_conversation(text, uuid), public.tf_op_reply(text, uuid, text),
  public.tf_op_resolve(text, bigint), public.tf_op_confirm(text, text), public.tf_op_slots(text, date, date) to anon, authenticated;
