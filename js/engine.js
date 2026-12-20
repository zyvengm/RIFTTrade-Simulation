// Engine simulasi pasar RIFT + state pemain. Semua uang virtual.
import { CONFIG } from './config.js';
import { rnd, rint, pick, clamp, gauss, mulberry32, shortAddr } from './util.js';

const KEY = 'rift.save.v' + CONFIG.version;
let solUsd = CONFIG.solUsd, solSrc = 'fallback';
const SOL = () => solUsd;
// Harga SOL di-set sekali saat boot (harga asli), konstan sepanjang sesi supaya nilai posisi tidak melompat.
export function setSolUsd(p, src) { if (p > 1 && p < 100000) { solUsd = p; solSrc = src || 'live'; } }
export const solSource = () => solSrc;
// Saat akun cloud aktif, saldo & posisi dikelola server. Fitur yang hanya mengubah saldo secara lokal dimatikan.
let cloudLock = () => false;
export const setCloudLock = (fn) => { cloudLock = fn; };
const lockedErr = () => ({ ok: false, err: 'Not available on cloud accounts yet' });

// ---------- Nama token ----------
const A = ['Pepe', 'Doge', 'Moon', 'Rift', 'Void', 'Neon', 'Ghost', 'Pixel', 'Turbo', 'Chad', 'Wojak', 'Shiba', 'Nova', 'Cyber', 'Bonk', 'Frog', 'Cat', 'Gigachad', 'Sigma', 'Rekt', 'Based', 'Degen', 'Lunar', 'Purple', 'Shadow', 'Crown', 'King', 'Quantum', 'Zen', 'Blaze', 'Mega', 'Tiny', 'Wizard', 'Alpha', 'Meme', 'Hyper', 'Cosmic', 'Retro', 'Lord', 'Baby'];
const B = ['Coin', 'Inu', 'AI', 'Cat', 'Dog', 'Frog', 'Wif', 'Hat', 'Pump', 'Gem', 'Bot', 'Fi', 'Swap', 'Man', 'Bull', 'Bear', 'Rocket', 'Mind', 'Soul', 'Rat', 'Duck', 'Punk', 'Ape', 'Bird', 'Cult', 'Dao', 'Core', 'Sage', 'Mage', 'Knight'];
const PADS = ['Pump', 'Moonshot', 'Bonk', 'Boop', 'Believe', 'Mayhem', 'Bags', 'Studio'];

function genName() {
  const a = pick(A), b = pick(B);
  const name = a === b ? a : a + ' ' + b;
  let sym = (a + b).replace(/[^A-Za-z]/g, '').toUpperCase();
  sym = sym.slice(0, rint(3, 6));
  return { name, sym };
}

// ---------- State pemain ----------
function defaultState() {
  return {
    v: CONFIG.version,
    handle: 'Rifter' + rint(100, 999),
    displayName: '', bio: '', avatar: '', banner: '',
    balance: CONFIG.startBalance,
    startBalance: CONFIG.startBalance,
    positions: {}, trades: [], orders: [], alerts: [], watch: [],
    presets: [
      { slip: 30, fee: 0.0001, tip: 0.001, mev: 'off' },
      { slip: 20, fee: 0.0005, tip: 0.002, mev: 'red' },
      { slip: 10, fee: 0.001, tip: 0.005, mev: 'sec' },
    ],
    preset: 0,
    quickBuy: [0.01, 0.1, 0.5, 1],
    quick: 0.05,
    credits: 0, creatorRewards: 0,
    tasks: { day: new Date().toDateString(), vol: 0, trades: 0, claimed: {}, spun: false },
    copy: {}, follow: [], hidden: [], search: [],
    notif: { friendsCallouts: true, friendsTrades: true, newFollowers: true, leaderboard: true, priceAlerts: true, deposits: true, announce: true },
    bank: { usd: 0, acct: String(rint(100000000, 999999999)), txs: [], profile: null, fails: 0, lockUntil: 0 },
    launched: 0, createdAt: Date.now(), realized: 0, equity: [],
    settings: { quickButton: true, sound: false, lang: 'English' },
  };
}
export let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.v === CONFIG.version) return Object.assign(defaultState(), o);
    }
  } catch (e) { /* storage kosong atau diblokir */ }
  return defaultState();
}
let dirty = false;
export function save() { dirty = true; }
function flush() {
  if (!dirty) return;
  dirty = false;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* abaikan */ }
}
export function resetAccount() {
  S = defaultState();
  save(); flush(); emit('state');
}

// ---------- Event bus ----------
const subs = new Set();
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(type, data) { subs.forEach((f) => { try { f(type, data); } catch (e) { console.error(e); } }); }
const toasts = [];
export function toast(msg, kind = '') { emit('toast', { msg, kind }); }

// ---------- Pasar ----------
export const tokens = new Map();
export const callouts = [];
let nextId = 1;

function makeToken(opts = {}) {
  const { name, sym } = opts.name ? opts : genName();
  const id = 't' + nextId++;
  const risk = opts.risk ?? Math.pow(Math.random(), 1.4);
  const t = {
    id, name, sym, hue: rint(0, 360), seed: rint(1, 2 ** 30), born: Date.now(),
    launchpad: opts.launchpad || pick(PADS), creator: opts.creator || 'sys',
    mc: opts.mc ?? rnd(3200, 5600), supply: 1e9, ath: 0,
    status: 'new', rugged: false, risk,
    mood: 0, moodLeft: 0,
    holders: rint(3, 40), buys: 0, sells: 0, txs: 0, vol: 0, vol5: [],
    devPct: +(risk * 22 + rnd(0, 4)).toFixed(1),
    top10: +(14 + risk * 38 + rnd(0, 6)).toFixed(1),
    snipers: rint(0, 4 + Math.floor(risk * 8)), bundlers: +(risk * 14).toFixed(1),
    noMint: risk < 0.75 || Math.random() < 0.4, blacklist: risk > 0.8 && Math.random() < 0.6,
    burnt: Math.random() < 0.7, tax: risk > 0.7 ? rint(1, 5) : 0,
    candles: [], feed: [], social: { x: Math.random() < 0.7, web: Math.random() < 0.5, tg: Math.random() < 0.5 },
  };
  t.ath = t.mc;
  return t;
}

function stepToken(t, ts) {
  const age = (ts - t.born) / 1000;
  const prev = t.mc;
  if (t.rugged) {
    t.mc = Math.max(250, t.mc * (1 - rnd(0.004, 0.03)));
  } else {
    if (t.moodLeft-- <= 0) {
      t.mood = rnd(-0.012, 0.016) - t.risk * 0.004;
      t.moodLeft = rint(15, 70);
      if (Math.random() < 0.03) { t.mood = rnd(0.03, 0.06); t.moodLeft = rint(5, 14); } // pump
    }
    const young = age < 600;
    const sigma = (young ? 0.035 : 0.018) * (t.status === 'migrated' ? 0.8 : 1);
    let r = t.mood + gauss() * sigma;
    // tarikan balik supaya tidak liar tanpa batas
    if (t.mc > 400000) r -= 0.004;
    t.mc *= Math.exp(r);
    // rug pull
    if (age < 3600 && t.mc > 9000 && Math.random() < 0.00022 + t.risk * t.risk * 0.0009) {
      t.mc *= rnd(0.05, 0.2); t.rugged = true; t.devPct = 0;
    }
    t.mc = Math.max(600, t.mc);
  }
  if (t.mc > t.ath) t.ath = t.mc;
  if (!t.rugged) {
    if (t.mc >= CONFIG.bondMc) t.status = 'migrated';
    else if (t.status !== 'migrated') t.status = t.mc >= CONFIG.almostBondMc ? 'almost' : 'new';
  }
  // order flow
  const n = t.rugged ? rint(0, 2) : rint(0, Math.ceil(3 + Math.log10(t.mc)));
  let vol = 0;
  for (let i = 0; i < n; i++) {
    const up = (t.mc >= prev ? 0.58 : 0.42) > Math.random();
    const usd = Math.exp(rnd(2.2, 6.2)) * (t.mc > 50000 ? 2 : 1);
    vol += usd; up ? t.buys++ : t.sells++; t.txs++;
    if (t.feed.length < 40 || i === 0) {
      t.feed.unshift({ ts, side: up ? 'buy' : 'sell', usd, who: shortAddr(rint(1, 2 ** 30)), mc: t.mc });
      if (t.feed.length > 40) t.feed.pop();
    }
  }
  t.vol += vol; t.vol5.push(vol); if (t.vol5.length > 300) t.vol5.shift();
  t.holders = Math.max(3, Math.round(t.holders + (t.mc >= prev ? 1 : -0.4) * Math.random() * 2));
  // creator rewards untuk token milik pemain
  if (t.creator === 'you') S.creatorRewards += vol * 0.0003 / SOL();
  // candle 1 detik
  const o = t.candles.length ? t.candles[t.candles.length - 1].c : prev;
  const hi = Math.max(o, t.mc) * (1 + Math.random() * 0.01);
  const lo = Math.min(o, t.mc) * (1 - Math.random() * 0.01);
  t.candles.push({ t: Math.floor(ts / 1000) * 1000, o, h: hi, l: lo, c: t.mc, v: vol });
  if (t.candles.length > 1200) t.candles.shift();
}

function spawnInitial() {
  const now = Date.now();
  for (let i = 0; i < 64; i++) {
    const legacy = i < 14;
    const t = makeToken({ mc: legacy ? rnd(70000, 1800000) : rnd(3200, 5600) });
    const ageSec = legacy ? rint(3600 * 2, 3600 * 24 * 3) : rint(20, 1100);
    const sim = Math.min(ageSec, 900);
    t.born = now - ageSec * 1000;
    if (legacy) t.status = 'migrated';
    for (let k = sim; k > 0; k--) stepToken(t, now - k * 1000);
    t.vol *= legacy ? 6 : 1;
    tokens.set(t.id, t);
  }
}

function spawnOne() {
  const t = makeToken();
  tokens.set(t.id, t);
  prune();
  return t;
}
function prune() {
  if (tokens.size <= CONFIG.maxTokens) return;
  const keep = new Set([...Object.keys(S.positions), ...S.watch, ...S.orders.filter((o) => o.status === 'open').map((o) => o.tokenId)]);
  const list = [...tokens.values()].filter((t) => !keep.has(t.id)).sort((a, b) => (a.rugged === b.rugged ? a.born - b.born : a.rugged ? -1 : 1));
  while (tokens.size > CONFIG.maxTokens && list.length) tokens.delete(list.shift().id);
}

// ---------- Bot trader ----------
const HANDLES = ['Rambo', 'EdgyPrice', 'Yatomi', 'quanhoang', 'VQX000', 'honda', 'BABI', 'Just a Wolf', 'tao1', 'millyz', 'DiLduck', 'tiew', 'scvvm', 'Aven', 'MacPunk', 'ShadowFi', 'noodle', 'orca_x', 'kimchi', 'RektKing', 'DegenDao', 'ghostbid', 'sol_sensei', 'LunaTic', 'pixelape', 'frogwhale', 'alpha_zero', 'moonmilk', 'vault7', 'zenmaster'];
export const bots = HANDLES.map((h, i) => {
  const r = mulberry32(i * 7919 + 13);
  const win = 0.35 + r() * 0.5;
  return {
    id: 'b' + i, handle: h, hue: Math.floor(r() * 360), win, followers: Math.floor(r() * 5000),
    calls: 20 + Math.floor(r() * 400), avgX: +(1.5 + r() * 9).toFixed(2), hit: Math.round(40 + r() * 60),
    pnl: { '24H': (r() - 0.25) * 90 * win, '7D': (r() - 0.2) * 420 * win, '30D': (r() - 0.15) * 1400 * win },
    tr: Math.floor(r() * 900),
  };
});

function botCall() {
  const pool = [...tokens.values()].filter((t) => !t.rugged && t.status !== 'migrated');
  if (!pool.length) return;
  const t = pick(pool), b = pick(bots);
  const lines = ['aped in early, chart looks clean', 'dev locked, sending it', 'this one runs, trust me', 'quick flip incoming', 'new meta, sized up', 'holders growing fast, loading', 'volume is waking up', 'degen play, small size'];
  const c = { id: 'c' + Date.now() + Math.random(), bot: b.id, handle: b.handle, hue: b.hue, tokenId: t.id, sym: t.sym, name: t.name, mc0: t.mc, ts: Date.now(), text: pick(lines) };
  callouts.unshift(c);
  if (callouts.length > 60) callouts.pop();
  if (S.copy[b.id]) {
    const r = buy(t.id, S.copy[b.id].sol, 0, true);
    if (r.ok) toast('Copied @' + b.handle + ': bought ' + t.sym, 'ok');
  }
  emit('callout', c);
}

// ---------- Trading ----------
const liqSol = (t) => Math.max(4, (t.mc / SOL()) * 0.35);
export const price = (t) => t.mc / t.supply;
const nowDay = () => {
  const d = new Date().toDateString();
  if (S.tasks.day !== d) S.tasks = { day: d, vol: 0, trades: 0, claimed: {}, spun: false };
};
function awardVolume(usd) {
  nowDay();
  S.tasks.vol += usd; S.tasks.trades += 1;
  S.credits += Math.floor(usd / 100);
}

export function buy(tokenId, sol, presetIdx = S.preset, silent = false) {
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  const t = tokens.get(tokenId);
  const p = S.presets[presetIdx] || S.presets[0];
  if (!t) return { ok: false, err: 'Token not found' };
  if (!(sol > 0)) return { ok: false, err: 'Enter an amount' };
  const total = sol + p.fee + p.tip;
  if (total > S.balance + 1e-9) return { ok: false, err: S.balance <= 0 ? 'No funds left. Move SOL from your Bank back to Buying Power' : 'Insufficient balance' };
  const impact = clamp(sol / liqSol(t), 0, 0.9);
  if (impact * 100 > p.slip) return { ok: false, err: 'Slippage exceeded (' + (impact * 100).toFixed(1) + '% > ' + p.slip + '%)' };
  const fill = price(t) * (1 + impact);
  const fee = sol * 0.01 + p.fee + p.tip;
  const qty = ((sol - sol * 0.01) * SOL()) / fill;
  S.balance -= sol + p.fee + p.tip;
  const pos = S.positions[t.id] || (S.positions[t.id] = { qty: 0, costSol: 0, realized: 0, sym: t.sym, name: t.name, hue: t.hue, firstBuy: Date.now() });
  pos.qty += qty; pos.costSol += sol;
  t.mc *= 1 + impact * 0.7;
  const tr = { id: 'x' + Date.now() + Math.random(), tokenId: t.id, sym: t.sym, hue: t.hue, side: 'buy', sol, qty, price: fill, mc: t.mc, fee, pnl: null, ts: Date.now() };
  S.trades.unshift(tr); if (S.trades.length > 300) S.trades.pop();
  awardVolume(sol * SOL());
  save(); emit('trade', tr);
  if (!silent) toast('Bought ' + t.sym + ' for ' + sol + ' SOL', 'ok');
  return { ok: true, trade: tr };
}

export function sell(tokenId, pct, presetIdx = S.preset, silent = false) {
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  const t = tokens.get(tokenId);
  const pos = S.positions[tokenId];
  const p = S.presets[presetIdx] || S.presets[0];
  if (!pos || pos.qty <= 0) return { ok: false, err: 'No position' };
  const frac = clamp(pct, 1, 100) / 100;
  const qty = pos.qty * frac;
  const px = t ? price(t) : 0;
  const gross = (qty * px) / SOL();
  const impact = t ? clamp(gross / liqSol(t), 0, 0.9) : 0;
  const sslip = p.sellSlip ?? p.slip;
  if (impact * 100 > sslip && !t.rugged) return { ok: false, err: 'Slippage exceeded (' + (impact * 100).toFixed(1) + '% > ' + sslip + '%)' };
  const fill = px * (1 - impact);
  const proceeds = (qty * fill) / SOL();
  const fee = proceeds * 0.01 + p.fee + p.tip;
  const net = proceeds - fee;
  const cost = pos.costSol * frac;
  const pnl = net - cost;
  S.balance = Math.max(0, S.balance + net);
  pos.qty -= qty; pos.costSol -= cost; pos.realized += pnl; S.realized += pnl;
  if (t) t.mc *= 1 - impact * 0.7;
  const tr = { held: Date.now() - (pos.firstBuy || Date.now()), id: 'x' + Date.now() + Math.random(), tokenId, sym: pos.sym, hue: pos.hue, side: 'sell', sol: proceeds, qty, price: fill, mc: t ? t.mc : 0, fee, pnl, cost, ts: Date.now() };
  S.trades.unshift(tr); if (S.trades.length > 300) S.trades.pop();
  if (pos.qty < 1e-6) { pos.closed = true; pos.qty = 0; }
  awardVolume(proceeds * SOL());
  save(); emit('trade', tr);
  if (!silent) toast('Sold ' + pos.sym + ' ' + (pnl >= 0 ? '+' : '') + pnl.toFixed(3) + ' SOL', pnl >= 0 ? 'ok' : 'err');
  return { ok: true, trade: tr };
}

export function posValue(tokenId) {
  const pos = S.positions[tokenId]; const t = tokens.get(tokenId);
  if (!pos || !t) return 0;
  return (pos.qty * price(t)) / SOL();
}
export function portfolio() {
  let value = 0, cost = 0;
  for (const id in S.positions) { const p = S.positions[id]; if (p.qty > 0) { value += posValue(id); cost += p.costSol; } }
  return { value, cost, total: S.balance + value, unrealized: value - cost };
}

export function placeOrder(o) {
  const ord = Object.assign({ id: 'o' + Date.now() + Math.random(), status: 'open', ts: Date.now() }, o);
  S.orders.unshift(ord); save(); emit('state'); toast('Order placed', 'ok'); return ord;
}
export function cancelOrder(id) {
  const o = S.orders.find((x) => x.id === id); if (o && o.status === 'open') { o.status = 'cancelled'; save(); emit('state'); }
}
function checkOrders() {
  for (const o of S.orders) {
    if (o.status !== 'open') continue;
    const t = tokens.get(o.tokenId); if (!t) continue;
    let hit = false;
    if (o.type === 'buy') hit = t.mc <= o.trigMc;
    else if (o.type === 'tp') hit = t.mc >= o.trigMc;
    else if (o.type === 'sl') hit = t.mc <= o.trigMc;
    if (!hit) continue;
    const r = o.type === 'buy' ? buy(o.tokenId, o.sol, 0, true) : sell(o.tokenId, o.pct, 0, true);
    o.status = r.ok ? 'filled' : 'cancelled';
    toast('Order ' + (r.ok ? 'filled' : 'failed') + ': ' + t.sym, r.ok ? 'ok' : 'err');
    save(); emit('state');
  }
}
export function addAlert(a) {
  S.alerts.unshift(Object.assign({ id: 'a' + Date.now(), fired: false }, a)); save(); emit('state'); toast('Alert added', 'ok');
}
export function removeAlert(id) { S.alerts = S.alerts.filter((a) => a.id !== id); save(); emit('state'); }
function checkAlerts() {
  for (const a of S.alerts) {
    if (a.fired) continue;
    const t = tokens.get(a.tokenId); if (!t) continue;
    const v = a.rule.startsWith('mc') ? t.mc : price(t);
    const hit = a.rule.endsWith('up') ? v >= a.target : v <= a.target;
    if (hit) { a.fired = true; toast('Alert: ' + t.sym + ' hit your target', 'ok'); save(); emit('state'); }
  }
}
export function toggleWatch(id) {
  const i = S.watch.indexOf(id);
  if (i >= 0) S.watch.splice(i, 1); else S.watch.push(id);
  save(); emit('state');
  return i < 0;
}
export function toggleFollow(id) {
  const i = S.follow.indexOf(id);
  if (i >= 0) S.follow.splice(i, 1); else S.follow.push(id);
  save(); emit('state');
  return i < 0;
}
export function toggleCopy(botId, sol = 0.05) {
  if (S.copy[botId]) delete S.copy[botId]; else S.copy[botId] = { sol };
  save(); emit('state');
  return !!S.copy[botId];
}

export function launchToken({ name, sym, devBuy, platform }) {
  if (cloudLock()) return lockedErr();
  const cost = 0.02 + devBuy;
  if (!name || !sym) return { ok: false, err: 'Name and ticker are required' };
  if (cost > S.balance) return { ok: false, err: 'Insufficient balance' };
  S.balance -= 0.02;
  const t = makeToken({ name, sym: sym.toUpperCase(), creator: 'you', launchpad: platform, risk: 0.1, mc: 3500 });
  tokens.set(t.id, t);
  S.launched++;
  if (devBuy > 0) buy(t.id, devBuy, 0, true);
  save(); emit('state');
  return { ok: true, token: t };
}
// ---------- Bank (akun USD) ----------
// Tidak ada deposit: satu-satunya modal adalah CONFIG.startBalance. Bank hanya memindahkan dana milik pemain
// (Buying Power <-> bank, dikonversi dengan harga SOL asli) atau mengirimnya ke trader lain.
// Konversi hanya jalan bila harga SOL live berhasil diambil, supaya harga cadangan/basi tidak bisa dipakai mengakali kurs.
const cents = (n) => Math.round(n * 100) / 100;
function bankTx(type, usd, extra) {
  const b = S.bank;
  b.txs.unshift({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, usd, ts: Date.now(), bal: b.usd, ...extra });
  if (b.txs.length > 200) b.txs.length = 200;
}
// Gerbang: akun harus terdaftar dan UI harus sudah memverifikasi PIN (token sekali pakai, 30 detik).
let authTok = 0;
export function bankAuthorize() { authTok = Date.now() + 30000; }
function bankGate() {
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  if (!S.bank.profile) return { ok: false, err: 'Create your bank account first' };
  if (authTok < Date.now()) return { ok: false, err: 'PIN required' };
  return null;
}
function convGate() { return solSrc === 'live' ? null : { ok: false, err: 'Live SOL price unavailable. Reload when online to move funds between Bank and Buying Power' }; }
function bankDone(msg) { authTok = 0; save(); emit('state'); toast(msg, 'ok'); return { ok: true }; }
const fx = (n) => '$' + n.toFixed(2);
// Bank -> Buying Power (USD -> SOL). Dihitung sebagai modal, bukan profit.
export function bankFund(amount) {
  if (cloudLock()) return lockedErr();
  const gate = bankGate() || convGate(); if (gate) return gate;
  const usd = cents(amount);
  if (!(usd >= 1)) return { ok: false, err: 'Minimum is $1' };
  if (usd > S.bank.usd + 1e-9) return { ok: false, err: 'Insufficient bank balance' };
  const sol = usd / SOL();
  S.bank.usd = cents(S.bank.usd - usd); S.balance += sol; S.startBalance += sol;
  bankTx('fund', -usd, { sol });
  return bankDone('Moved ' + fx(usd) + ' to Buying Power');
}
// Buying Power -> Bank (SOL -> USD).
export function bankWithdraw(amount) {
  if (cloudLock()) return lockedErr();
  const gate = bankGate() || convGate(); if (gate) return gate;
  const usd = cents(amount);
  if (!(usd >= 1)) return { ok: false, err: 'Minimum is $1' };
  const sol = usd / SOL();
  if (sol > S.balance + 1e-9) return { ok: false, err: 'Insufficient Buying Power' };
  S.balance = Math.max(0, S.balance - sol); S.startBalance = Math.max(0, S.startBalance - sol);
  S.bank.usd = cents(S.bank.usd + usd);
  bankTx('withdraw', usd, { sol });
  return bankDone('Moved ' + fx(usd) + ' to bank');
}
// Transfer ke trader lain (bot) lewat handle.
export function bankSend(handle, amount, note) {
  const gate = bankGate(); if (gate) return gate;
  const h = String(handle || '').trim().replace(/^@/, '');
  const usd = cents(amount);
  if (!h) return { ok: false, err: 'Enter a recipient handle' };
  if (h.toLowerCase() === S.handle.toLowerCase()) return { ok: false, err: "You can't send to yourself" };
  const to = bots.find((b) => b.handle.toLowerCase() === h.toLowerCase());
  if (!to) return { ok: false, err: 'User @' + h + ' not found' };
  if (!(usd >= 1)) return { ok: false, err: 'Minimum is $1' };
  if (usd > S.bank.usd + 1e-9) return { ok: false, err: 'Insufficient bank balance' };
  S.bank.usd = cents(S.bank.usd - usd);
  bankTx('send', -usd, { to: to.handle, hue: to.hue, note: String(note || '').slice(0, 60) });
  return bankDone('Sent ' + fx(usd) + ' to @' + to.handle);
}
export function claimTask(key, credits) {
  nowDay();
  if (S.tasks.claimed[key]) return false;
  S.tasks.claimed[key] = true; S.credits += credits; save(); emit('state'); return true;
}
export function spin() {
  nowDay();
  if (S.tasks.spun) return null;
  S.tasks.spun = true;
  const prize = pick([5, 10, 10, 20, 50, 100]);
  S.credits += prize; save(); emit('state'); return prize;
}
export function claimCreator() {
  if (cloudLock()) return 0;
  const v = S.creatorRewards; if (v <= 0) return 0;
  S.balance += v; S.creatorRewards = 0; save(); emit('state'); return v;
}
export function myStats() {
  const closed = S.trades.filter((t) => t.side === 'sell');
  const wins = closed.filter((t) => t.pnl > 0).length;
  return { trades: S.trades.length, wins, winRate: closed.length ? (wins / closed.length) * 100 : 0, realizedSol: S.realized };
}
export function leaderboard(range = '24H') {
  const me = { id: 'me', handle: S.handle, hue: 280, me: true, pnl: S.realized * SOL(), win: myStats().winRate / 100, tr: S.trades.length };
  const rows = bots.map((b) => ({ ...b, pnl: b.pnl[range] * 1000 / 7 }));
  rows.push(me);
  rows.sort((a, b) => b.pnl - a.pnl);
  return rows;
}

// ---------- Loop ----------
let timer = null, tickN = 0;
export function tokenChange(t, secs) {
  const c = t.candles; if (!c.length) return 0;
  const i = Math.max(0, c.length - 1 - secs);
  return (t.mc / c[i].c - 1) * 100;
}
export function start() {
  if (tokens.size === 0) spawnInitial();
  if (timer) return;
  for (let i = 0; i < 6; i++) botCall();
  timer = setInterval(() => {
    tickN++;
    const ts = Date.now();
    for (const t of tokens.values()) stepToken(t, ts);
    if (tickN % rint(4, 8) === 0 || Math.random() < 0.12) spawnOne();
    if (tickN % 9 === 0) botCall();
    checkOrders(); checkAlerts();
    if (tickN % 4 === 0) { S.equity.push({ t: ts, v: portfolio().total * SOL() }); if (S.equity.length > 400) S.equity.shift(); }
    if (tickN % 5 === 0) flush();
    emit('tick');
  }, CONFIG.tickMs);
  window.addEventListener('beforeunload', () => { dirty = true; flush(); });
}
export const SOL_USD = () => solUsd;
export function listTokens(filter) { return [...tokens.values()].filter(filter || (() => true)); }
