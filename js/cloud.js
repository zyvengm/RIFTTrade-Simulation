// Sinkronisasi akun RIFT dengan Supabase (Auth + fungsi server).
// Server adalah sumber kebenaran harga, saldo, dan posisi: pasar ditarik lewat rift_market_state, dan order
// dieksekusi rift_market_buy / rift_market_sell. Klien tidak mengubah saldo sebelum server menjawab.
import { CONFIG } from './config.js';
import * as E from './engine.js';
import { hashStr } from './util.js';
import { makeCA } from './address.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
const POLL_MS = 3000;
let sb = null, user = null, offline = false, pending = 0, chain = Promise.resolve();
let poller = null, polling = false, marketGen = 0; // marketGen: jawaban yang datang setelah keluar akun dibuang
try { offline = sessionStorage.getItem('rift.offline') === '1'; } catch (e) { /* abaikan */ }
E.setCloudLock(() => !!user && !offline); // matikan fitur yang hanya mengubah saldo secara lokal (bank, launch, creator rewards)

export const enabled = () => !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
export const getUser = () => user;
export const isOffline = () => offline;
export const needsLogin = () => enabled() && !user && !offline;

async function client() {
  if (sb) return sb;
  const { createClient } = await import(SDK);
  sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  return sb;
}

export function goOffline() {
  offline = true;
  try { sessionStorage.setItem('rift.offline', '1'); } catch (e) { /* abaikan */ }
}

function cleanHandle(h) {
  const s = String(h || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 24);
  return s.length >= 3 ? s : 'Rifter' + Math.floor(100 + Math.random() * 900);
}

// Membuat akun game di server (saldo awal diberikan sekali). Aman dipanggil berulang.
async function ensureAccount() {
  const c = await client();
  let handle = cleanHandle((user.user_metadata && user.user_metadata.handle) || E.S.handle);
  for (let i = 0; i < 3; i++) {
    const { data, error } = await c.rpc('rift_init_account', { p_handle: handle });
    if (!error) { E.S.handle = data.handle; E.save(); return { ok: true }; }
    if (!/handle taken/i.test(error.message)) return { ok: false, err: error.message };
    handle = handle.slice(0, 20) + Math.floor(100 + Math.random() * 900);
  }
  return { ok: false, err: 'Could not reserve a username. Try another one' };
}

async function finish(c) {
  const r = await ensureAccount();
  if (!r.ok) { await c.auth.signOut(); user = null; return r; }
  offline = false;
  try { sessionStorage.removeItem('rift.offline'); } catch (e) { /* abaikan */ }
  await enterMarket();
  await pull(true);
  return { ok: true };
}

export async function signIn(email, password) {
  try {
    const c = await client();
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, err: error.message };
    user = data.user;
    return await finish(c);
  } catch (e) { return { ok: false, err: 'Cannot reach the account server' }; }
}

export async function signUp(email, password, handle) {
  try {
    const c = await client();
    const { data, error } = await c.auth.signUp({ email, password, options: { data: { handle: cleanHandle(handle) } } });
    if (error) return { ok: false, err: error.message };
    if (!data.session) return { ok: true, confirm: true }; // konfirmasi email aktif
    user = data.user;
    return await finish(c);
  } catch (e) { return { ok: false, err: 'Cannot reach the account server' }; }
}

export async function signOut() {
  try { const c = await client(); await c.auth.signOut(); } catch (e) { /* abaikan */ }
  user = null;
  leaveMarket();
  const S = E.S; // bersihkan data per-akun supaya tidak bocor ke akun berikutnya di browser ini
  S.trades.splice(0); S.positions = {}; S.orders = []; S.realized = 0; S.equity = [];
  S.balance = CONFIG.startBalance; S.startBalance = CONFIG.startBalance;
  E.resetWallets();
  E.S.inbox = []; E.S.followers = []; // notifikasi milik akun yang keluar tidak ikut ke akun berikutnya
  E.save();
}

export async function init() {
  if (!enabled()) return null;
  try {
    const c = await client();
    const { data } = await c.auth.getSession();
    user = (data.session && data.session.user) || null;
    c.auth.onAuthStateChange((_ev, session) => { user = (session && session.user) || null; });
    if (user) {
      const r = await ensureAccount();
      if (r.ok) { if (!offline) await enterMarket(); await pull(true); }
      else { E.toast(r.err, 'err'); await signOut(); }
    }
  } catch (e) {
    console.error(e);
    offline = true;
    E.toast('Cannot reach the account server. Playing offline', 'err');
  }
  return user;
}

// Daftar wallet di server (dibuat saat pertama kali). null = gagal dibaca.
async function fetchWallets(c) {
  const read = () => c.from('rift_wallets').select('*').order('created_at');
  let r = await read();
  if (!r.error && !r.data.length) {
    const init = await c.rpc('rift_wallet_init', { p_addr: E.walletAddress(E.S.wallet, 'solana') || makeCA('solana') });
    if (init.error) return null;
    r = await read();
  }
  return r.error ? null : r.data;
}

// Operasi wallet lewat fungsi server. Antre di belakang trade yang belum terkirim, lalu state ditarik ulang.
let walletBusy = false, walletGen = 0; // walletGen: hasil pull yang dimulai sebelum operasi wallet dibuang
export async function walletRpc(fn, args) {
  if (walletBusy) return { ok: false, err: 'Please wait a moment' };
  walletBusy = true; E.setWalletBusy(true);
  const job = chain.then(async () => {
    const c = await client();
    walletGen++;
    const { data, error } = await c.rpc(fn, args);
    walletGen++;
    if (error) return { ok: false, err: error.message };
    await pull(false);
    return { ok: true, data };
  }).catch((e) => { console.error(e); return { ok: false, err: 'Cannot reach the account server' }; });
  chain = job;
  const r = await job;
  walletBusy = false; E.setWalletBusy(false);
  E.refreshWallets();
  return r;
}

// Tarik saldo & posisi (dan riwayat trade bila full) dari server ke state lokal.
export async function pull(full = false) {
  if (!user) return false;
  const gen = walletGen;
  const c = await client();
  const wallets = await fetchWallets(c);
  const active = wallets && wallets.find((w) => w.is_active);
  if (active && active.id !== E.S.wallet) full = true; // wallet aktif berubah: riwayat trade ikut ditarik
  const q = [
    c.from('rift_balances').select('sol').maybeSingle(),
    c.from('rift_positions').select('token_key,sym,qty,cost_sol,realized_sol'),
  ];
  if (full) {
    let tq = c.from('rift_trades').select('id,token_key,sym,side,sol,qty,price_usd,fee_sol,pnl_sol,created_at').order('created_at', { ascending: false }).limit(100);
    if (active) tq = tq.eq('wallet_id', active.id);
    q.push(tq);
  }
  const [b, p, t] = await Promise.all(q);
  if (!wallets || b.error || p.error || (t && t.error) || gen !== walletGen) return false;
  if (pending > 0) return false; // ada trade baru yang belum terkirim; tarik ulang nanti
  E.syncWallets(wallets);
  const S = E.S;
  if (b.data) S.balance = +b.data.sol;
  const seen = new Set();
  let realized = 0;
  for (const r of p.data) {
    seen.add(r.token_key); realized += +r.realized_sol;
    const pos = S.positions[r.token_key] || (S.positions[r.token_key] = { sym: r.sym, name: r.sym, hue: hashStr(r.sym) % 360, firstBuy: Date.now(), realized: 0, qty: 0, costSol: 0 });
    pos.qty = +r.qty; pos.costSol = +r.cost_sol; pos.realized = +r.realized_sol;
    if (pos.qty > 0) delete pos.closed; else pos.closed = true;
  }
  for (const k of Object.keys(S.positions)) {
    if (!seen.has(k)) { const o = S.positions[k]; o.qty = 0; o.costSol = 0; o.closed = true; }
  }
  S.realized = realized;
  if (t) {
    S.trades.splice(0, S.trades.length, ...t.data.map((r) => ({
      id: r.id, tokenId: r.token_key, sym: r.sym, hue: hashStr(r.sym) % 360, side: r.side,
      sol: +r.sol, qty: +r.qty, price: +r.price_usd, mc: 0, fee: +r.fee_sol,
      pnl: r.pnl_sol == null ? null : +r.pnl_sol, ts: Date.parse(r.created_at),
    })));
  }
  E.save();
  return true;
}

// ---------- Pasar server ----------
async function pollMarket(hist = false) {
  if (!user || offline || polling) return;
  polling = true;
  const gen = marketGen;
  try {
    const c = await client();
    const { data, error } = await c.rpc('rift_market_state', { p_hist: hist || !E.tokens.size });
    if (!error && data && gen === marketGen) E.applyMarket(data.tokens, data.now);
  } catch (e) { console.error(e); }
  polling = false;
}

async function enterMarket() {
  E.setServerMarket({ trade });
  await pollMarket(true);
  if (!poller) poller = setInterval(() => { if (!document.hidden) pollMarket(); }, POLL_MS);
}

function leaveMarket() {
  clearInterval(poller); poller = null; marketGen++;
  E.setServerMarket(null);
}

// Antre di belakang operasi lain supaya urutan trade dan perpindahan wallet terjaga.
function trade(side, a) {
  if (!user) { location.hash = '#/login'; return Promise.reject(new Error('Session expired. Sign in again')); }
  const args = { p_token: a.token, p_quote: a.quote, p_slip: a.slip, p_extra: Math.min(1, Math.max(0, a.extra)), p_sol_usd: E.SOL_USD(), p_idem: 'tr:' + crypto.randomUUID() };
  if (side === 'buy') args.p_sol = a.sol; else args.p_pct = a.pct;
  pending++;
  const job = chain.then(async () => {
    const c = await client();
    walletGen++;
    let r = await c.rpc('rift_market_' + side, args);
    // jaringan putus: kirim ulang sekali dengan kunci yang sama, server tidak akan mengeksekusinya dua kali
    if (r.error && /fetch|network/i.test(r.error.message)) r = await c.rpc('rift_market_' + side, args);
    walletGen++;
    if (r.error) throw new Error(/fetch|network/i.test(r.error.message) ? 'Cannot reach the account server' : r.error.message);
    return r.data;
  });
  const settled = () => { pending--; if (pending === 0) pull(false).catch((e) => console.error(e)); };
  chain = job.then(() => {}, () => {});
  job.then(settled, settled);
  return job;
}

export function start() {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && poller) pollMarket(); });
}
