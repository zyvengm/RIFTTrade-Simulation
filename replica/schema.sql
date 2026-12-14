-- RIFT Trade Simulation - skema Postgres (Supabase) OPSIONAL.
-- Mode default berjalan 100% di browser (localStorage). Skema ini dipakai bila
-- ingin leaderboard global dan sinkron lintas perangkat. Akses: row level security.

create extension if not exists "pgcrypto";

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (char_length(handle) between 3 and 24),
  avatar text,
  balance_lamports bigint not null default 10000000000 check (balance_lamports >= 0),
  credits integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tokens (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references profiles(id) on delete set null, -- null = token buatan sistem
  symbol text not null,
  name text not null,
  seed bigint not null,              -- seed deterministik untuk simulasi harga
  launchpad text not null default 'pump',
  status text not null default 'new' check (status in ('new','almost_bonded','migrated','rugged')),
  supply numeric not null default 1000000000,
  created_at timestamptz not null default now()
);
create index on tokens (status, created_at desc);
create index on tokens (creator_id);

create table positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_id uuid not null references tokens(id) on delete cascade,
  qty numeric not null check (qty >= 0),
  cost_lamports bigint not null default 0,
  realized_lamports bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token_id)
);
create index on positions (user_id);
create index on positions (token_id);

create table trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_id uuid not null references tokens(id) on delete cascade,
  side text not null check (side in ('buy','sell')),
  qty numeric not null check (qty > 0),
  price_lamports numeric not null check (price_lamports > 0),
  fee_lamports bigint not null default 0,
  pnl_lamports bigint,
  created_at timestamptz not null default now()
);
create index on trades (user_id, created_at desc);
create index on trades (token_id);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_id uuid not null references tokens(id) on delete cascade,
  side text not null check (side in ('buy','sell')),
  trigger_mc numeric not null,
  amount_lamports bigint not null check (amount_lamports > 0),
  status text not null default 'open' check (status in ('open','filled','cancelled')),
  created_at timestamptz not null default now()
);
create index on orders (user_id, status);
create index on orders (token_id, status);

create table alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_id uuid not null references tokens(id) on delete cascade,
  rule text not null check (rule in ('price_up','price_down','mc_up','mc_down')),
  target numeric not null,
  fired_at timestamptz,
  created_at timestamptz not null default now()
);
create index on alerts (user_id);
create index on alerts (token_id);

create table watchlist (
  user_id uuid not null references profiles(id) on delete cascade,
  token_id uuid not null references tokens(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, token_id)
);
create index on watchlist (token_id);

-- Leaderboard global: PnL realisasi per user (view).
create view leaderboard as
  select p.id as user_id, p.handle,
         coalesce(sum(t.pnl_lamports),0) as pnl_lamports,
         count(t.id) as trades
  from profiles p left join trades t on t.user_id = p.id
  group by p.id, p.handle;

-- RLS: pemilik saja bisa baca/tulis data miliknya.
alter table profiles  enable row level security;
alter table positions enable row level security;
alter table trades    enable row level security;
alter table orders    enable row level security;
alter table alerts    enable row level security;
alter table watchlist enable row level security;
alter table tokens    enable row level security;

create policy "profil terbaca semua" on profiles for select using (true);
create policy "profil milik sendiri" on profiles for update using (auth.uid() = id);
create policy "posisi sendiri" on positions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "trade sendiri"  on trades    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "order sendiri"  on orders    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alert sendiri"  on alerts    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "watch sendiri"  on watchlist for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "token terbaca"  on tokens    for select using (true);
create policy "buat token"     on tokens    for insert with check (auth.uid() = creator_id);
