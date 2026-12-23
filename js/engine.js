// Engine simulasi pasar RIFT + state pemain. Semua uang virtual.
import { CONFIG } from './config.js';
import { makeCA, reserveCA } from './address.js';
import { rnd, rint, pick, clamp, gauss, mulberry32, shortAddr, hashStr } from './util.js';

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
    positions: {}, held: {}, trades: [], orders: [], alerts: [], watch: [],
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
    sent: [], // riwayat pengiriman SOL ke trader lain (lihat sendFunds)
    launched: 0, createdAt: Date.now(), realized: 0, equity: [],
    settings: { quickButton: true, sound: false, lang: 'English' },
  };
}

// ---------- Multi-wallet ----------
// Wallet aktif memakai field S.balance / positions / trades / orders / realized / equity seperti biasa, jadi semua
// layar dan logika trading tetap bekerja tanpa diubah. Data wallet lain disimpan di S.wallets[i].data dan ditukar
// masuk saat berpindah wallet. Order limit milik wallet yang tidak aktif ditunda sampai wallet itu dipilih lagi.
const WF = ['balance', 'startBalance', 'positions', 'trades', 'orders', 'realized', 'equity'];
export const MAX_WALLETS = 10;
function blankData() { return { balance: 0, startBalance: 0, positions: {}, trades: [], orders: [], realized: 0, equity: [] }; }
const kindOf = (w) => w.kind || 'solana'; // 'solana' (bisa dipakai trading) atau 'evm' (alamat saja, saldo selalu 0)
const usable = (w) => kindOf(w) === 'solana' && !w.archived;
function newWallet(name, pub, chain = 'solana') {
  const kind = chain === 'solana' ? 'solana' : 'evm';
  const addrs = kind === 'solana' ? { solana: makeCA('solana') } : { evm: makeCA('ethereum') };
  return { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, kind, chain, pub: !!pub, hue: rint(0, 360), born: Date.now(), addrs, data: null };
}
function ensureWallets(s) {
  if (!Array.isArray(s.wallets) || !s.wallets.length) { const w = newWallet('Wallet 1', true); w.id = 'w1'; s.wallets = [w]; s.wallet = 'w1'; }
  if (!Array.isArray(s.removed)) s.removed = []; // wallet yang dihapus, bisa dipulihkan dengan private key simulasinya
  if (!s.wallets.some((w) => w.id === s.wallet)) s.wallet = (s.wallets.find(usable) || s.wallets[0]).id;
  for (const w of s.wallets) for (const a of Object.values(w.addrs || {})) reserveCA(a);
  return s;
}
export let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.v === CONFIG.version) {
        const s = Object.assign(defaultState(), o);
        delete s.bank; // sistem Bank sudah dihapus; buang data lama dari save yang ada
        return ensureWallets(s);
      }
    }
  } catch (e) { /* storage kosong atau diblokir */ }
  return ensureWallets(defaultState());
}
let dirty = false;
export function save() { dirty = true; }
function flush() {
  if (!dirty) return;
  dirty = false;
  if (tokens.size && !server) snapshotHeld(); // S.held milik pasar lokal
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* abaikan */ }
}
export function resetAccount() {
  S = ensureWallets(defaultState());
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
function makeToken(opts = {}) {
  const { name, sym } = opts.name ? opts : genName();
  const launchpad = opts.launchpad || pick(PADS), chain = 'solana'; // seluruh pasar simulasi ada di Solana
  const ca = makeCA(chain, launchpad);
  const risk = opts.risk ?? Math.pow(Math.random(), 1.4);
  const t = {
    id: ca, ca, chain, name, sym, hue: rint(0, 360), seed: rint(1, 2 ** 30), born: Date.now(),
    launchpad, creator: opts.creator || 'sys',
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
  const vf = t.vf || 1; // faktor volatilitas: token dari data asli dengan market cap besar bergerak jauh lebih tenang
  if (t.rugged) {
    t.mc = Math.max(250, t.mc * (1 - rnd(0.004, 0.03)));
  } else {
    if (t.moodLeft-- <= 0) {
      t.mood = (rnd(-0.012, 0.016) - t.risk * 0.004) * vf;
      t.moodLeft = rint(15, 70);
      if (Math.random() < 0.03) { t.mood = rnd(0.03, 0.06) * vf; t.moodLeft = rint(5, 14); } // pump
    }
    const young = age < 600;
    const sigma = (young ? 0.035 : 0.018) * (t.status === 'migrated' ? 0.8 : 1) * vf;
    let r = t.mood + gauss() * sigma;
    // tarikan balik supaya tidak liar tanpa batas (token simulasi saja)
    if (t.mc > 400000 && !t.ext) r -= 0.004;
    // token dari data asli: ditarik pelan ke market cap asli terbaru
    if (t.anchor) r -= 0.0015 * Math.log(t.mc / t.anchor);
    t.mc *= Math.exp(r);
    // rug pull (token dari data asli tidak pernah di-rug)
    if (!t.ext && age < 3600 && t.mc > 9000 && Math.random() < 0.00022 + t.risk * t.risk * 0.0009) {
      t.mc *= rnd(0.05, 0.2); t.rugged = true; t.devPct = 0;
    }
    t.mc = Math.max(600, t.mc);
  }
  if (t.mc > t.ath) t.ath = t.mc;
  if (!t.rugged) {
    if (t.mc >= CONFIG.bondMc) t.status = 'migrated';
    else if (t.status !== 'migrated') t.status = t.mc >= CONFIG.almostBondMc ? 'almost' : 'new';
  }
  orderFlow(t, prev, ts);
}

// Order flow, volume, dan candle 1 detik (kosmetik). Dipakai pasar lokal maupun pasar server.
function orderFlow(t, prev, ts) {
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

// ---------- Pasar server (akun cloud) ----------
// Harga, slippage, fee, PnL dan eksekusi ditentukan database (lihat supabase/migrations/*_rift_server_market.sql).
// Klien hanya menggambar pool yang dikirim server dan meminta "beli X SOL" / "jual Y%".
let server = null; // { trade(side, args) -> Promise<hasil server> } saat akun cloud aktif
export const serverMarket = () => !!server;
export function setServerMarket(api) {
  if (!server === !api) { server = api; return; }
  server = api;
  tokens.clear(); callouts.length = 0; inflight.clear();
  if (!api) { spawnInitial(); restoreHeld(); }
  emit('state');
}

const poolMc = (s, t) => (s / t) * 1e9 * SOL();

function buildServer(r, offset) {
  const rand = mulberry32(r.seed), ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const risk = +r.risk, mc = poolMc(+r.s, +r.t), born = r.born * 1000 + offset, now = Date.now();
  const holders = ri(3, 40) + Math.floor(Math.sqrt(mc) / 2);
  const t = {
    id: r.id, ca: r.id, chain: 'solana', name: r.name, sym: r.sym, hue: ri(0, 360), seed: r.seed, born,
    launchpad: PADS[ri(0, PADS.length - 1)], creator: 'sys', mc, supply: 1e9, ath: 0, status: r.status, rugged: !!r.rug, risk,
    mood: 0, moodLeft: 0, holders, buys: 0, sells: 0, txs: 0, vol: 0, vol5: [],
    devPct: r.rug ? 0 : +(risk * 22 + rand() * 4).toFixed(1), top10: +(14 + risk * 38 + rand() * 6).toFixed(1),
    snipers: ri(0, 4 + Math.floor(risk * 8)), bundlers: +(risk * 14).toFixed(1),
    noMint: risk < 0.75 || rand() < 0.4, blacklist: risk > 0.8 && rand() < 0.6, burnt: rand() < 0.7, tax: risk > 0.7 ? ri(1, 5) : 0,
    candles: [], feed: [], social: { x: rand() < 0.7, web: rand() < 0.5, tg: rand() < 0.5 },
  };
  reserveCA(t.ca);
  // Candle awal: titik harga server (hist), diisi per detik; bagian yang lebih tua disintesis dari seed token.
  const pts = (r.hist || []).map(([ts, p]) => [ts * 1000 + offset, p * 1e9 * SOL()]);
  pts.push([now, mc]);
  const from = Math.max(Math.min(born, now), now - 900e3), closes = [];
  let px = pts[0][1];
  for (let ts = pts[0][0] - 1000; ts >= from; ts -= 1000) { px *= Math.exp((rand() - 0.5) * 0.03); closes.push([ts, px]); }
  closes.reverse();
  for (let i = 0, ts = Math.max(pts[0][0], from); ts <= now; ts += 1000) {
    while (i < pts.length - 2 && pts[i + 1][0] <= ts) i++;
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)], f = b[0] > a[0] ? clamp((ts - a[0]) / (b[0] - a[0]), 0, 1) : 1;
    closes.push([ts, Math.exp(Math.log(a[1]) + f * (Math.log(b[1]) - Math.log(a[1])))]);
  }
  let prev = closes.length ? closes[0][1] : mc;
  for (const [ts, c] of closes) {
    t.candles.push({ t: Math.floor(ts / 1000) * 1000, o: prev, h: Math.max(prev, c) * (1 + rand() * 0.006), l: Math.min(prev, c) * (1 - rand() * 0.006), c, v: Math.exp(2 + rand() * 4) });
    prev = c;
  }
  const age = Math.max(1, (now - born) / 1000);
  t.txs = Math.round(Math.min(age, 3600) * (1 + rand() * 2)); t.buys = Math.round(t.txs * 0.52); t.sells = t.txs - t.buys;
  t.vol = t.txs * (80 + rand() * 120);
  return t;
}

function setPool(t, pool) {
  t.pool = { s: +pool.s, t: +pool.t };
  t.mc = poolMc(t.pool.s, t.pool.t);
  t.liqUsd = t.pool.s * 2 * SOL();
}

// rows: hasil rift_market_state. now: jam server (detik).
export function applyMarket(rows, now) {
  if (!server) return;
  const offset = Date.now() - now * 1000, seen = new Set();
  for (const r of rows) {
    seen.add(r.id);
    let t = tokens.get(r.id);
    if (!t) { t = buildServer(r, offset); tokens.set(t.id, t); }
    setPool(t, r);
    t.status = r.status; t.rugged = !!r.rug; if (t.rugged) t.devPct = 0;
    t.ath = Math.max(t.ath, +r.ath * 1e9 * SOL(), t.mc);
  }
  for (const id of tokens.keys()) if (!seen.has(id)) tokens.delete(id);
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

// ---------- Token yang harus bertahan setelah refresh ----------
// Posisi, watchlist, order, alert, dan coin buatan pemain menunjuk token lewat id (= CA), jadi datanya ikut disimpan.
function keptIds() {
  return new Set([
    ...Object.keys(S.positions).filter((id) => S.positions[id].qty > 0), ...S.watch,
    ...S.orders.filter((o) => o.status === 'open').map((o) => o.tokenId),
    ...S.alerts.filter((a) => !a.fired).map((a) => a.tokenId),
    ...[...tokens.values()].filter((t) => t.creator === 'you').map((t) => t.id),
    ...[...S.wallets, ...(S.removed || [])].flatMap((w) => (w.data ? [...Object.keys(w.data.positions).filter((id) => w.data.positions[id].qty > 0), ...w.data.orders.filter((o) => o.status === 'open').map((o) => o.tokenId)] : [])),
  ]);
}
function snapshotHeld() {
  const held = {};
  for (const id of keptIds()) {
    const t = tokens.get(id);
    if (t) held[id] = { ...t, candles: t.candles.slice(-120), feed: [], vol5: [] };
  }
  S.held = held;
}
// Pulihkan token tersimpan. Posisi tanpa data token (akun cloud di perangkat lain, atau save lama) dibuat ulang
// di sekitar harga rata-rata belinya.
function restoreHeld() {
  if (server) return; // token datang dari server
  for (const [id, t] of Object.entries(S.held || {})) {
    if (tokens.has(id)) continue;
    reserveCA(t.ca);
    tokens.set(id, t);
  }
  const all = [S.positions, ...(S.wallets || []).map((w) => (w.data ? w.data.positions : {}))];
  for (const [id, pos] of all.flatMap((p) => Object.entries(p))) {
    if (tokens.has(id) || !(pos.qty > 0)) continue;
    const t = makeToken({ name: pos.name || pos.sym, sym: pos.sym, mc: Math.max(600, ((pos.costSol * SOL()) / pos.qty) * 1e9) });
    // id lama dipertahankan (server cloud memakainya sebagai token_key); CA tetap unik.
    if (id.length >= 32) { t.ca = id; reserveCA(id); }
    t.id = id;
    tokens.set(id, t);
    save();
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
  const keep = new Set([...Object.keys(S.positions), ...keptIds()]);
  // token dari data asli yang masih ada di daftar Hot Searches / Trending tidak ikut dibuang
  const list = [...tokens.values()].filter((t) => !keep.has(t.id) && t.hotRank == null && t.trendRank == null).sort((a, b) => (a.rugged === b.rugged ? a.born - b.born : a.rugged ? -1 : 1));
  while (tokens.size > CONFIG.maxTokens && list.length) tokens.delete(list.shift().id);
}

// ---------- Token dari data asli (CoinGecko: Hot Searches dan Trending) ----------
// Nama, simbol, market cap, likuiditas, umur, volume, dan perubahan harga 5 menit sampai 24 jam berasal dari data asli.
// Pergerakan harga setelahnya tetap simulasi, ditarik pelan ke market cap asli terbaru. Token ini bisa dibeli seperti biasa.
const PC_SECS = { m5: 300, m15: 900, m30: 1800, h1: 3600, h6: 21600, h24: 86400 };

// Perbandingan harga `secs` detik lalu terhadap harga sekarang, dari titik perubahan harga asli
// (t.anchors = [[detik, rasio], ...] urut naik). Interpolasi log-linear; lebih tua dari titik terakhir dianggap datar.
export function pastRatio(t, secs) {
  const a = t.anchors;
  if (!a || !a.length || secs <= 0) return 1;
  let p = [0, 1];
  for (let i = 0; i < a.length; i++) {
    const q = a[i];
    if (secs <= q[0]) { const f = (secs - p[0]) / (q[0] - p[0]); return Math.exp(Math.log(p[1]) + f * (Math.log(q[1]) - Math.log(p[1]))); }
    p = q;
  }
  return p[1];
}

function buildExt(it, tag, key, now) {
  const mc = it.mc;
  const t = makeToken({ name: String(it.name).slice(0, 28), sym: String(it.sym).slice(0, 10), mc, risk: tag === 'hot' ? 0.02 : 0.25, launchpad: it.pad || (tag === 'hot' ? 'CoinGecko' : 'DEX') });
  t.ext = key; t.anchor = mc; t.img = it.img || '';
  t.vf = mc > 1e9 ? 0.08 : mc > 1e8 ? 0.15 : mc > 1e7 ? 0.3 : mc > 1e6 ? 0.55 : 1;
  t.born = it.created && it.created < now ? it.created : now - 400 * 864e5;
  t.anchors = Object.keys(PC_SECS).filter((k) => it.pc && Number.isFinite(it.pc[k]) && it.pc[k] > -99)
    .map((k) => [PC_SECS[k], clamp(1 / (1 + it.pc[k] / 100), 0.01, 100)]).sort((x, y) => x[0] - y[0]);
  t.ath = Math.max(mc * 1.02, ...t.anchors.map((a) => mc * a[1]));
  const txs = it.txs24 > 0 ? it.txs24 : rint(300, 3000);
  t.vol = it.vol24 > 0 ? it.vol24 : 0;
  t.txs = txs; t.buys = Math.round(txs * 0.52); t.sells = txs - t.buys;
  t.holders = clamp(Math.round(txs / 3), 40, 500000);
  if (it.liq > 0) t.liqUsd = it.liq;
  // riwayat candle 1 detik (maks 20 menit) mengikuti titik perubahan harga asli, berakhir tepat di market cap asli
  const n = Math.min(1200, Math.floor((now - t.born) / 1000));
  let prev = mc * pastRatio(t, n);
  for (let k = n; k >= 0; k--) {
    const c = k === 0 ? mc : mc * pastRatio(t, k) * (1 + gauss() * 0.0015 * Math.max(0.3, t.vf));
    t.candles.push({ t: Math.floor((now - k * 1000) / 1000) * 1000, o: prev, h: Math.max(prev, c) * (1 + Math.random() * 0.002), l: Math.min(prev, c) * (1 - Math.random() * 0.002), c, v: 0 });
    prev = c;
  }
  return t;
}

// items: daftar dinormalkan dari /api/trending (urut peringkat). tag: 'hot' (Hot Searches) atau 'trend' (Trending).
export function seedTokens(items, tag) {
  const field = tag === 'hot' ? 'hotRank' : tag === 'trend' ? 'trendRank' : null;
  if (server || !field || !Array.isArray(items)) return; // pasar server hanya berisi token yang bisa dieksekusi server
  const now = Date.now(), seen = new Set(), byExt = new Map();
  for (const t of tokens.values()) if (t.ext) byExt.set(t.ext, t); // termasuk token yang dipulihkan dari save
  items.forEach((it, i) => {
    if (!it || !(it.mc > 0) || !it.name || !it.sym) return;
    const key = tag + ':' + it.key; seen.add(key);
    let t = byExt.get(key);
    if (!t) { t = buildExt(it, tag, key, now); tokens.set(t.id, t); byExt.set(key, t); }
    t[field] = i; t.anchor = it.mc;
    if (it.liq > 0) t.liqUsd = it.liq;
  });
  // token yang sudah keluar dari daftar kehilangan peringkatnya (boleh dibuang prune bila tidak dipegang pemain)
  for (const t of tokens.values()) if (t.ext && t.ext.startsWith(tag + ':') && !seen.has(t.ext)) t[field] = null;
  prune();
  emit('state');
}

// ---------- Bot trader ----------
const HANDLES = ['Rambo', 'EdgyPrice', 'Yatomi', 'quanhoang', 'VQX000', 'honda', 'BABI', 'Just a Wolf', 'tao1', 'millyz', 'DiLduck', 'tiew', 'scvvm', 'Aven', 'MacPunk', 'ShadowFi', 'noodle', 'orca_x', 'kimchi', 'RektKing', 'DegenDao', 'ghostbid', 'sol_sensei', 'LunaTic', 'pixelape', 'frogwhale', 'alpha_zero', 'moonmilk', 'vault7', 'zenmaster',
  // 70 trader tambahan (nama karangan) agar papan Traders bisa menampilkan peringkat 1-100. Ditaruh di belakang supaya 30 trader awal tidak berubah.
  'NeonPilot', 'sol_hunter', 'ApeLord', 'PixelNomad', 'ZenDegen', '0xKitsune', 'lunar_fox', 'MemeSurgeon', 'gigabrain_21', 'RugSurvivor',
  'cobalt_ape', 'WenLambo', 'driftking', 'SatoshiSnail', 'voidrunner', 'candle_monk', 'BagHolderBob', 'turbo_tofu', 'HodlHamster', 'mint_witch',
  'GreenCandleGuy', 'sniper_lyn', 'DustyWallet', 'pump_oracle', 'IronHands88', 'cryptid_dev', 'FOMOfox', 'slippage_sam', 'MoonCartel', 'rektless',
  'BlockBandit', 'ghost_liquidity', 'ChadWizard', 'sol_samurai', 'tokyo_degen', 'DiamondDuck', 'basedbaker', 'nightcandle', 'PepePilot', 'swap_sensei',
  'LiquidLark', 'trench_rat', 'GammaGoblin', 'bonk_baron', 'wick_hunter', 'DeepPocket', 'astro_ape', 'MoonMinted', 'yolo_yeti', 'FlashFlipper',
  'cipher_cat', 'Wen_Moon', 'zk_zebra', 'AlphaAnt', 'dex_diver', 'KiloKnight', 'plasma_pup', 'RocketRaven', 'sigma_stag', 'OrbitOtter',
  'candlewitch', 'hyperhawk', 'NovaNomad', 'chain_chimp', 'volt_viper', 'LedgerLynx', 'tidal_trader', 'EmberApe', 'quartz_quokka', 'MintMarmot'];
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

// Laju callout per trader dihitung dari 30 trader awal. Saat jumlah trader bertambah, callout per putaran dan batas riwayat
// ikut naik, jadi tiap trader tetap sering muncul (Friends Feed dan CopyTrade tidak jadi sepi).
const BASE_CALLERS = 30;
const callScale = () => bots.length / BASE_CALLERS;
const calloutCap = () => Math.round(60 * callScale());
function botCalls() {
  const x = callScale();
  let n = Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
  while (n-- > 0) botCall();
}
function botCall() {
  const pool = [...tokens.values()].filter((t) => !t.rugged && t.status !== 'migrated');
  if (!pool.length) return;
  const t = pick(pool), b = pick(bots);
  const lines = ['aped in early, chart looks clean', 'dev locked, sending it', 'this one runs, trust me', 'quick flip incoming', 'new meta, sized up', 'holders growing fast, loading', 'volume is waking up', 'degen play, small size'];
  const c = { id: 'c' + Date.now() + Math.random(), bot: b.id, handle: b.handle, hue: b.hue, tokenId: t.id, sym: t.sym, name: t.name, mc0: t.mc, ts: Date.now(), text: pick(lines) };
  callouts.unshift(c);
  if (callouts.length > calloutCap()) callouts.pop();
  if (S.copy[b.id]) {
    const r = buy(t.id, S.copy[b.id].sol, 0, true);
    const done = (x) => { if (x.ok) toast('Copied @' + b.handle + ': bought ' + t.sym, 'ok'); };
    if (r.pending) r.done.then(done); else done(r);
  }
  emit('callout', c);
}

// ---------- Trading ----------
// Likuiditas: pakai likuiditas asli (t.liqUsd) untuk token dari data asli, selain itu 35% dari market cap.
const liqSol = (t) => Math.max(4, (t.liqUsd || t.mc * 0.35) / SOL());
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
  if (walletBusy) return { ok: false, err: 'Switching wallet, try again' };
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  const t = tokens.get(tokenId);
  const p = S.presets[presetIdx] || S.presets[0];
  if (!t) return { ok: false, err: 'Token not found' };
  if (!(sol > 0)) return { ok: false, err: 'Enter an amount' };
  if (server && !(sol >= 0.001)) return { ok: false, err: 'Minimum is 0.001 SOL' };
  const total = sol + p.fee + p.tip;
  if (total > S.balance + 1e-9) return { ok: false, err: S.balance <= 0 ? 'No funds left. Reset your account in Settings to start over' : 'Insufficient balance' };
  const impact = clamp(server ? (sol * 0.99) / t.pool.s : sol / liqSol(t), 0, 0.9);
  if (impact * 100 > p.slip) return { ok: false, err: 'Slippage exceeded (' + (impact * 100).toFixed(1) + '% > ' + p.slip + '%)' };
  if (server) return submit('buy', t, { token: t.id, sol, quote: t.pool.s / t.pool.t, slip: p.slip, extra: p.fee + p.tip }, silent);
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
  if (walletBusy) return { ok: false, err: 'Switching wallet, try again' };
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  const t = tokens.get(tokenId);
  const pos = S.positions[tokenId];
  const p = S.presets[presetIdx] || S.presets[0];
  if (!pos || pos.qty <= 0) return { ok: false, err: 'No position' };
  if (server && !t) return { ok: false, err: 'Token not found' };
  const frac = clamp(pct, 1, 100) / 100;
  const qty = pos.qty * frac;
  const px = t ? price(t) : 0;
  const gross = (qty * px) / SOL();
  const impact = !t ? 0 : clamp(server ? qty / (t.pool.t + qty) : gross / liqSol(t), 0, 0.9);
  const sslip = p.sellSlip ?? p.slip;
  if (impact * 100 > sslip && !t.rugged) return { ok: false, err: 'Slippage exceeded (' + (impact * 100).toFixed(1) + '% > ' + sslip + '%)' };
  if (server) return submit('sell', t, { token: tokenId, pct: clamp(pct, 1, 100), quote: t.pool.s / t.pool.t, slip: sslip, extra: p.fee + p.tip }, silent);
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

// Order dikirim ke server; saldo & posisi baru berubah setelah server mengeksekusinya.
const inflight = new Set();
const BUSY = 'Order still processing';
function submit(side, t, args, silent) {
  if (inflight.has(t.id)) return { ok: false, err: BUSY };
  inflight.add(t.id);
  const done = server.trade(side, args).then((res) => {
    const tr = applyFill(res, t);
    if (!silent) toast(side === 'buy' ? 'Bought ' + tr.sym + ' for ' + +tr.sol.toFixed(4) + ' SOL' : 'Sold ' + tr.sym + ' ' + (tr.pnl >= 0 ? '+' : '') + tr.pnl.toFixed(3) + ' SOL', side === 'sell' && tr.pnl < 0 ? 'err' : 'ok');
    return { ok: true, trade: tr };
  }, (e) => {
    const err = (e && e.message) || 'Trade failed';
    if (!silent) toast(err, 'err');
    return { ok: false, err };
  }).finally(() => inflight.delete(t.id));
  return { ok: true, pending: true, done };
}
function applyFill(res, t) {
  const r = res.trade, key = r.token_key, hue = t.hue, ts = Date.parse(r.created_at) || Date.now();
  const pos = S.positions[key] || (S.positions[key] = { qty: 0, costSol: 0, realized: 0, sym: r.sym, name: t.name, hue, firstBuy: Date.now() });
  const pnl = r.pnl_sol == null ? null : +r.pnl_sol, sol = +r.sol, fee = +r.fee_sol, qty = +r.qty;
  if (r.side === 'buy' && !(pos.qty > 0)) pos.firstBuy = Date.now();
  if (res.position) { pos.qty = +res.position.qty; pos.costSol = +res.position.cost_sol; pos.realized = +res.position.realized_sol; }
  if (pos.qty > 0) delete pos.closed; else pos.closed = true;
  S.balance = +res.balance_sol;
  if (pnl != null) S.realized += pnl;
  const live = tokens.get(key);
  if (live && res.pool) setPool(live, res.pool);
  const tr = { id: r.id, tokenId: key, sym: r.sym, hue, side: r.side, sol, qty, price: +r.price_usd, mc: live ? live.mc : 0, fee, pnl, ts };
  if (r.side === 'sell') { tr.cost = sol - fee - pnl; tr.held = Date.now() - (pos.firstBuy || Date.now()); }
  if (!S.trades.some((x) => x.id === tr.id)) { S.trades.unshift(tr); if (S.trades.length > 300) S.trades.pop(); awardVolume(sol * SOL()); }
  save(); emit('trade', tr); emit('state');
  return tr;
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

// ---------- API wallet ----------
const activeWallet = () => S.wallets.find((w) => w.id === S.wallet);
function stashActive() { const w = activeWallet(); w.data = {}; for (const f of WF) w.data[f] = S[f]; }
function adoptWallet(w) { const d = w.data || blankData(); for (const f of WF) S[f] = d[f]; w.data = null; S.wallet = w.id; }
export const walletsLocked = () => cloudLock();
const walletRow = (w) => {
  const live = w.id === S.wallet, d = live ? S : (w.data || blankData());
  let value = 0;
  for (const id in d.positions) { const p = d.positions[id], t = tokens.get(id); if (p.qty > 0 && t) value += (p.qty * price(t)) / SOL(); }
  return { id: w.id, name: w.name, kind: kindOf(w), chain: w.chain || 'solana', pub: w.pub, archived: !!w.archived, hue: w.hue, active: live, balance: d.balance, value, total: d.balance + value };
};
// kind: 'solana' | 'evm' | undefined (semua, Solana dulu). archived: true = hanya yang diarsipkan.
export function walletList({ kind, archived = false } = {}) {
  return S.wallets.filter((w) => !!w.archived === archived && (!kind || kindOf(w) === kind))
    .sort((a, b) => (kindOf(a) === 'evm') - (kindOf(b) === 'evm')).map(walletRow);
}
export const walletById = (id) => { const w = S.wallets.find((x) => x.id === id); return w ? walletRow(w) : null; };
export const walletCount = () => S.wallets.filter(usable).length;
// Alamat per wallet: satu alamat Solana dan satu alamat EVM (dipakai semua chain EVM), dibuat sekali lalu disimpan.
export function walletAddress(id, chain = 'solana') {
  const w = S.wallets.find((x) => x.id === id); if (!w) return '';
  const k = kindOf(w) === 'evm' || chain !== 'solana' ? 'evm' : 'solana';
  if (!w.addrs[k]) { w.addrs[k] = makeCA(k === 'solana' ? 'solana' : 'ethereum'); save(); }
  return w.addrs[k];
}
export function switchWallet(id) {
  if (id === S.wallet) return { ok: true };
  if (cloudLock()) return lockedErr();
  const to = S.wallets.find((w) => w.id === id);
  if (!to) return { ok: false, err: 'Wallet not found' };
  if (!usable(to)) return { ok: false, err: 'RIFT trades on Solana only' };
  stashActive(); adoptWallet(to); restoreHeld();
  save(); emit('state');
  return { ok: true, wallet: to };
}
const liveWallets = (kind) => S.wallets.filter((w) => !w.archived && kindOf(w) === kind);
function nameError(nm, selfId) {
  if (!nm) return 'Enter a name';
  return [...S.wallets, ...S.removed].some((w) => w.id !== selfId && kindOf(w) === kindOf(S.wallets.find((x) => x.id === selfId) || w) && w.name.toLowerCase() === nm.toLowerCase()) ? 'That name is already used' : '';
}
export function createWallet(chain = 'solana') {
  if (cloudLock()) return lockedErr();
  const kind = chain === 'solana' ? 'solana' : 'evm';
  if (liveWallets(kind).length >= MAX_WALLETS) return { ok: false, err: 'You can have up to ' + MAX_WALLETS + ' wallets' };
  const used = new Set([...S.wallets, ...S.removed].filter((w) => kindOf(w) === kind).map((w) => w.name.toLowerCase()));
  let n = [...S.wallets, ...S.removed].filter((w) => kindOf(w) === kind).length + 1;
  while (used.has('wallet ' + n)) n++;
  const w = newWallet('Wallet ' + n, false, chain); w.data = blankData();
  S.wallets.push(w); save(); emit('state');
  return { ok: true, wallet: walletRow(w) };
}
export function renameWallet(id, name) {
  const w = S.wallets.find((x) => x.id === id); if (!w) return { ok: false, err: 'Wallet not found' };
  const nm = String(name || '').trim().slice(0, 20), err = nameError(nm, id);
  if (err) return { ok: false, err };
  w.name = nm; save(); emit('state');
  return { ok: true };
}
export function publishWallet(id) { // tidak bisa dibatalkan
  const w = S.wallets.find((x) => x.id === id); if (!w) return { ok: false, err: 'Wallet not found' };
  w.pub = true; save(); emit('state');
  return { ok: true };
}
// Sebelum wallet disembunyikan atau dihapus: harus tersisa satu wallet Solana untuk trading.
function detach(w) {
  if (cloudLock()) return lockedErr();
  if (usable(w)) {
    const other = S.wallets.find((x) => x !== w && usable(x));
    if (!other) return { ok: false, err: 'Keep at least one Solana wallet' };
    if (w.id === S.wallet) { stashActive(); adoptWallet(other); restoreHeld(); }
  }
  return { ok: true };
}
export function archiveWallet(id) {
  const w = S.wallets.find((x) => x.id === id); if (!w) return { ok: false, err: 'Wallet not found' };
  const r = detach(w); if (!r.ok) return r;
  w.archived = true; save(); emit('state');
  return { ok: true };
}
export function restoreWallet(id) {
  const w = S.wallets.find((x) => x.id === id); if (!w) return { ok: false, err: 'Wallet not found' };
  if (liveWallets(kindOf(w)).length >= MAX_WALLETS) return { ok: false, err: 'You can have up to ' + MAX_WALLETS + ' wallets' };
  w.archived = false; save(); emit('state');
  return { ok: true };
}
export function deleteWallet(id) {
  const w = S.wallets.find((x) => x.id === id); if (!w) return { ok: false, err: 'Wallet not found' };
  const r = detach(w); if (!r.ok) return r;
  if (w.data) for (const o of w.data.orders) if (o.status === 'open') o.status = 'cancelled';
  S.wallets = S.wallets.filter((x) => x !== w);
  S.removed.push(w); save(); emit('state');
  return { ok: true };
}
// Private key SIMULASI. Sengaja berawalan "rift-sim-" supaya tidak pernah tertukar dengan key dompet sungguhan.
export function walletKey(id) {
  const w = S.wallets.find((x) => x.id === id); if (!w) return '';
  if (!w.key) { w.key = 'rift-sim-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); save(); }
  return w.key;
}
// Hanya memulihkan wallet yang pernah dihapus di akun ini. Input lain ditolak dan tidak disimpan.
export function importWallet(key) {
  const k = String(key || '').trim();
  if (!k.startsWith('rift-sim-')) return { ok: false, err: 'Only RIFT simulation keys (rift-sim-...) work here. Never paste a real private key.' };
  if (cloudLock()) return lockedErr();
  if (S.wallets.some((w) => w.key === k)) return { ok: false, err: 'This wallet is already in your list' };
  const w = S.removed.find((x) => x.key === k);
  if (!w) return { ok: false, err: 'No deleted wallet matches this key' };
  if (liveWallets(kindOf(w)).length >= MAX_WALLETS) return { ok: false, err: 'You can have up to ' + MAX_WALLETS + ' wallets' };
  S.removed = S.removed.filter((x) => x !== w);
  w.archived = false; S.wallets.push(w); restoreHeld(); save(); emit('state');
  return { ok: true, wallet: walletRow(w) };
}
// Convert: jual semua token di satu wallet menjadi SOL, lalu kembali ke wallet yang sedang dipakai.
export function convertWallet(id) {
  const back = S.wallet, r = switchWallet(id);
  if (!r.ok) return r;
  let sold = 0, failed = 0;
  for (const tid of Object.keys(S.positions)) if (S.positions[tid].qty > 0) (sell(tid, 100, S.preset, true).ok ? sold++ : failed++);
  switchWallet(back);
  return { ok: true, sold, failed };
}
// Pindah SOL antar wallet milik sendiri. Modal bersih (startBalance) ikut pindah supaya tidak dihitung untung/rugi.
export function transferWallet(fromId, toId, amount) {
  if (cloudLock()) return lockedErr();
  const a = S.wallets.find((w) => w.id === fromId), b = S.wallets.find((w) => w.id === toId);
  if (!a || !b || a === b) return { ok: false, err: 'Choose two different wallets' };
  if (!usable(a) || !usable(b)) return { ok: false, err: 'Only Solana wallets can move SOL' };
  const sol = Math.round(amount * 1e4) / 1e4;
  if (!(sol >= 0.001)) return { ok: false, err: 'Minimum is 0.001 SOL' };
  const da = a.id === S.wallet ? S : a.data, db = b.id === S.wallet ? S : b.data;
  if (sol > da.balance + 1e-9) return { ok: false, err: 'Insufficient balance' };
  da.balance = Math.max(0, da.balance - sol); db.balance += sol;
  da.startBalance = Math.max(0, da.startBalance - sol); db.startBalance += sol;
  save(); emit('state');
  return { ok: true, sol };
}
// ---------- Wallet akun cloud (server adalah sumber kebenaran, lihat js/cloud.js) ----------
let walletBusy = false; // selama server memindahkan wallet, trade ditahan supaya tidak masuk ke wallet yang salah
export const setWalletBusy = (v) => { walletBusy = v; };
export const refreshWallets = () => emit('state');
function serverPositions(rows, prev) {
  const out = {};
  for (const r of rows || []) {
    const old = prev[r.token_key] || { sym: r.sym, name: r.sym, hue: hashStr(r.sym) % 360, firstBuy: Date.now() };
    out[r.token_key] = { ...old, qty: +r.qty, costSol: +r.cost_sol, realized: +r.realized_sol, closed: !(+r.qty > 0) };
  }
  return out;
}
// Samakan daftar wallet lokal dengan tabel rift_wallets. Order, riwayat equity dan trade per wallet tetap disimpan lokal.
export function syncWallets(rows) {
  const act = rows.find((r) => r.is_active);
  if (!act) return;
  const snap = (w) => { if (w.id !== S.wallet) return w.data || blankData(); const d = {}; for (const f of WF) d[f] = S[f]; return d; };
  const known = new Map(S.wallets.map((w) => [w.id, { data: snap(w), addrs: w.addrs }]));
  if (!rows.some((r) => known.has(r.id))) known.set(act.id, known.get(S.wallet)); // sinkron pertama: data lokal milik wallet aktif
  const next = rows.filter((r) => !r.deleted).map((r) => {
    const old = known.get(r.id) || { data: blankData(), addrs: {} }, d = old.data;
    if (!r.is_active) {
      d.balance = +r.sol; d.positions = serverPositions(r.positions, d.positions);
      d.realized = Object.values(d.positions).reduce((n, p) => n + p.realized, 0);
    }
    d.startBalance = +r.start_sol;
    return { id: r.id, name: r.name, kind: r.kind, chain: r.chain, pub: r.is_public, archived: r.archived, hue: hashStr(r.id) % 360,
      born: Date.parse(r.created_at), addrs: { ...old.addrs, [r.kind === 'solana' ? 'solana' : 'evm']: r.addr }, key: r.sim_key || undefined, data: r.is_active ? null : d };
  });
  const d = (known.get(act.id) || { data: blankData() }).data;
  for (const f of WF) S[f] = d[f];
  S.startBalance = +act.start_sol;
  S.wallets = next; S.wallet = act.id; S.removed = [];
  save();
}
export function resetWallets() { S.wallets = []; S.wallet = ''; S.removed = []; ensureWallets(S); }

export function placeOrder(o) {
  const ord = Object.assign({ id: 'o' + Date.now() + Math.random(), status: 'open', ts: Date.now() }, o);
  S.orders.unshift(ord); save(); emit('state'); toast('Order placed', 'ok'); return ord;
}
export function cancelOrder(id) {
  const o = S.orders.find((x) => x.id === id); if (o && o.status === 'open') { o.status = 'cancelled'; save(); emit('state'); }
}
function checkOrders() {
  if (walletBusy) return;
  for (const o of S.orders) {
    if (o.status !== 'open') continue;
    const t = tokens.get(o.tokenId); if (!t) continue;
    let hit = false;
    if (o.type === 'buy') hit = t.mc <= o.trigMc;
    else if (o.type === 'tp') hit = t.mc >= o.trigMc;
    else if (o.type === 'sl') hit = t.mc <= o.trigMc;
    if (!hit) continue;
    const r = o.type === 'buy' ? buy(o.tokenId, o.sol, 0, true) : sell(o.tokenId, o.pct, 0, true);
    if (r.err === BUSY) continue; // coba lagi setelah order sebelumnya pada token ini selesai
    const done = (x) => {
      o.status = x.ok ? 'filled' : 'cancelled';
      toast('Order ' + (x.ok ? 'filled' : 'failed') + ': ' + t.sym, x.ok ? 'ok' : 'err');
      save(); emit('state');
    };
    if (r.pending) { o.status = 'pending'; save(); emit('state'); r.done.then(done); } else done(r);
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
// ---------- Kirim ke trader lain ----------
// Mengirim SOL dari Buying Power ke trader lain (bot) lewat username. Dana keluar dari akun, jadi modal bersih
// (startBalance) ikut turun dan pengiriman tidak dihitung sebagai kerugian trading.
export function sendFunds(handle, amount, note) {
  if (cloudLock()) return lockedErr();
  if (S.banned) return { ok: false, err: 'Account suspended by admin' };
  const h = String(handle || '').trim().replace(/^@/, '');
  if (!h) return { ok: false, err: 'Choose a recipient' };
  if (h.toLowerCase() === S.handle.toLowerCase()) return { ok: false, err: "You can't send to yourself" };
  const to = bots.find((b) => b.handle.toLowerCase() === h.toLowerCase());
  if (!to) return { ok: false, err: 'User @' + h + ' not found' };
  const sol = Math.round(amount * 1e4) / 1e4;
  if (!(sol >= 0.01)) return { ok: false, err: 'Minimum is 0.01 SOL' };
  if (sol > S.balance + 1e-9) return { ok: false, err: 'Insufficient Buying Power' };
  S.balance = Math.max(0, S.balance - sol); S.startBalance = Math.max(0, S.startBalance - sol);
  S.sent.unshift({ id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), to: to.handle, hue: to.hue, sol, note: String(note || '').slice(0, 60) });
  if (S.sent.length > 100) S.sent.length = 100;
  save(); emit('state'); toast('Sent ' + sol + ' SOL to @' + to.handle, 'ok');
  return { ok: true };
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
// Papan peringkat (PnL per rentang, clan) ada di js/leaders.js.

// ---------- Loop ----------
let timer = null, tickN = 0;
export function tokenChange(t, secs) {
  const c = t.candles; if (!c.length) return 0;
  const i = Math.max(0, c.length - 1 - secs);
  return (t.mc / c[i].c - 1) * 100;
}
export function start() {
  if (tokens.size === 0 && !server) spawnInitial();
  for (const o of S.orders) if (o.status === 'pending') o.status = 'cancelled'; // tab ditutup sebelum server menjawab
  restoreHeld();
  if (timer) return;
  for (let i = 0, n = Math.round(6 * callScale()); i < n; i++) botCall();
  timer = setInterval(() => {
    tickN++;
    const ts = Date.now();
    restoreHeld(); // posisi dari server bisa datang setelah login
    if (server) { for (const t of tokens.values()) orderFlow(t, t.candles.length ? t.candles[t.candles.length - 1].c : t.mc, ts); }
    else {
      for (const t of tokens.values()) stepToken(t, ts);
      if (tickN % rint(4, 8) === 0 || Math.random() < 0.12) spawnOne();
    }
    if (tickN % 9 === 0) botCalls();
    checkOrders(); checkAlerts();
    if (tickN % 4 === 0 && !(server && !tokens.size)) { S.equity.push({ t: ts, v: portfolio().total * SOL() }); if (S.equity.length > 400) S.equity.shift(); }
    if (tickN % 5 === 0) { dirty = true; flush(); } // harga token tersimpan ikut diperbarui
    emit('tick');
  }, CONFIG.tickMs);
  window.addEventListener('beforeunload', () => { dirty = true; flush(); });
  // ponsel sering tidak memicu beforeunload
  document.addEventListener('visibilitychange', () => { if (document.hidden) { dirty = true; flush(); } });
}
export const SOL_USD = () => solUsd;
export function listTokens(filter) { return [...tokens.values()].filter(filter || (() => true)); }
