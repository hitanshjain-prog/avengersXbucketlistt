-- The signed-in customer's own phone number (so the AI call bot can only ever call the person asking)
create or replace function public.tf_my_phone() returns text
language sql stable security definer set search_path = public as $$
  select phone from customers where user_id = auth.uid() order by updated_at desc nulls last limit 1;
$$;
revoke all on function public.tf_my_phone() from public, anon, authenticated;
grant execute on function public.tf_my_phone() to authenticated;
