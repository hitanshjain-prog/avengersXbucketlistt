create extension if not exists pgcrypto with schema extensions;

-- Operator team accounts: sign in (Google or email code), pick your destination, set your own PIN (stored hashed)
create table if not exists operator_members (
  user_id uuid primary key,
  email text,
  place text not null references operators(place),
  business text not null,
  name text not null,
  pin_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table operator_members enable row level security;

create or replace function public.tf_op_register(p_business text, p_place text, p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_pin !~ '^[0-9]{6}$' then raise exception 'PIN must be exactly 6 digits'; end if;
  if p_pin ~ '^(\d)\1{5}$' or p_pin in ('123456', '654321', '012345') then raise exception 'Pick a less guessable PIN'; end if;
  if not exists (select 1 from operators where place = p_place) then raise exception 'Pick a destination'; end if;
  if length(trim(coalesce(p_business, ''))) < 2 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter your name and business name'; end if;
  if exists (select 1 from operators where pin = p_pin)
     or exists (select 1 from operator_members m where m.user_id <> auth.uid() and m.pin_hash = crypt(p_pin, m.pin_hash)) then
    raise exception 'That PIN is taken, pick another';
  end if;
  insert into operator_members (user_id, email, place, business, name, pin_hash)
  values (auth.uid(), v_email, p_place, left(trim(p_business), 80), left(trim(p_name), 60), crypt(p_pin, gen_salt('bf')))
  on conflict (user_id) do update set place = excluded.place, business = excluded.business, name = excluded.name, pin_hash = excluded.pin_hash, email = excluded.email, updated_at = now();
  return jsonb_build_object('place', p_place, 'business', left(trim(p_business), 80));
end $$;
revoke all on function public.tf_op_register(text, text, text, text) from public, anon;
grant execute on function public.tf_op_register(text, text, text, text) to authenticated;

create or replace function public.tf_op_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else (select jsonb_build_object('place', place, 'business', business, 'name', name) from operator_members where user_id = auth.uid()) end;
$$;
revoke all on function public.tf_op_account() from public, anon;
grant execute on function public.tf_op_account() to authenticated;

create or replace function public.tf_op_place(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare pl text;
begin
  if (select count(*) from op_failed_logins where at > now() - interval '10 minutes') >= 20 then
    raise exception 'Too many wrong PINs. Try again in a few minutes.'; end if;
  select place into pl from operators where pin = p_pin;
  if pl is null and p_pin ~ '^[0-9]{6}$' then
    select place into pl from operator_members where pin_hash = crypt(p_pin, pin_hash) limit 1;
  end if;
  if pl is null then insert into op_failed_logins default values; raise exception 'Wrong PIN'; end if;
  return pl;
end $$;
revoke all on function public.tf_op_place(text) from public, anon, authenticated;

create or replace function public.tf_op_me(p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare pl text := tf_op_place(p_pin); m operator_members;
begin
  select * into m from operator_members where pin_hash = crypt(p_pin, pin_hash) limit 1;
  return (select jsonb_build_object('place', place, 'name', coalesce(m.business, name), 'member', m.name) from operators where place = pl);
end $$;
