-- Every read and write from the browser goes through these SECURITY DEFINER functions.

-- Expired holds give their seats back
create or replace function tf_cleanup() returns void language plpgsql security definer set search_path = public as $$
declare h record; it jsonb;
begin
  for h in select * from holds where status = 'held' and expires_at < now() for update loop
    for it in select * from jsonb_array_elements(h.items) loop
      update slots set held = greatest(0, held - (it->>'seats')::int)
       where activity = it->>'activity' and day = (it->>'day')::date and slots.time = it->>'time';
    end loop;
    update holds set status = 'expired' where id = h.id;
  end loop;
end $$;

create or replace function tf_start(p_phone text, p_name text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c customers; v conversations; msgs jsonb;
begin
  p_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  if length(p_phone) < 6 or length(p_phone) > 16 then raise exception 'Enter a phone number'; end if;
  insert into customers (phone, name) values (p_phone, nullif(trim(left(coalesce(p_name, ''), 60)), ''))
    on conflict (phone) do update set name = coalesce(nullif(trim(left(coalesce(excluded.name, ''), 60)), ''), customers.name), updated_at = now()
    returning * into c;
  select * into v from conversations where customer_id = c.id and status <> 'closed' order by updated_at desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.who, 'text', m.text, 'at', m.at) order by m.id), '[]') into msgs
    from (select * from messages where conversation_id = v.id order by id desc limit 60) m;
  return jsonb_build_object('customer', to_jsonb(c), 'conversation', case when v.id is null then null else to_jsonb(v) end, 'messages', msgs);
end $$;

create or replace function tf_new_conversation(p_customer uuid, p_state jsonb, p_lang text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not exists (select 1 from customers where id = p_customer) then raise exception 'No such customer'; end if;
  update conversations set status = 'closed' where customer_id = p_customer and status <> 'closed';
  insert into conversations (customer_id, state, lang) values (p_customer, p_state, left(coalesce(p_lang, 'en'), 4)) returning id into cid;
  return cid;
end $$;

create or replace function tf_save(p_conv uuid, p_state jsonb, p_status text, p_lang text, p_profile jsonb,
  p_messages jsonb, p_promises jsonb, p_tickets jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v conversations; m jsonb; last_id bigint := 0;
begin
  select * into v from conversations where id = p_conv; if v.id is null then raise exception 'No such conversation'; end if;
  if jsonb_array_length(coalesce(p_messages, '[]')) > 20 or jsonb_array_length(coalesce(p_promises, '[]')) > 20 or jsonb_array_length(coalesce(p_tickets, '[]')) > 5 then raise exception 'Too much at once'; end if;
  if pg_column_size(p_state) > 200000 then raise exception 'State too large'; end if;
  update conversations set state = p_state, lang = left(coalesce(p_lang, lang), 4), updated_at = now(),
    status = case when p_status in ('open','booked','human') then p_status else status end where id = p_conv;
  if p_profile is not null then
    update customers set profile = p_profile, name = coalesce(nullif(left(p_profile->>'name', 60), ''), name), updated_at = now() where id = v.customer_id;
  end if;
  for m in select * from jsonb_array_elements(coalesce(p_messages, '[]')) loop
    if (m->>'who') in ('customer','ai','system') and length(coalesce(m->>'text', '')) between 1 and 4000 then
      insert into messages (conversation_id, who, text) values (p_conv, m->>'who', m->>'text') returning id into last_id;
    end if;
  end loop;
  for m in select * from jsonb_array_elements(coalesce(p_promises, '[]')) loop
    insert into promises (conversation_id, kind, text) values (p_conv, left(m->>'kind', 20), left(m->>'text', 1000));
  end loop;
  for m in select * from jsonb_array_elements(coalesce(p_tickets, '[]')) loop
    insert into tickets (conversation_id, customer_id, reason, question) values (p_conv, v.customer_id, left(m->>'reason', 20), left(m->>'question', 1000));
  end loop;
  return last_id;
end $$;

create or replace function tf_slots(p_from date, p_to date) returns table (activity text, day date, slot text, capacity int, held int)
language plpgsql security definer set search_path = public as $$
begin
  perform tf_cleanup();
  return query select s.activity, s.day, s.time, s.capacity, s.held from slots s where s.day between p_from and least(p_to, p_from + 40) order by s.day, s.activity, s.time;
end $$;

-- Hold seats for 2 hours: all items or none (raises FULL:activity:day:time)
create or replace function tf_hold(p_conv uuid, p_items jsonb, p_total int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v conversations; it jsonb; h record; n int; hid text; exp timestamptz := now() + interval '2 hours';
begin
  select * into v from conversations where id = p_conv; if v.id is null then raise exception 'No such conversation'; end if;
  if jsonb_array_length(p_items) > 20 then raise exception 'Too many items'; end if;
  perform tf_cleanup();
  for h in select * from holds where conversation_id = p_conv and status = 'held' for update loop
    for it in select * from jsonb_array_elements(h.items) loop
      update slots set held = greatest(0, held - (it->>'seats')::int) where activity = it->>'activity' and day = (it->>'day')::date and slots.time = it->>'time';
    end loop;
    update holds set status = 'released' where id = h.id;
  end loop;
  for it in select * from jsonb_array_elements(p_items) loop
    n := (it->>'seats')::int;
    if n < 1 or n > 40 then raise exception 'Bad seat count'; end if;
    update slots set held = held + n
     where activity = it->>'activity' and day = (it->>'day')::date and slots.time = it->>'time' and capacity - held >= n;
    if not found then raise exception 'FULL:%:%:%', it->>'activity', it->>'day', it->>'time'; end if;
  end loop;
  loop
    hid := 'TF-' || (1000 + floor(random() * 9000))::int;
    exit when not exists (select 1 from holds where id = hid);
  end loop;
  insert into holds (id, conversation_id, customer_id, items, total, expires_at) values (hid, p_conv, v.customer_id, p_items, p_total, exp);
  update conversations set status = 'booked', updated_at = now() where id = p_conv;
  return jsonb_build_object('id', hid, 'expires_at', exp);
end $$;

create or replace function tf_release(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare h record; it jsonb;
begin
  for h in select * from holds where conversation_id = p_conv and status = 'held' for update loop
    for it in select * from jsonb_array_elements(h.items) loop
      update slots set held = greatest(0, held - (it->>'seats')::int) where activity = it->>'activity' and day = (it->>'day')::date and slots.time = it->>'time';
    end loop;
    update holds set status = 'released' where id = h.id;
  end loop;
  update conversations set status = 'open', updated_at = now() where id = p_conv and status = 'booked';
end $$;

-- Team replies the customer hasn't seen yet
create or replace function tf_since(p_conv uuid, p_after bigint) returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'who', who, 'text', text, 'at', at) order by id), '[]')
  from messages where conversation_id = p_conv and id > p_after and who = 'human';
$$;

-- Operator screen (PIN protected)
create or replace function tf_pin_ok(p_pin text) returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from settings where key = 'operator_pin' and value = p_pin);
$$;

create or replace function tf_op_overview(p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  if not tf_pin_ok(p_pin) then raise exception 'Wrong PIN'; end if;
  perform tf_cleanup();
  select jsonb_build_object(
    'conversations', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('id', v.id, 'status', v.status, 'lang', v.lang, 'updated_at', v.updated_at, 'created_at', v.created_at,
        'name', c.name, 'phone', c.phone, 'returning', (select count(*) from conversations w where w.customer_id = c.id) > 1,
        'last', (select jsonb_build_object('who', who, 'text', left(text, 140), 'at', at) from messages where conversation_id = v.id order by id desc limit 1),
        'open_tickets', (select count(*) from tickets t where t.conversation_id = v.id and t.status = 'open'),
        'hold', (select jsonb_build_object('id', id, 'total', total, 'expires_at', expires_at, 'status', status) from holds where conversation_id = v.id order by created_at desc limit 1)
      ) x from conversations v join customers c on c.id = v.customer_id order by v.updated_at desc limit 100) q), '[]'),
    'tickets_open', (select count(*) from tickets where status = 'open'),
    'holds_active', (select count(*) from holds where status = 'held'),
    'held_value', (select coalesce(sum(total), 0) from holds where status = 'held')
  ) into out;
  return out;
end $$;

create or replace function tf_op_conversation(p_pin text, p_conv uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not tf_pin_ok(p_pin) then raise exception 'Wrong PIN'; end if;
  return (select jsonb_build_object(
    'conversation', to_jsonb(v), 'customer', to_jsonb(c),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'who', who, 'text', text, 'at', at) order by id) from messages where conversation_id = v.id), '[]'),
    'promises', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'text', text, 'at', at) order by id) from promises where conversation_id = v.id), '[]'),
    'tickets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'reason', reason, 'question', question, 'status', status, 'at', at) order by id desc) from tickets where conversation_id = v.id), '[]'),
    'holds', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'items', items, 'total', total, 'status', status, 'expires_at', expires_at, 'created_at', created_at) order by created_at desc) from holds where conversation_id = v.id), '[]'),
    'history', (select count(*) from conversations w where w.customer_id = c.id)
  ) from conversations v join customers c on c.id = v.customer_id where v.id = p_conv);
end $$;

create or replace function tf_op_reply(p_pin text, p_conv uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not tf_pin_ok(p_pin) then raise exception 'Wrong PIN'; end if;
  if length(coalesce(trim(p_text), '')) = 0 then return; end if;
  insert into messages (conversation_id, who, text) values (p_conv, 'human', left(p_text, 2000));
  insert into promises (conversation_id, kind, text) values (p_conv, 'staff', left(p_text, 1000));
  update conversations set updated_at = now() where id = p_conv;
end $$;

create or replace function tf_op_resolve(p_pin text, p_ticket bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not tf_pin_ok(p_pin) then raise exception 'Wrong PIN'; end if;
  update tickets set status = 'resolved', resolved_at = now() where id = p_ticket;
end $$;

create or replace function tf_op_confirm(p_pin text, p_hold text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not tf_pin_ok(p_pin) then raise exception 'Wrong PIN'; end if;
  update holds set status = 'confirmed', expires_at = now() + interval '30 days' where id = p_hold and status = 'held';
end $$;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function tf_start(text, text), tf_new_conversation(uuid, jsonb, text), tf_save(uuid, jsonb, text, text, jsonb, jsonb, jsonb, jsonb),
  tf_slots(date, date), tf_hold(uuid, jsonb, int), tf_release(uuid), tf_since(uuid, bigint),
  tf_op_overview(text), tf_op_conversation(text, uuid), tf_op_reply(text, uuid, text), tf_op_resolve(text, bigint), tf_op_confirm(text, text) to anon, authenticated;

-- Set your own PIN after setup: update settings set value = '<new pin>' where key = 'operator_pin';
insert into settings (key, value) values ('operator_pin', '4826');
