-- A chat can only start after the customer has verified their email with a one-time code
alter table public.customers add column if not exists email text;
alter table public.customers add column if not exists email_verified_at timestamptz;

create or replace function public.tf_start_verified(p_phone text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_email text := lower(nullif(auth.jwt() ->> 'email', '')); v_res jsonb; v_cur text; v_digits text;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Please verify your email first.';
  end if;
  v_digits := right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 10);
  select email into v_cur from customers where phone = v_digits;
  if v_cur is not null and v_cur <> v_email then
    raise exception 'This mobile number is already linked to another email. Use that email, or a different number.';
  end if;
  v_res := tf_start(p_phone, p_name);
  update customers set email = v_email, email_verified_at = now() where id = (v_res->'customer'->>'id')::uuid;
  return v_res;
end $$;

revoke all on function public.tf_start_verified(text, text) from public, anon;
grant execute on function public.tf_start_verified(text, text) to authenticated;
revoke all on function public.tf_start(text, text) from public, anon, authenticated;
