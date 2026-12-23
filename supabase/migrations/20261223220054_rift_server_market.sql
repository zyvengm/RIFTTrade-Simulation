-- Pasar di server: harga, slippage, fee, PnL dan eksekusi dihitung di sini. Klien hanya meminta "beli X SOL" / "jual Y%".
-- Semua harga dalam SOL (pool constant-product), jadi kurs USD dari klien tidak mempengaruhi hasil trade.
create table public.rift_market (
  id text primary key check (char_length(id) between 1 and 64),
  sym text not null check (char_length(sym) between 1 and 16),
  name text not null,
  seed int not null,
  born timestamptz not null default now(),
  sol_res numeric not null check (sol_res > 0),
  tok_res numeric not null check (tok_res > 0),
  risk double precision not null,
  mood double precision not null default 0,
  mood_until timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','almost','migrated')),
  rugged_at timestamptz,
  ath_sol numeric not null default 0,
  hist jsonb not null default '[]'
);
create table public.rift_market_clock (one boolean primary key default true check (one), ticked_at timestamptz not null);
insert into public.rift_market_clock (ticked_at) values (now());
alter table public.rift_market enable row level security;
alter table public.rift_market_clock enable row level security;
revoke all on public.rift_market, public.rift_market_clock from anon, authenticated;
alter table public.rift_trades add column price_sol numeric;
insert into public.rift_config (key, value) values ('bond_mc_sol', 460);

-- Token baru: market cap p_mc SOL, pool berisi 35% dari nilai itu.
create function public.rift_market_spawn(p_mc numeric, p_age interval, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b58 constant text := '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  a constant text[] := array['Pepe','Doge','Moon','Rift','Void','Neon','Ghost','Pixel','Turbo','Chad','Wojak','Shiba','Nova','Cyber','Bonk','Frog','Cat','Sigma','Rekt','Based','Degen','Lunar','Purple','Shadow','Crown','King','Quantum','Zen','Blaze','Mega','Tiny','Wizard','Alpha','Meme','Hyper','Cosmic','Retro','Lord','Baby'];
  b constant text[] := array['Coin','Inu','AI','Cat','Dog','Frog','Wif','Hat','Pump','Gem','Bot','Fi','Swap','Man','Bull','Bear','Rocket','Mind','Soul','Rat','Duck','Punk','Ape','Bird','Cult','Dao','Core','Sage','Mage','Knight'];
  x text := a[1 + floor(random() * array_length(a, 1))]; y text := b[1 + floor(random() * array_length(b, 1))];
  v_id text := ''; v_tok numeric := 350000000; i int;
begin
  for i in 1..40 loop v_id := v_id || substr(b58, 1 + floor(random() * 58)::int, 1); end loop;
  insert into public.rift_market (id, sym, name, seed, born, sol_res, tok_res, risk, status, ath_sol)
  values (v_id || 'pump', left(upper(x || y), 3 + floor(random() * 4)::int), x || ' ' || y, 1 + floor(random() * 1000000000)::int,
          now() - p_age, p_mc * v_tok / 1000000000, v_tok, power(random(), 1.4), p_status, p_mc);
end; $$;

-- Token yang masih dipegang pemain (wallet mana pun) tidak boleh dibuang.
create function public.rift_market_held(p_id text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rift_positions where token_key = p_id and qty > 0)
      or exists (select 1 from public.rift_wallets w, jsonb_array_elements(w.positions) e where e->>'token_key' = p_id and (e->>'qty')::numeric > 0);
$$;

-- Menggerakkan pasar sesuai waktu yang sudah lewat. Dipanggil oleh setiap permintaan; hanya satu yang benar-benar bekerja.
create function public.rift_market_tick() returns void language plpgsql security definer set search_path = '' as $$
declare v_last timestamptz; v_n double precision; v_bond numeric; v_alive int;
begin
  select ticked_at into v_last from public.rift_market_clock where one for update skip locked;
  if not found then return; end if;
  v_n := floor(extract(epoch from now() - v_last));
  if v_n < 1 then return; end if;
  update public.rift_market_clock set ticked_at = now() where one;
  v_n := least(v_n, 120);
  select value into v_bond from public.rift_config where key = 'bond_mc_sol';

  update public.rift_market set
    mood = case when random() < 0.03 then 0.03 + random() * 0.03 else random() * 0.028 - 0.012 - risk * 0.004 end,
    mood_until = now() + make_interval(secs => 8 + random() * 60)
  where mood_until <= now();

  with cur as (
    select id, (sol_res / tok_res * 1000000000)::double precision as mc, born, status, risk, mood, rugged_at,
           sqrt(-2 * ln(greatest(random(), 1e-12))) * cos(2 * pi() * random()) as g
    from public.rift_market
  ), mv as (
    select id, mc,
      (rugged_at is null and born > now() - interval '1 hour' and mc > 60
        and random() < 1 - power(1 - (0.00022 + risk * risk * 0.0009), v_n)) as rug,
      case when rugged_at is not null then exp(-0.015 * v_n)
           else exp(greatest(-0.7, least(0.7,
             mood * v_n + g * (case when born > now() - interval '10 minutes' then 0.035 else 0.018 end)
                            * (case when status = 'migrated' then 0.8 else 1 end) * sqrt(v_n)
             - case when mc > 2700 then 0.004 * v_n else 0 end))) end as f
    from cur
  ), fin as (
    select id, rug, greatest(case when rug then f * (0.05 + random() * 0.15) else f end, 4 / mc)::numeric as f from mv
  )
  update public.rift_market m set
    sol_res = m.sol_res * sqrt(fin.f), tok_res = m.tok_res / sqrt(fin.f),
    rugged_at = case when fin.rug then now() else m.rugged_at end
  from fin where fin.id = m.id;

  update public.rift_market set
    ath_sol = greatest(ath_sol, sol_res / tok_res * 1000000000),
    status = case when rugged_at is not null then status
                  when sol_res / tok_res * 1000000000 >= v_bond or status = 'migrated' then 'migrated'
                  when sol_res / tok_res * 1000000000 >= v_bond * 0.65 then 'almost' else 'new' end,
    hist = (case when jsonb_array_length(hist) >= 240 then hist - 0 else hist end)
           || jsonb_build_array(jsonb_build_array(floor(extract(epoch from now())), sol_res / tok_res));

  delete from public.rift_market m where m.id in (
    select id from public.rift_market where rugged_at < now() - interval '10 minutes'
    union
    (select id from public.rift_market order by born desc offset 80)
  ) and not public.rift_market_held(m.id);

  select count(*) into v_alive from public.rift_market where rugged_at is null;
  while v_alive < 60 loop
    perform public.rift_market_spawn((21 + random() * 16)::numeric, interval '0', 'new');
    v_alive := v_alive + 1;
  end loop;
end; $$;

-- p_hist = true hanya untuk pemuatan pertama (riwayat harga untuk grafik).
create function public.rift_market_state(p_hist boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  perform public.rift_market_tick();
  return jsonb_build_object('now', floor(extract(epoch from now())), 'tokens', (
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'sym', sym, 'name', name, 'seed', seed, 'born', floor(extract(epoch from born)),
      's', sol_res, 't', tok_res, 'risk', round(risk::numeric, 3), 'status', status, 'rug', rugged_at is not null, 'ath', ath_sol)
      || case when p_hist then jsonb_build_object('hist', hist) else '{}'::jsonb end), '[]'::jsonb)
    from public.rift_market));
end; $$;

-- Hasil trade yang dikirim balik ke klien.
create function public.rift_trade_result(p_uid uuid, p_trade uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'trade', to_jsonb(t) - 'user_id' - 'idempotency_key',
    'balance_sol', (select sol from public.rift_balances where user_id = p_uid),
    'position', (select jsonb_build_object('qty', qty, 'cost_sol', cost_sol, 'realized_sol', realized_sol) from public.rift_positions where user_id = p_uid and token_key = t.token_key),
    'pool', (select jsonb_build_object('s', sol_res, 't', tok_res) from public.rift_market where id = t.token_key))
  from public.rift_trades t where t.id = p_trade and t.user_id = p_uid;
$$;

-- p_quote: harga (SOL per token) yang dilihat pemain. p_slip: batas slippage (%) terhadap harga itu.
-- p_extra: fee prioritas + tip pilihan pemain (hanya menambah biaya).
create function public.rift_market_buy(p_token text, p_sol numeric, p_quote numeric, p_slip numeric, p_extra numeric, p_sol_usd numeric, p_idem text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_bps numeric; v_max numeric; v_bal numeric; v_m public.rift_market;
  v_in numeric; v_qty numeric; v_fill numeric; v_fee numeric; v_new numeric; v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_idem is null or char_length(p_idem) not between 1 and 80 then raise exception 'invalid idempotency key' using errcode = '22023'; end if;
  p_extra := coalesce(p_extra, 0);
  if p_sol is null or not (p_sol >= 0.001) or not (p_extra between 0 and 1) or p_quote is null or not (p_quote > 0)
     or p_slip is null or not (p_slip between 0 and 100) or p_sol_usd is null or not (p_sol_usd between 1 and 100000) then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  select value into v_bps from public.rift_config where key = 'fee_bps';
  select value into v_max from public.rift_config where key = 'max_trade_sol';
  if p_sol > v_max then raise exception 'trade too large' using errcode = '22023'; end if;

  select sol into v_bal from public.rift_balances where user_id = v_uid for update;
  if not found then raise exception 'account not initialised' using errcode = 'P0002'; end if;
  select id into v_id from public.rift_trades where user_id = v_uid and idempotency_key = p_idem;
  if found then return public.rift_trade_result(v_uid, v_id); end if;
  if p_sol + p_extra > v_bal + 1e-9 then raise exception 'Insufficient balance' using errcode = '23514'; end if;

  perform public.rift_market_tick();
  select * into v_m from public.rift_market where id = p_token for update;
  if not found then raise exception 'Token not found' using errcode = 'P0002'; end if;

  v_in := p_sol * (1 - v_bps / 10000);
  v_qty := trunc(v_m.tok_res * v_in / (v_m.sol_res + v_in), 12);
  if v_qty <= 0 then raise exception 'invalid amount' using errcode = '22023'; end if;
  v_fill := v_in / v_qty;
  if v_fill > p_quote * (1 + p_slip / 100) then
    raise exception 'Slippage exceeded (% > %)', round((v_fill / p_quote - 1) * 100, 1) || '%', p_slip || '%' using errcode = '23514';
  end if;
  v_fee := p_sol * v_bps / 10000 + p_extra;
  v_new := greatest(0, v_bal - p_sol - p_extra);

  update public.rift_market set sol_res = sol_res + v_in, tok_res = tok_res - v_qty where id = p_token;
  update public.rift_balances set sol = v_new, updated_at = now() where user_id = v_uid;
  insert into public.rift_positions (user_id, token_key, sym, qty, cost_sol) values (v_uid, p_token, v_m.sym, v_qty, p_sol)
  on conflict (user_id, token_key) do update set qty = public.rift_positions.qty + excluded.qty,
    cost_sol = public.rift_positions.cost_sol + excluded.cost_sol, updated_at = now();
  insert into public.rift_trades (user_id, token_key, sym, side, sol, qty, price_usd, price_sol, fee_sol, idempotency_key)
  values (v_uid, p_token, v_m.sym, 'buy', p_sol, v_qty, v_fill * p_sol_usd, v_fill, v_fee, p_idem) returning id into v_id;
  insert into public.rift_ledger_entries (user_id, kind, amount_sol, balance_after, idempotency_key)
  values (v_uid, 'buy', -(p_sol + p_extra), v_new, p_idem);
  return public.rift_trade_result(v_uid, v_id);
end; $$;

create function public.rift_market_sell(p_token text, p_pct numeric, p_quote numeric, p_slip numeric, p_extra numeric, p_sol_usd numeric, p_idem text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_bps numeric; v_bal numeric; v_m public.rift_market; v_pos public.rift_positions;
  v_qty numeric; v_gross numeric; v_fill numeric; v_fee numeric; v_net numeric; v_cost numeric; v_pnl numeric; v_left numeric; v_new numeric; v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_idem is null or char_length(p_idem) not between 1 and 80 then raise exception 'invalid idempotency key' using errcode = '22023'; end if;
  p_extra := coalesce(p_extra, 0);
  if p_pct is null or not (p_pct between 1 and 100) or not (p_extra between 0 and 1) or p_quote is null or not (p_quote > 0)
     or p_slip is null or not (p_slip between 0 and 100) or p_sol_usd is null or not (p_sol_usd between 1 and 100000) then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  select value into v_bps from public.rift_config where key = 'fee_bps';
  select sol into v_bal from public.rift_balances where user_id = v_uid for update;
  if not found then raise exception 'account not initialised' using errcode = 'P0002'; end if;
  select id into v_id from public.rift_trades where user_id = v_uid and idempotency_key = p_idem;
  if found then return public.rift_trade_result(v_uid, v_id); end if;

  perform public.rift_market_tick();
  select * into v_pos from public.rift_positions where user_id = v_uid and token_key = p_token for update;
  if not found or v_pos.qty <= 0 then raise exception 'No position' using errcode = 'P0002'; end if;
  select * into v_m from public.rift_market where id = p_token for update;
  if not found then raise exception 'Token not found' using errcode = 'P0002'; end if;

  v_qty := case when p_pct = 100 then v_pos.qty else trunc(v_pos.qty * p_pct / 100, 12) end;
  v_gross := v_m.sol_res * v_qty / (v_m.tok_res + v_qty);
  v_fill := v_gross / v_qty;
  -- token yang sudah rug boleh dijual berapa pun harganya
  if v_m.rugged_at is null and v_fill < p_quote * (1 - p_slip / 100) then
    raise exception 'Slippage exceeded (% > %)', round((1 - v_fill / p_quote) * 100, 1) || '%', p_slip || '%' using errcode = '23514';
  end if;
  v_fee := v_gross * v_bps / 10000 + p_extra;
  v_net := v_gross - v_fee;
  if v_bal + v_net < 0 then raise exception 'Insufficient balance for fees' using errcode = '23514'; end if;
  v_cost := v_pos.cost_sol * v_qty / v_pos.qty;
  v_pnl := v_net - v_cost;
  v_new := v_bal + v_net;
  v_left := v_pos.qty - v_qty;
  if v_left < 1e-6 then v_left := 0; end if;

  update public.rift_market set sol_res = greatest(sol_res - v_gross, 1e-9), tok_res = tok_res + v_qty where id = p_token;
  update public.rift_balances set sol = v_new, updated_at = now() where user_id = v_uid;
  update public.rift_positions set qty = v_left, cost_sol = case when v_left = 0 then 0 else greatest(0, v_pos.cost_sol - v_cost) end,
    realized_sol = v_pos.realized_sol + v_pnl, updated_at = now() where user_id = v_uid and token_key = p_token;
  insert into public.rift_trades (user_id, token_key, sym, side, sol, qty, price_usd, price_sol, fee_sol, pnl_sol, idempotency_key)
  values (v_uid, p_token, v_pos.sym, 'sell', greatest(v_gross, 1e-9), v_qty, greatest(v_fill * p_sol_usd, 1e-12), v_fill, v_fee, v_pnl, p_idem) returning id into v_id;
  insert into public.rift_ledger_entries (user_id, kind, amount_sol, balance_after, idempotency_key)
  values (v_uid, 'sell', v_net, v_new, p_idem);
  return public.rift_trade_result(v_uid, v_id);
end; $$;

revoke all on function public.rift_market_spawn(numeric, interval, text), public.rift_market_held(text), public.rift_market_tick(),
  public.rift_trade_result(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rift_market_state(boolean), public.rift_market_buy(text, numeric, numeric, numeric, numeric, numeric, text),
  public.rift_market_sell(text, numeric, numeric, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.rift_market_state(boolean), public.rift_market_buy(text, numeric, numeric, numeric, numeric, numeric, text),
  public.rift_market_sell(text, numeric, numeric, numeric, numeric, numeric, text) to authenticated;

-- Isi awal. Token yang sudah dipegang pemain masuk pasar dengan harga sama dengan harga beli rata-ratanya.
insert into public.rift_market (id, sym, name, seed, born, sol_res, tok_res, risk, status, ath_sol)
select token_key, max(sym), max(sym), abs(hashtext(token_key) % 1000000000) + 1, now() - interval '1 hour',
       greatest(sum(cost_sol) / sum(qty), 1e-12) * 350000000, 350000000, 0.2, 'new', greatest(sum(cost_sol) / sum(qty), 1e-12) * 1000000000
from (
  select token_key, sym, qty, cost_sol from public.rift_positions where qty > 0
  union all
  select e->>'token_key', e->>'sym', (e->>'qty')::numeric, (e->>'cost_sol')::numeric
  from public.rift_wallets w, jsonb_array_elements(w.positions) e where (e->>'qty')::numeric > 0
) p group by token_key;
select public.rift_market_spawn((500 + random() * 11000)::numeric, make_interval(secs => 7200 + random() * 250000), 'migrated') from generate_series(1, 14);
select public.rift_market_spawn((21 + random() * 16)::numeric, make_interval(secs => 20 + random() * 1000), 'new') from generate_series(1, 50);
