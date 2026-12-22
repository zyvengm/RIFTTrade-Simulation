-- Multi-wallet untuk akun cloud. Wallet AKTIF tetap memakai rift_balances + rift_positions (rift_buy / rift_sell tidak berubah).
-- Wallet lain menyimpan saldo dan posisinya di baris rift_wallets, lalu ditukar saat berpindah wallet.
create table public.rift_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.rift_accounts(user_id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  kind text not null check (kind in ('solana','evm')),
  chain text not null check (char_length(chain) between 1 and 16),
  addr text not null check (char_length(addr) between 1 and 64),
  is_active boolean not null default false,
  is_public boolean not null default false,
  archived boolean not null default false,
  deleted boolean not null default false,
  sol numeric(24,9) not null default 0 check (sol >= 0),
  start_sol numeric(24,9) not null default 0 check (start_sol >= 0),
  positions jsonb not null default '[]',
  sim_key text,
  created_at timestamptz not null default now()
);
create index rift_wallets_user_idx on public.rift_wallets (user_id, created_at);
create unique index rift_wallets_one_active on public.rift_wallets (user_id) where is_active;

alter table public.rift_wallets enable row level security;
revoke all on public.rift_wallets from anon, authenticated;
grant select on public.rift_wallets to authenticated;
create policy "wallet sendiri" on public.rift_wallets for select to authenticated using ((select auth.uid()) = user_id);

alter table public.rift_trades add column wallet_id uuid references public.rift_wallets(id) on delete set null;
create index rift_trades_wallet_idx on public.rift_trades (wallet_id, created_at desc);

create function public.rift_tag_trade() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select id into new.wallet_id from public.rift_wallets where user_id = new.user_id and is_active;
  return new;
end; $$;
create trigger rift_trades_tag before insert on public.rift_trades for each row execute function public.rift_tag_trade();

-- Mengunci saldo akun (kunci yang sama dipakai rift_buy/rift_sell) supaya operasi wallet tidak balapan dengan trade.
create function public.rift_wallet_lock() returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform 1 from public.rift_balances where user_id = v_uid for update;
  if not found then raise exception 'account not initialised' using errcode = 'P0002'; end if;
  return v_uid;
end; $$;

create function public.rift_wallet_init(p_addr text) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_id uuid; v_start numeric;
begin
  if exists (select 1 from public.rift_wallets where user_id = v_uid) then return; end if;
  select value into v_start from public.rift_config where key = 'starting_balance_sol';
  insert into public.rift_wallets (user_id, name, kind, chain, addr, is_active, is_public, start_sol)
  values (v_uid, 'Wallet 1', 'solana', 'solana', p_addr, true, true, v_start) returning id into v_id;
  update public.rift_trades set wallet_id = v_id where user_id = v_uid and wallet_id is null;
end; $$;

create function public.rift_wallet_switch(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_to public.rift_wallets; v_from uuid;
begin
  select * into v_to from public.rift_wallets where id = p_id and user_id = v_uid and not deleted;
  if not found then raise exception 'wallet not found' using errcode = 'P0002'; end if;
  if v_to.is_active then return; end if;
  if v_to.kind <> 'solana' or v_to.archived then raise exception 'RIFT trades on Solana only' using errcode = '22023'; end if;
  select id into v_from from public.rift_wallets where user_id = v_uid and is_active;

  update public.rift_wallets set
    is_active = false,
    sol = (select sol from public.rift_balances where user_id = v_uid),
    positions = coalesce((select jsonb_agg(jsonb_build_object('token_key', token_key, 'sym', sym, 'qty', qty, 'cost_sol', cost_sol, 'realized_sol', realized_sol))
                          from public.rift_positions where user_id = v_uid), '[]'::jsonb)
  where id = v_from;

  delete from public.rift_positions where user_id = v_uid;
  insert into public.rift_positions (user_id, token_key, sym, qty, cost_sol, realized_sol)
  select v_uid, x.token_key, x.sym, x.qty, x.cost_sol, x.realized_sol
  from jsonb_to_recordset(v_to.positions) as x(token_key text, sym text, qty numeric, cost_sol numeric, realized_sol numeric);
  update public.rift_balances set sol = v_to.sol, updated_at = now() where user_id = v_uid;
  update public.rift_wallets set is_active = true, sol = 0, positions = '[]' where id = p_id;
end; $$;

create function public.rift_wallet_create(p_chain text, p_addr text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_kind text; v_n int; v_id uuid;
begin
  if p_chain is null or p_chain !~ '^[a-z]{1,16}$' then raise exception 'invalid chain' using errcode = '22023'; end if;
  v_kind := case when p_chain = 'solana' then 'solana' else 'evm' end;
  if (select count(*) from public.rift_wallets where user_id = v_uid and kind = v_kind and not archived and not deleted) >= 10 then
    raise exception 'You can have up to 10 wallets' using errcode = '23514';
  end if;
  if (select count(*) from public.rift_wallets where user_id = v_uid) >= 100 then
    raise exception 'wallet limit reached' using errcode = '23514';
  end if;
  select count(*) + 1 into v_n from public.rift_wallets where user_id = v_uid and kind = v_kind;
  while exists (select 1 from public.rift_wallets where user_id = v_uid and kind = v_kind and lower(name) = 'wallet ' || v_n) loop v_n := v_n + 1; end loop;
  insert into public.rift_wallets (user_id, name, kind, chain, addr) values (v_uid, 'Wallet ' || v_n, v_kind, p_chain, p_addr) returning id into v_id;
  return v_id;
end; $$;

-- p_action: rename | public | archive | restore | delete
create function public.rift_wallet_update(p_id uuid, p_action text, p_value text default null) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_w public.rift_wallets; v_other uuid; v_name text;
begin
  select * into v_w from public.rift_wallets where id = p_id and user_id = v_uid and not deleted;
  if not found then raise exception 'wallet not found' using errcode = 'P0002'; end if;
  if p_action = 'rename' then
    v_name := btrim(coalesce(p_value, ''));
    if char_length(v_name) not between 1 and 20 then raise exception 'Enter a name' using errcode = '22023'; end if;
    if exists (select 1 from public.rift_wallets where user_id = v_uid and id <> p_id and kind = v_w.kind and lower(name) = lower(v_name)) then
      raise exception 'That name is already used' using errcode = '23505';
    end if;
    update public.rift_wallets set name = v_name where id = p_id;
  elsif p_action = 'public' then
    update public.rift_wallets set is_public = true where id = p_id;
  elsif p_action in ('archive', 'delete') then
    if v_w.kind = 'solana' and not v_w.archived then
      select id into v_other from public.rift_wallets
      where user_id = v_uid and id <> p_id and kind = 'solana' and not archived and not deleted order by created_at limit 1;
      if v_other is null then raise exception 'Keep at least one Solana wallet' using errcode = '23514'; end if;
      if v_w.is_active then perform public.rift_wallet_switch(v_other); end if;
    end if;
    if p_action = 'archive' then update public.rift_wallets set archived = true where id = p_id;
    else update public.rift_wallets set deleted = true where id = p_id; end if;
  elsif p_action = 'restore' then
    if (select count(*) from public.rift_wallets where user_id = v_uid and kind = v_w.kind and not archived and not deleted) >= 10 then
      raise exception 'You can have up to 10 wallets' using errcode = '23514';
    end if;
    update public.rift_wallets set archived = false where id = p_id;
  else
    raise exception 'unknown action' using errcode = '22023';
  end if;
end; $$;

create function public.rift_wallet_transfer(p_from uuid, p_to uuid, p_sol numeric) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_a public.rift_wallets; v_b public.rift_wallets; v_sol numeric; v_have numeric;
begin
  select * into v_a from public.rift_wallets where id = p_from and user_id = v_uid and not deleted and kind = 'solana';
  select * into v_b from public.rift_wallets where id = p_to and user_id = v_uid and not deleted and kind = 'solana';
  if v_a.id is null or v_b.id is null or p_from = p_to then raise exception 'Choose two different wallets' using errcode = '22023'; end if;
  v_sol := round(p_sol, 4);
  if v_sol is null or v_sol < 0.001 or v_sol > 1000000000 then raise exception 'Minimum is 0.001 SOL' using errcode = '22023'; end if;
  v_have := case when v_a.is_active then (select sol from public.rift_balances where user_id = v_uid) else v_a.sol end;
  if v_sol > v_have then raise exception 'Insufficient balance' using errcode = '23514'; end if;

  if v_a.is_active then update public.rift_balances set sol = sol - v_sol, updated_at = now() where user_id = v_uid;
  else update public.rift_wallets set sol = sol - v_sol where id = p_from; end if;
  if v_b.is_active then update public.rift_balances set sol = sol + v_sol, updated_at = now() where user_id = v_uid;
  else update public.rift_wallets set sol = sol + v_sol where id = p_to; end if;
  update public.rift_wallets set start_sol = greatest(0, start_sol - v_sol) where id = p_from;
  update public.rift_wallets set start_sol = start_sol + v_sol where id = p_to;
end; $$;

-- Private key SIMULASI: hanya untuk memulihkan wallet yang dihapus di akun yang sama.
create function public.rift_wallet_key(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_key text;
begin
  update public.rift_wallets set sim_key = coalesce(sim_key, 'rift-sim-' || replace(gen_random_uuid()::text, '-', ''))
  where id = p_id and user_id = v_uid and not deleted returning sim_key into v_key;
  if v_key is null then raise exception 'wallet not found' using errcode = 'P0002'; end if;
  return v_key;
end; $$;

create function public.rift_wallet_import(p_key text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := public.rift_wallet_lock(); v_w public.rift_wallets;
begin
  select * into v_w from public.rift_wallets where user_id = v_uid and sim_key = btrim(p_key);
  if not found then raise exception 'No deleted wallet matches this key' using errcode = 'P0002'; end if;
  if not v_w.deleted then raise exception 'This wallet is already in your list' using errcode = '23505'; end if;
  if (select count(*) from public.rift_wallets where user_id = v_uid and kind = v_w.kind and not archived and not deleted) >= 10 then
    raise exception 'You can have up to 10 wallets' using errcode = '23514';
  end if;
  update public.rift_wallets set deleted = false, archived = false where id = v_w.id;
  return v_w.id;
end; $$;

revoke all on function public.rift_tag_trade(), public.rift_wallet_lock() from public, anon, authenticated;
revoke all on function public.rift_wallet_init(text), public.rift_wallet_switch(uuid), public.rift_wallet_create(text, text),
  public.rift_wallet_update(uuid, text, text), public.rift_wallet_transfer(uuid, uuid, numeric), public.rift_wallet_key(uuid),
  public.rift_wallet_import(text) from public, anon;
grant execute on function public.rift_wallet_init(text), public.rift_wallet_switch(uuid), public.rift_wallet_create(text, text),
  public.rift_wallet_update(uuid, text, text), public.rift_wallet_transfer(uuid, uuid, numeric), public.rift_wallet_key(uuid),
  public.rift_wallet_import(text) to authenticated;
