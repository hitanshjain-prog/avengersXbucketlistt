-- Indian mobile only: 10 digits starting 6-9, optional +91 / 91 / 0 in front
create or replace function tf_start(p_phone text, p_name text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c customers; v conversations; msgs jsonb;
begin
  p_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(p_phone) = 12 and left(p_phone, 2) = '91' then p_phone := substr(p_phone, 3); end if;
  if length(p_phone) = 11 and left(p_phone, 1) = '0' then p_phone := substr(p_phone, 2); end if;
  if p_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  p_name := nullif(trim(regexp_replace(left(coalesce(p_name, ''), 60), '[^[:alpha:] .''-]', '', 'g')), '');
  insert into customers (phone, name) values (p_phone, p_name)
    on conflict (phone) do update set name = coalesce(excluded.name, customers.name), updated_at = now()
    returning * into c;
  select * into v from conversations where customer_id = c.id and status <> 'closed' order by updated_at desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.who, 'text', m.text, 'at', m.at) order by m.id), '[]') into msgs
    from (select * from messages where conversation_id = v.id order by id desc limit 60) m;
  return jsonb_build_object('customer', to_jsonb(c), 'conversation', case when v.id is null then null else to_jsonb(v) end, 'messages', msgs);
end $$;
revoke all on function tf_start(text, text) from public;
grant execute on function tf_start(text, text) to anon, authenticated;
