-- TripFlow: one made-up operator (Ganga Adventures, Rishikesh). No real payments.
create table customers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  name text,
  profile jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers on delete cascade,
  channel text not null default 'web',
  state jsonb,
  status text not null default 'open',  -- open | booked | human | closed
  lang text default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations on delete cascade,
  who text not null check (who in ('customer','ai','human','system')),
  text text not null check (length(text) <= 4000),
  at timestamptz not null default now()
);
create table slots (
  id bigint generated always as identity primary key,
  activity text not null,
  day date not null,
  time text not null,
  capacity int not null check (capacity > 0),
  held int not null default 0,
  unique (activity, day, time),
  check (held >= 0 and held <= capacity)
);
create table holds (
  id text primary key,
  conversation_id uuid not null references conversations on delete cascade,
  customer_id uuid not null references customers on delete cascade,
  items jsonb not null,
  total int not null,
  status text not null default 'held', -- held | released | expired | confirmed
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table promises (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations on delete cascade,
  kind text not null,  -- price | availability | quote | hold | handover
  text text not null,
  at timestamptz not null default now()
);
create table tickets (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations on delete cascade,
  customer_id uuid not null references customers on delete cascade,
  reason text not null,   -- safety | health | refund | person | other
  question text not null,
  status text not null default 'open',
  at timestamptz not null default now(),
  resolved_at timestamptz
);
create table settings (key text primary key, value text not null);

create index on conversations (customer_id, updated_at desc);
create index on messages (conversation_id, id);
create index on slots (day);
create index on holds (conversation_id);
create index on promises (conversation_id);
create index on tickets (status, at desc);

-- No direct table access from the browser: everything goes through the functions
alter table customers enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table slots enable row level security;
alter table holds enable row level security;
alter table promises enable row level security;
alter table tickets enable row level security;
alter table settings enable row level security;
