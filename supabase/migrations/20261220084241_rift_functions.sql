
create or replace function public.rift_init_account(p_handle text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_start numeric;
  v_created boolean := false;
  v_handle text;
  v_bal numeric;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_handle is null or p_handle !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'invalid handle' using errcode = '22023';
  end if;

  begin
    insert into public.rift_accounts (user_id, handle) values (v_uid, p_handle)
    on conflict (user_id) do nothing;
    v_created := found;
  exception when unique_violation then
    raise exception 'handle taken' using errcode = '23505';
  end;

  if v_created then
    select value into v_start from public.rift_config where key = 'starting_balance_sol';
    insert into public.rift_balances (user_id, sol) values (v_uid, v_start);
    insert into public.rift_ledger_entries (user_id, kind, amount_sol, balance_after, idempotency_key)
    values (v_uid, 'grant', v_start, v_start, 'grant:init');
  end if;

  select a.handle, b.sol into v_handle, v_bal
  from public.rift_accounts a join public.rift_balances b using (user_id)
  where a.user_id = v_uid;

  return jsonb_build_object('handle', v_handle, 'balance_sol', v_bal, 'created', v_created);
end;
$$;

create or replace function public.rift_buy(
  p_token_key text, p_sym text, p_sol numeric, p_price_usd numeric,
  p_sol_usd numeric, p_extra_fee_sol numeric, p_idem text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_bps numeric; v_max numeric;
  v_bal numeric; v_debit numeric; v_fee numeric; v_qty numeric; v_new_bal numeric;
  v_trade public.rift_trades;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_idem is null or char_length(p_idem) not between 1 and 80 then raise exception 'invalid idempotency key' using errcode = '22023'; end if;
  if p_token_key is null or char_length(p_token_key) not between 1 and 64
     or p_sym is null or char_length(p_sym) not between 1 and 16 then
    raise exception 'invalid token' using errcode = '22023';
  end if;
  p_extra_fee_sol := coalesce(p_extra_fee_sol, 0);
  if p_sol is null or p_sol <= 0 or p_extra_fee_sol < 0 or p_extra_fee_sol > 1
     or p_price_usd is null or p_price_usd < 1e-12 or p_price_usd > 1e6
     or p_sol_usd is null or p_sol_usd < 1 or p_sol_usd > 100000 then
    raise exception 'invalid amount or price' using errcode = '22023';
  end if;

  select value into v_bps from public.rift_config where key = 'fee_bps';
  select value into v_max from public.rift_config where key = 'max_trade_sol';
  if p_sol > v_max then raise exception 'trade too large' using errcode = '22023'; end if;

  select sol into v_bal from public.rift_balances where user_id = v_uid for update;
  if not found then raise exception 'account not initialised' using errcode = 'P0002'; end if;

  select * into v_trade from public.rift_trades where user_id = v_uid and idempotency_key = p_idem;
  if found then
    return jsonb_build_object('trade_id', v_trade.id, 'balance_sol', v_bal, 'qty', v_trade.qty, 'duplicate', true);
  end if;

  v_debit := p_sol + p_extra_fee_sol;
  if v_debit > v_bal + 1e-9 then raise exception 'insufficient balance' using errcode = '23514'; end if;

  v_fee := p_sol * v_bps / 10000 + p_extra_fee_sol;
  v_qty := (p_sol - p_sol * v_bps / 10000) * p_sol_usd / p_price_usd;
  v_new_bal := greatest(0, v_bal - v_debit);

  update public.rift_balances set sol = v_new_bal, updated_at = now() where user_id = v_uid;

  insert into public.rift_positions (user_id, token_key, sym, qty, cost_sol)
  values (v_uid, p_token_key, p_sym, v_qty, p_sol)
  on conflict (user_id, token_key) do update
    set qty = public.rift_positions.qty + excluded.qty,
        cost_sol = public.rift_positions.cost_sol + excluded.cost_sol,
        updated_at = now();

  insert into public.rift_trades (user_id, token_key, sym, side, sol, qty, price_usd, fee_sol, idempotency_key)
  values (v_uid, p_token_key, p_sym, 'buy', p_sol, v_qty, p_price_usd, v_fee, p_idem)
  returning * into v_trade;

  insert into public.rift_ledger_entries (user_id, kind, amount_sol, balance_after, idempotency_key)
  values (v_uid, 'buy', -v_debit, v_new_bal, p_idem);

  return jsonb_build_object('trade_id', v_trade.id, 'balance_sol', v_new_bal, 'qty', v_qty, 'duplicate', false);
end;
$$;

create or replace function public.rift_sell(
  p_token_key text, p_pct numeric, p_price_usd numeric,
  p_sol_usd numeric, p_extra_fee_sol numeric, p_idem text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_bps numeric;
  v_bal numeric; v_pos public.rift_positions;
  v_frac numeric; v_qty numeric; v_gross numeric; v_fee numeric; v_net numeric;
  v_cost numeric; v_pnl numeric; v_new_bal numeric; v_left numeric;
  v_trade public.rift_trades;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_idem is null or char_length(p_idem) not between 1 and 80 then raise exception 'invalid idempotency key' using errcode = '22023'; end if;
  p_extra_fee_sol := coalesce(p_extra_fee_sol, 0);
  if p_token_key is null or char_length(p_token_key) not between 1 and 64
     or p_pct is null or p_pct < 1 or p_pct > 100
     or p_extra_fee_sol < 0 or p_extra_fee_sol > 1
     or p_price_usd is null or p_price_usd < 1e-12 or p_price_usd > 1e6
     or p_sol_usd is null or p_sol_usd < 1 or p_sol_usd > 100000 then
    raise exception 'invalid amount or price' using errcode = '22023';
  end if;

  select value into v_bps from public.rift_config where key = 'fee_bps';

  select sol into v_bal from public.rift_balances where user_id = v_uid for update;
  if not found then raise exception 'account not initialised' using errcode = 'P0002'; end if;

  select * into v_trade from public.rift_trades where user_id = v_uid and idempotency_key = p_idem;
  if found then
    return jsonb_build_object('trade_id', v_trade.id, 'balance_sol', v_bal, 'pnl_sol', v_trade.pnl_sol, 'duplicate', true);
  end if;

  select * into v_pos from public.rift_positions
  where user_id = v_uid and token_key = p_token_key for update;
  if not found or v_pos.qty <= 0 then raise exception 'no position' using errcode = 'P0002'; end if;

  v_frac := p_pct / 100;
  v_qty := v_pos.qty * v_frac;
  v_gross := v_qty * p_price_usd / p_sol_usd;
  v_fee := v_gross * v_bps / 10000 + p_extra_fee_sol;
  v_net := v_gross - v_fee;
  v_cost := v_pos.cost_sol * v_frac;
  v_pnl := v_net - v_cost;
  v_new_bal := greatest(0, v_bal + v_net);
  v_left := v_pos.qty - v_qty;
  if v_left < 1e-6 then v_left := 0; end if;

  update public.rift_balances set sol = v_new_bal, updated_at = now() where user_id = v_uid;

  update public.rift_positions
  set qty = v_left,
      cost_sol = case when v_left = 0 then 0 else v_pos.cost_sol - v_cost end,
      realized_sol = v_pos.realized_sol + v_pnl,
      updated_at = now()
  where user_id = v_uid and token_key = p_token_key;

  insert into public.rift_trades (user_id, token_key, sym, side, sol, qty, price_usd, fee_sol, pnl_sol, idempotency_key)
  values (v_uid, p_token_key, v_pos.sym, 'sell', greatest(v_gross, 1e-9), v_qty, p_price_usd, v_fee, v_pnl, p_idem)
  returning * into v_trade;

  insert into public.rift_ledger_entries (user_id, kind, amount_sol, balance_after, idempotency_key)
  values (v_uid, 'sell', v_net, v_new_bal, p_idem);

  return jsonb_build_object('trade_id', v_trade.id, 'balance_sol', v_new_bal, 'pnl_sol', v_pnl, 'duplicate', false);
end;
$$;

create or replace function public.rift_leaderboard(p_limit int default 50)
returns table (handle text, pnl_sol numeric, trades bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select a.handle, coalesce(sum(t.pnl_sol), 0) as pnl_sol, count(t.id) as trades
  from public.rift_accounts a
  left join public.rift_trades t on t.user_id = a.user_id
  group by a.handle
  order by 2 desc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

revoke all on function public.rift_init_account(text) from public, anon;
revoke all on function public.rift_buy(text, text, numeric, numeric, numeric, numeric, text) from public, anon;
revoke all on function public.rift_sell(text, numeric, numeric, numeric, numeric, text) from public, anon;
revoke all on function public.rift_leaderboard(int) from public, anon;
grant execute on function public.rift_init_account(text) to authenticated;
grant execute on function public.rift_buy(text, text, numeric, numeric, numeric, numeric, text) to authenticated;
grant execute on function public.rift_sell(text, numeric, numeric, numeric, numeric, text) to authenticated;
grant execute on function public.rift_leaderboard(int) to authenticated;
