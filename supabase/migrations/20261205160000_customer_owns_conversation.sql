-- Each chat belongs to the verified, signed-in customer. A customer can only read or
-- write their own conversations; the open versions are renamed *_raw and locked.
alter table public.customers add column if not exists user_id uuid;
create index if not exists customers_user_id_idx on public.customers(user_id);

create or replace function public.tf_owns(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from conversations v join customers c on c.id = v.customer_id
    where v.id = p_conv and c.user_id = auth.uid());
$$;

create or replace function public.tf_start_verified(p_phone text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_email text := lower(nullif(auth.jwt() ->> 'email', '')); v_res jsonb; v_cur text; v_digits text;
begin
  if auth.uid() is null or v_email is null then raise exception 'Please verify your email first.'; end if;
  v_digits := right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 10);
  select email into v_cur from customers where phone = v_digits;
  if v_cur is not null and v_cur <> v_email then
    raise exception 'This mobile number is already linked to another email. Use that email, or a different number.';
  end if;
  v_res := tf_start(p_phone, p_name);
  update customers set email = v_email, email_verified_at = now(), user_id = auth.uid()
   where id = (v_res->'customer'->>'id')::uuid;
  return v_res;
end $$;

alter function public.tf_new_conversation(uuid, jsonb, text) rename to tf_new_conversation_raw;
alter function public.tf_save(uuid, jsonb, text, text, jsonb, jsonb, jsonb, jsonb) rename to tf_save_raw;
alter function public.tf_hold(uuid, jsonb, int) rename to tf_hold_raw;
alter function public.tf_release(uuid) rename to tf_release_raw;
alter function public.tf_since(uuid, bigint) rename to tf_since_raw;
revoke all on function public.tf_new_conversation_raw(uuid, jsonb, text), public.tf_save_raw(uuid, jsonb, text, text, jsonb, jsonb, jsonb, jsonb),
  public.tf_hold_raw(uuid, jsonb, int), public.tf_release_raw(uuid), public.tf_since_raw(uuid, bigint) from public, anon, authenticated;

create function public.tf_new_conversation(p_customer uuid, p_state jsonb, p_lang text) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from customers where id = p_customer and user_id = auth.uid()) then
    raise exception 'Please sign in again.'; end if;
  return tf_new_conversation_raw(p_customer, p_state, p_lang);
end $$;

create function public.tf_save(p_conv uuid, p_state jsonb, p_status text, p_lang text, p_profile jsonb,
  p_messages jsonb, p_promises jsonb, p_tickets jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
begin
  if not tf_owns(p_conv) then raise exception 'Please sign in again.'; end if;
  return tf_save_raw(p_conv, p_state, p_status, p_lang, p_profile, p_messages, p_promises, p_tickets);
end $$;

create function public.tf_hold(p_conv uuid, p_items jsonb, p_total int) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not tf_owns(p_conv) then raise exception 'Please sign in again.'; end if;
  return tf_hold_raw(p_conv, p_items, p_total);
end $$;

create function public.tf_release(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not tf_owns(p_conv) then raise exception 'Please sign in again.'; end if;
  perform tf_release_raw(p_conv);
end $$;

create function public.tf_since(p_conv uuid, p_after bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not tf_owns(p_conv) then raise exception 'Please sign in again.'; end if;
  return tf_since_raw(p_conv, p_after);
end $$;

revoke all on function public.tf_owns(uuid), public.tf_new_conversation(uuid, jsonb, text),
  public.tf_save(uuid, jsonb, text, text, jsonb, jsonb, jsonb, jsonb), public.tf_hold(uuid, jsonb, int),
  public.tf_release(uuid), public.tf_since(uuid, bigint) from public, anon;
grant execute on function public.tf_new_conversation(uuid, jsonb, text),
  public.tf_save(uuid, jsonb, text, text, jsonb, jsonb, jsonb, jsonb), public.tf_hold(uuid, jsonb, int),
  public.tf_release(uuid), public.tf_since(uuid, bigint) to authenticated;
