// Notifikasi dalam aplikasi: pengaturan, kotak masuk (S.inbox), dan pemicunya.
// Semua kejadian bersifat simulasi. Kategori yang dimatikan tidak masuk kotak masuk dan tidak memunculkan popup.
import { S, save, subscribe, toast, tokens, bots, callouts, posValue } from './engine.js';
import { board } from './leaders.js';
import { chain, alertOn, wallet, inRange } from './chainalerts.js';

// Akun X fiktif untuk X Tracker Alerts (bukan orang sungguhan).
export const X_ACCOUNTS = [
  { id: 'capalpha', name: 'Captain Alpha', tag: 'KOL', hue: 268, lines: ['Watching fresh pairs tonight. Size small.', 'Charts look heavy, I am taking profit.', 'New meta forming in Trenches.'] },
  { id: 'riftnews', name: 'RIFT News Desk', tag: 'News', hue: 200, lines: ['Trading volume is picking up across new launches.', 'Several tokens graduated in the last hour.'] },
  { id: 'degendaily', name: 'Degen Daily', tag: 'Media', hue: 24, lines: ['Three tickers to watch today.', 'Do not chase green candles.'] },
  { id: 'profpepe', name: 'Professor Pepe', tag: 'Culture', hue: 130, lines: ['Frog season is not over.', 'Memes first, fundamentals never.'] },
  { id: 'whaleradar', name: 'Whale Radar', tag: 'Analytics', hue: 340, lines: ['A large wallet just rotated into a new pair.', 'Big sells spotted on recent migrations.'] },
];
export const SOUNDS = ['Mute', 'Ping', 'Coin', 'Bell'];

const DEF = {
  all: true, friendsCallouts: true, friendsTrades: true, newFollowers: true, leaderboard: true, deposits: true, announce: true,
  brief: true, verified: true, manifesto: false, xTracker: true,
  holdingsPrice: true, watchPrice: true, calloutPrice: true, trending: true,
};
export function prefs() {
  const n = S.notif || (S.notif = {});
  for (const k in DEF) if (n[k] === undefined) n[k] = DEF[k];
  // Pengaturan lama memakai satu saklar "priceAlerts".
  if (n.priceAlerts === false) n.holdingsPrice = n.watchPrice = n.calloutPrice = n.trending = false;
  delete n.priceAlerts;
  n.mutedCallouts = n.mutedCallouts || []; n.mutedTrades = n.mutedTrades || [];
  n.x = n.x || {};
  return n;
}
export const xPref = (id) => prefs().x[id] || { push: id === 'capalpha', sound: 'Mute' };
export function setXPref(id, patch) { prefs().x[id] = { ...xPref(id), ...patch }; save(); }

// ---------- kotak masuk ----------
export const inbox = () => S.inbox || (S.inbox = []);
export const unread = () => inbox().filter((n) => !n.read).length;
export function badge() { document.body.classList.toggle('has-unread', unread() > 0); }
export function markRead() { inbox().forEach((n) => { n.read = true; }); save(); badge(); }
export function clearInbox() { S.inbox = []; save(); badge(); }

let lastPop = 0;
// kind: ikon di daftar; go: tujuan saat diketuk. popup=false bila engine sudah memunculkan popupnya sendiri.
export function push(kind, title, body, go = '', popup = true) {
  if (!prefs().all) return; // saklar utama: tidak masuk kotak masuk dan tidak ada popup
  const list = inbox();
  list.unshift({ id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ts: Date.now(), kind, title, body, go, read: false });
  if (list.length > 100) list.length = 100;
  save(); badge();
  if (popup && Date.now() - lastPop > 4000) { lastPop = Date.now(); toast(title, 'ok'); }
  window.dispatchEvent(new CustomEvent('rift:inbox'));
}

// Popup yang dibuat engine (copy trade, price alert) juga mengikuti pengaturan. Konfirmasi trade sendiri tetap tampil.
export function popupAllowed(msg) {
  if (msg.startsWith('Copied @')) return prefs().all && alertOn('solana', 'copy');
  if (msg.startsWith('Alert: ')) return prefs().all;
  return true;
}

// ---------- suara ----------
let audio = null;
export function playSound(name) {
  const f = { Ping: [880], Coin: [988, 1319], Bell: [659, 523] }[name];
  if (!f) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    f.forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.1;
      o.frequency.value = hz; g.gain.setValueAtTime(0.12, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
      o.connect(g); g.connect(audio.destination); o.start(at); o.stop(at + 0.26);
    });
  } catch (e) { /* audio diblokir browser: abaikan */ }
}

// ---------- pemicu ----------
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const tok = (id) => '#/token/' + id;
const holding = new Map(); // bot -> token yang "dibelinya" (untuk notifikasi jual)
const base = new Map();    // kunci harga -> MC acuan
let status = null;         // id token -> { status, rugged }
const seen = new Set(), gapAt = {};
let verifyQueue = [], n = 0, sentSeen = null, followSeen = null, followBack = [], trendAt = new Map(), lastVerified = 0;

const live = () => [...tokens.values()].filter((t) => !t.rugged);

// Transaksi simulasi trader yang diikuti. Harus lolos saklar Friends' Trades dan pengaturan Tracked Wallet Solana.
function friendTrade() {
  if (!S.follow.length) return;
  const id = rand(S.follow), b = bots.find((x) => x.id === id); if (!b) return;
  const had = holding.get(id), old = had && tokens.get(had.id);
  let t, sol, type, title;
  if (old && Math.random() < 0.5) {
    type = Math.random() < 0.5 ? 'Sell Partial' : 'Sell All';
    t = old; sol = type === 'Sell All' ? had.sol : had.sol / 2;
    if (type === 'Sell All') holding.delete(id); else had.sol -= sol;
    title = '@' + b.handle + (type === 'Sell All' ? ' sold all ' : ' sold some ') + t.sym;
  } else {
    const more = old && Math.random() < 0.5, pool = live();
    if (!more && !pool.length) return;
    t = more ? old : rand(pool); sol = 0.1 + Math.random() * Math.random() * 14;
    type = more ? 'Buy More' : 'First Buy';
    holding.set(id, { id: t.id, sol: sol + (more ? had.sol : 0) });
    title = '@' + b.handle + (more ? ' bought more ' : ' bought ') + t.sym;
  }
  const p = prefs(), c = chain('solana'), w = wallet('solana', id);
  if (!p.friendsTrades || p.mutedTrades.includes(id) || !alertOn('solana', 'wallet') || !w.display) return;
  if (!c.types.includes(type) || !inRange(sol, c.vol) || !inRange(t.mc / 1000, c.mc)) return;
  push('trade', title, sol.toFixed(2) + ' SOL', tok(t.id), w.push);
}

function newFollower(b, why) {
  S.followers = S.followers || [];
  if (S.followers.includes(b.id)) return;
  S.followers.push(b.id); save();
  if (prefs().newFollowers) push('follow', '@' + b.handle + ' started following you', why, '#/trader/' + b.id);
}

// Kenaikan 20% dari acuan; acuan digeser setelah memberi kabar supaya tidak berulang.
function rise(key, t, label) {
  const b = base.get(key);
  if (!b) { base.set(key, t.mc); return; }
  if (t.mc >= b * 1.2 && !t.rugged) { base.set(key, t.mc); push('price', t.sym + ' is up ' + Math.round((t.mc / b - 1) * 100) + '%', label, tok(t.id)); }
}
function priceCheck() {
  const p = prefs(), done = new Set();
  const each = (on, ids, label) => { if (on) ids.forEach((id) => { const t = tokens.get(id); if (t && !done.has(id)) { done.add(id); rise(label + id, t, label); } }); };
  each(p.holdingsPrice, Object.keys(S.positions).filter((id) => S.positions[id].qty > 0 && posValue(id) > 0), 'In your holdings');
  each(p.watchPrice, S.watch, 'On your watchlist');
  each(p.calloutPrice, callouts.filter((c) => S.follow.includes(c.bot)).map((c) => c.tokenId), 'Called by a friend');
}

function chainCheck() {
  const p = prefs(), now = Date.now(), first = status === null;
  if (first) status = new Map();
  for (const t of tokens.values()) {
    const old = status.get(t.id);
    status.set(t.id, { status: t.status, devPct: t.devPct, rugged: !!t.rugged });
    if (first) continue;
    if (!old) {
      if (p.manifesto && Math.random() < 0.08) push('announce', t.sym + ' published a Manifesto', 'Paid Manifesto (simulated)', tok(t.id));
      continue;
    }
    if (old.status !== 'migrated' && t.status === 'migrated') {
      if (alertOn('solana', 'completed')) push('chain', t.sym + ' completed its launch', 'Migrating to DEX', tok(t.id));
      verifyQueue.push({ id: t.id, at: now + 60e3 });
    }
  }
  for (const id of status.keys()) if (!tokens.has(id)) status.delete(id);
  // "RIFT Verified": token yang sudah migrasi dan masih hidup semenit kemudian.
  verifyQueue = verifyQueue.filter((q) => {
    if (q.at > now) return true;
    const t = tokens.get(q.id);
    if (t && !t.rugged && p.verified && now - lastVerified > 45e3) { lastVerified = now; push('verified', t.sym + ' is now RIFT Verified', 'Still trading after migration', tok(t.id)); }
    return false;
  });
}

// Sekali per kunci dan paling cepat tiap `gap` ms per jenis, supaya tidak membanjiri.
function once(kind, key, gap) {
  const now = Date.now();
  if (now - (gapAt[kind] || 0) < gap || seen.has(kind + key)) return false;
  gapAt[kind] = now; seen.add(kind + key);
  return true;
}
function trenchCheck() {
  const c = chain('solana');
  for (const [view, want] of [['new', (t) => t.status !== 'migrated'], ['mig', (t) => t.status === 'migrated']]) {
    const f = c[view];
    if (!f.on || !alertOn('solana', 'on')) continue;
    const t = live().find((x) => want(x) && !seen.has('tr' + view + x.id) && inRange(x.mc / 1000, f.mc) && inRange(x.vol / 1000, f.vol) && inRange((Date.now() - x.born) / 60e3, f.age));
    if (t && once('tr' + view, t.id, 20e3)) push('chain', (view === 'new' ? 'New: ' : 'Migrated: ') + t.sym, 'Matches your Trenches alert, MC $' + Math.round(t.mc / 1000) + 'K', tok(t.id));
  }
}
function signalCheck() {
  if (alertOn('solana', 'smart')) { // aliran bersih dari transaksi terbaru tiap token
    const top = live().map((t) => ({ t, net: t.feed.filter((f) => Date.now() - f.ts < 60e3).reduce((a, f) => a + (f.side === 'buy' ? f.usd : -f.usd), 0) })).sort((a, b) => b.net - a.net)[0];
    if (top && top.net > 500 && once('smart', top.t.id, 90e3)) push('trend', 'Smart money is buying ' + top.t.sym, '+$' + Math.round(top.net).toLocaleString('en-US') + ' net inflow in 1 minute', tok(top.t.id));
  }
  if (alertOn('solana', 'kol')) { // KOL = 30 teratas papan 7 hari
    const kol = new Set(board('7d').slice(0, 30).map((r) => r.id));
    const by = new Map();
    callouts.forEach((c) => { if (kol.has(c.bot) && Date.now() - c.ts < 300e3) by.set(c.tokenId, (by.get(c.tokenId) || new Set()).add(c.bot)); });
    for (const [id, who] of by) {
      const t = tokens.get(id);
      if (t && !t.rugged && who.size >= 2 && once('kol', id, 90e3)) { push('trend', 'KOL net inflow: ' + t.sym, who.size + ' top traders called it recently', tok(id)); break; }
    }
  }
  if (alertOn('solana', 'cto')) { // developer sudah tidak memegang token: komunitas mengambil alih
    const pool = live().filter((t) => t.devPct < 0.5 && Date.now() - t.born > 120e3);
    const t = pool.length && rand(pool);
    if (t && Math.random() < 0.3 && once('cto', t.id, 180e3)) push('chain', t.sym + ' community takeover', 'The developer holds nothing; holders are running it', tok(t.id));
  }
}

// Ringkasan pagi (05-12) dan malam (18-05), sekali per periode.
function briefCheck() {
  const d = new Date(), h = d.getHours();
  const part = h >= 5 && h < 12 ? 'Morning' : h >= 18 || h < 5 ? 'Night' : null;
  if (!part || !prefs().brief) return;
  const day = new Date(d.getTime() - 5 * 36e5).toDateString(), key = part + day;
  if (S.briefSent === key) return;
  const top = live().filter((t) => t.candles.length > 1).map((t) => ({ t, g: t.mc / t.candles[0].c - 1 })).sort((a, b) => b.g - a.g)[0];
  if (!top) return;
  S.briefSent = key;
  push('brief', part + ' Brief', 'Top mover: ' + top.t.sym + ' ' + (top.g >= 0 ? '+' : '') + Math.round(top.g * 100) + '%. ' + live().length + ' tokens are trading.', tok(top.t.id));
}

function rankCheck() {
  if (!prefs().leaderboard) return;
  const me = board('24h').find((r) => r.me); if (!me) return;
  const tier = [1, 3, 10, 50, 100].find((t) => me.rank <= t); if (!tier) return;
  const day = Math.floor(Date.now() / 864e5);
  if (S.rankBest && S.rankBest.day === day && S.rankBest.tier <= tier) return;
  S.rankBest = { day, tier };
  push('rank', tier === 1 ? 'You are #1 on the leaderboard' : 'You reached the Top ' + tier, 'Rank #' + me.rank + ' in the 24h leaderboard', '#/traders');
}

function xCheck() {
  if (!prefs().all || !prefs().xTracker) return;
  const on = X_ACCOUNTS.filter((a) => xPref(a.id).push); if (!on.length) return;
  const a = rand(on);
  push('x', a.name + ' posted', rand(a.lines), '');
  playSound(xPref(a.id).sound);
}

function fundsCheck() {
  const s = S.sent && S.sent[0];
  if (sentSeen !== null && s && s.id !== sentSeen && prefs().deposits) push('funds', 'Sent ' + s.sol + ' SOL to @' + s.to, 'Withdrawal from your wallet', '#/portfolio', false);
  sentSeen = s ? s.id : '';
}

function followCheck() {
  if (followSeen) S.follow.filter((id) => !followSeen.includes(id)).forEach((id) => { if (Math.random() < 0.35) followBack.push({ id, at: Date.now() + 5000 + Math.random() * 15000 }); });
  followSeen = S.follow.slice();
}

function tick() {
  n++;
  chainCheck();
  if (n % 3 === 0) priceCheck();
  if (n % 5 === 0 && Math.random() < 0.3) friendTrade();
  if (n % 5 === 2) trenchCheck();
  if (n % 15 === 7) signalCheck();
  if (n % 10 === 0) { rankCheck(); briefCheck(); }
  if (n % 90 === 45) xCheck();
  followBack = followBack.filter((f) => {
    if (f.at > Date.now()) return true;
    const b = bots.find((x) => x.id === f.id); if (b && S.follow.includes(f.id)) newFollower(b, 'Followed you back');
    return false;
  });
}

export function start() {
  prefs(); badge();
  if (prefs().announce && !S.welcomed) { S.welcomed = true; push('announce', 'Welcome to RIFT', 'Alerts you turn on in Notification Settings appear here.', '#/notify', false); }
  fundsCheck(); followCheck();
  subscribe((type, data) => {
    if (type === 'tick') return tick();
    if (type === 'state') { fundsCheck(); followCheck(); badge(); return; }
    if (type === 'callout') {
      const p = prefs();
      if (p.friendsCallouts && S.follow.includes(data.bot) && !p.mutedCallouts.includes(data.bot)) push('callout', '@' + data.handle + ' called ' + data.sym, data.text, tok(data.tokenId));
      if (p.trending) {
        const who = new Set(callouts.filter((c) => c.tokenId === data.tokenId && Date.now() - c.ts < 120e3).map((c) => c.bot));
        if (who.size >= 3 && Date.now() - (trendAt.get(data.tokenId) || 0) > 600e3) { trendAt.set(data.tokenId, Date.now()); push('trend', data.sym + ' is trending', who.size + ' traders called it in the last 2 minutes', tok(data.tokenId)); }
      }
      return;
    }
    // Jual dengan untung kadang membawa pengikut baru.
    if (type === 'trade' && data.side === 'sell' && data.pnl > 0 && Math.random() < 0.3) { const b = rand(bots); newFollower(b, 'Saw your winning trade'); }
    // Kejadian dari engine yang sudah punya popup sendiri: cukup disimpan di kotak masuk.
    if (type === 'toast') {
      const m = data.msg;
      if (m.startsWith('Alert: ')) push('price', m.slice(7), 'Your price alert', '', false);
      else if (m.startsWith('Order filled') || m.startsWith('Order failed')) push('trade', m, 'Limit order', '#/portfolio', false);
      else if (m.startsWith('Copied @') && alertOn('solana', 'copy')) push('trade', m, 'Copy trade', '#/portfolio', false);
    }
  });
}
