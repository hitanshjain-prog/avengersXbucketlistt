-- Self-improving knowledge base: answers the operator verified, reused for every future customer
create table if not exists kb (
  id bigint generated always as identity primary key,
  place text not null references operators(place),
  question text not null,
  answer text not null check (length(answer) between 1 and 1500),
  source_ticket bigint,
  created_at timestamptz not null default now()
);
alter table kb enable row level security;
create index if not exists kb_place_idx on kb (place);

create or replace function public.tf_kb(p_place text) returns table (question text, answer text)
language sql stable security definer set search_path = public as $$
  select question, answer from kb where place = p_place order by id desc limit 300;
$$;
revoke all on function public.tf_kb(text) from public;
grant execute on function public.tf_kb(text) to anon, authenticated;

-- Operator answers a knowledge-gap question: saved to the knowledge base, sent to the customer, ticket closed
create or replace function public.tf_op_teach(p_pin text, p_ticket bigint, p_answer text) returns void
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin); t tickets;
begin
  select t2.* into t from tickets t2 join conversations v on v.id = t2.conversation_id where t2.id = p_ticket and v.place = pl;
  if t.id is null then raise exception 'Not your enquiry'; end if;
  if length(coalesce(trim(p_answer), '')) = 0 then raise exception 'Write an answer first'; end if;
  insert into kb (place, question, answer, source_ticket) values (pl, left(t.question, 500), left(trim(p_answer), 1500), t.id);
  insert into messages (conversation_id, who, text) values (t.conversation_id, 'human', left(trim(p_answer), 2000));
  insert into promises (conversation_id, kind, text) values (t.conversation_id, 'staff', 'Answered and saved to the knowledge base: ' || left(trim(p_answer), 900));
  update tickets set status = 'resolved', resolved_at = now() where id = t.id;
  update conversations set updated_at = now() where id = t.conversation_id;
end $$;

-- Growth Centre: what didn't convert and why, open questions, what the assistant learnt
create or replace function public.tf_op_growth(p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl text := tf_op_place(p_pin);
begin
  perform tf_cleanup();
  return jsonb_build_object(
    'conversations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', v.id, 'name', c.name, 'status', v.status, 'lang', v.lang, 'updated_at', v.updated_at,
        'phase', v.state->>'phase', 'lastKey', v.state->>'lastKey',
        'quote_total', (v.state->'quote'->>'total'), 'quote_items', v.state->'quote'->'items',
        'size', coalesce(v.state->'state'->>'size', ''), 'start', v.state->'state'->>'start',
        'has_hold', exists (select 1 from holds h where h.conversation_id = v.id and h.status in ('held', 'confirmed')),
        'tickets', (select coalesce(jsonb_agg(t.reason), '[]') from tickets t where t.conversation_id = v.id)
      ) order by v.updated_at desc) from conversations v join customers c on c.id = v.customer_id
      where v.place = pl and v.updated_at > now() - interval '30 days'), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'question', t.question, 'at', t.at, 'conversation', t.conversation_id, 'name', c.name) order by t.at desc)
      from tickets t join conversations v on v.id = t.conversation_id join customers c on c.id = v.customer_id
      where v.place = pl and t.reason = 'question' and t.status = 'open'), '[]'),
    'kb_count', (select count(*) from kb where place = pl),
    'kb', coalesce((select jsonb_agg(jsonb_build_object('question', question, 'answer', answer, 'at', created_at) order by id desc) from (select * from kb where place = pl order by id desc limit 20) k), '[]')
  );
end $$;

revoke all on function public.tf_op_teach(text, bigint, text), public.tf_op_growth(text) from public;
grant execute on function public.tf_op_teach(text, bigint, text), public.tf_op_growth(text) to anon, authenticated;
