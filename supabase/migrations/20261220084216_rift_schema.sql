
create table public.rift_config (
  key text primary key,
  value numeric not null,
  updated_at timestamptz not null default now()
);
insert into public.rift_config (key, value) values
  ('starting_balance_sol', 5),
  ('fee_bps', 100),
  ('max_trade_sol', 1000);

create table public.rift_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[A-Za-z0-9_]{3,24}$'),
  created_at timestamptz not null default now()
);

create table public.rift_balances (
  user_id uuid primary key references public.rift_accounts(user_id) on delete cascade,
  sol numeric(24,9) not null check (sol >= 0),
  updated_at timestamptz not null default now()
);

create table public.rift_ledger_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.rift_accounts(user_id) on delete cascade,
  kind text not null check (kind in ('grant','buy','sell')),
  amount_sol numeric(24,9) not null,
  balance_after numeric(24,9) not null check (balance_after >= 0),
  idempotency_key text not null check (char_length(idempotency_key) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index rift_ledger_user_created_idx on public.rift_ledger_entries (user_id, created_at desc);

create table public.rift_positions (
  user_id uuid not null references public.rift_accounts(user_id) on delete cascade,
  token_key text not null check (char_length(token_key) between 1 and 64),
  sym text not null check (char_length(sym) between 1 and 16),
  qty numeric(38,12) not null check (qty >= 0),
  cost_sol numeric(24,9) not null check (cost_sol >= 0),
  realized_sol numeric(24,9) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, token_key)
);

create table public.rift_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.rift_accounts(user_id) on delete cascade,
  token_key text not null check (char_length(token_key) between 1 and 64),
  sym text not null check (char_length(sym) between 1 and 16),
  side text not null check (side in ('buy','sell')),
  sol numeric(24,9) not null check (sol > 0),
  qty numeric(38,12) not null check (qty > 0),
  price_usd numeric not null check (price_usd > 0),
  fee_sol numeric(24,9) not null default 0 check (fee_sol >= 0),
  pnl_sol numeric(24,9),
  idempotency_key text not null check (char_length(idempotency_key) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index rift_trades_user_created_idx on public.rift_trades (user_id, created_at desc);

alter table public.rift_config         enable row level security;
alter table public.rift_accounts       enable row level security;
alter table public.rift_balances       enable row level security;
alter table public.rift_ledger_entries enable row level security;
alter table public.rift_positions      enable row level security;
alter table public.rift_trades         enable row level security;

revoke all on public.rift_config, public.rift_accounts, public.rift_balances,
  public.rift_ledger_entries, public.rift_positions, public.rift_trades from anon, authenticated;
grant select on public.rift_config, public.rift_accounts, public.rift_balances,
  public.rift_ledger_entries, public.rift_positions, public.rift_trades to authenticated;

create policy "config terbaca" on public.rift_config for select to authenticated using (true);
create policy "akun sendiri" on public.rift_accounts for select to authenticated using ((select auth.uid()) = user_id);
create policy "saldo sendiri" on public.rift_balances for select to authenticated using ((select auth.uid()) = user_id);
create policy "ledger sendiri" on public.rift_ledger_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "posisi sendiri" on public.rift_positions for select to authenticated using ((select auth.uid()) = user_id);
create policy "trade sendiri" on public.rift_trades for select to authenticated using ((select auth.uid()) = user_id);
