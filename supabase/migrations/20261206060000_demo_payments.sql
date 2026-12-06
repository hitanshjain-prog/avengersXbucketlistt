-- Demo payment links. NO real money moves: the checkout page only simulates success or failure.
-- A payment link is an unguessable token for one held booking; paying (demo) confirms the hold.
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),           -- the token in the payment link
  hold_id text not null references holds(id),
  conversation_id uuid not null references conversations(id),
  customer_id uuid references customers(id),
  amount int not null check (amount >= 0),
  email text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  method text,
  ref text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table payments enable row level security;
create index if not exists payments_hold_idx on payments (hold_id);

-- Customer (signed in, owns the chat) asks for a payment link for their latest hold
create or replace function public.tf_pay_create(p_conv uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h holds; p payments; em text;
begin
  if not tf_owns(p_conv) then raise exception 'Please sign in again.'; end if;
  perform tf_cleanup();
  select * into h from holds where conversation_id = p_conv and status in ('held', 'confirmed') order by created_at desc limit 1;
  if h.id is null then raise exception 'No booking to pay for — hold your seats first.'; end if;
  select * into p from payments where hold_id = h.id and status in ('pending', 'paid', 'failed') order by created_at desc limit 1;
  if p.id is null then
    select c.email into em from customers c where c.id = h.customer_id;
    insert into payments (hold_id, conversation_id, customer_id, amount, email) values (h.id, p_conv, h.customer_id, h.total, em) returning * into p;
  end if;
  return jsonb_build_object('token', p.id, 'amount', p.amount, 'email', p.email, 'hold_id', p.hold_id, 'status', p.status);
end $$;

-- Anyone with the link sees what they're paying for (token is a random UUID)
create or replace function public.tf_pay_get(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform tf_cleanup();
  select jsonb_build_object('amount', p.amount, 'status', p.status, 'ref', p.ref, 'paid_at', p.paid_at, 'method', p.method,
    'hold_id', h.id, 'hold_status', h.status, 'expires_at', h.expires_at, 'items', h.items, 'place', v.place, 'name', c.name)
    into r
    from payments p join holds h on h.id = p.hold_id join conversations v on v.id = p.conversation_id left join customers c on c.id = p.customer_id
   where p.id = p_token;
  if r is null then raise exception 'This payment link is not valid.'; end if;
  return r;
end $$;

-- Demo checkout result. p_ok = true simulates a successful payment, false a declined one.
create or replace function public.tf_pay_complete(p_token uuid, p_method text, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments; h holds; v_ref text; txt text;
begin
  perform tf_cleanup();
  select * into p from payments where id = p_token for update;
  if p.id is null then raise exception 'This payment link is not valid.'; end if;
  if p.status = 'paid' then return jsonb_build_object('status', 'paid', 'ref', p.ref); end if;
  select * into h from holds where id = p.hold_id;
  if h.status not in ('held', 'confirmed') then raise exception 'These seats are no longer held. Please book again in the chat.'; end if;
  if not p_ok then
    update payments set status = 'failed', method = left(p_method, 20) where id = p.id;
    insert into messages (conversation_id, who, text) values (p.conversation_id, 'ai', 'Your demo payment didn’t go through. No money was taken — you can try again from the same link.');
    return jsonb_build_object('status', 'failed');
  end if;
  v_ref := 'DEMO-' || upper(substr(md5(random()::text), 1, 8));
  update payments set status = 'paid', method = left(p_method, 20), ref = v_ref, paid_at = now() where id = p.id;
  update holds set status = 'confirmed', expires_at = now() + interval '30 days' where id = h.id;
  update conversations set status = 'booked', updated_at = now() where id = p.conversation_id;
  txt := format('💳 Payment received (demo) — ₹%s via %s. Booking %s is confirmed. Receipt %s.', to_char(p.amount, 'FM99,99,99,999'), p_method, h.id, v_ref);
  insert into messages (conversation_id, who, text) values (p.conversation_id, 'ai', txt);
  insert into promises (conversation_id, kind, text) values (p.conversation_id, 'info', txt);
  return jsonb_build_object('status', 'paid', 'ref', v_ref);
end $$;

revoke all on function public.tf_pay_create(uuid), public.tf_pay_get(uuid), public.tf_pay_complete(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.tf_pay_create(uuid) to authenticated;
grant execute on function public.tf_pay_get(uuid), public.tf_pay_complete(uuid, text, boolean) to anon, authenticated;
