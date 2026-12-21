// Data papan peringkat RIFT: trader simulasi (PnL per rentang, token, clan) + posisi pemain.
// Angka bot dibuat deterministik per hari (UTC): papan 24h berganti tiap hari, stabil sepanjang hari.
import { S, bots, tokens, SOL_USD } from './engine.js';
import { mulberry32, hashStr, clamp } from './util.js';

export const RANGES = [['24h', 864e5], ['7d', 7 * 864e5], ['30d', 30 * 864e5], ['All', Infinity]];
export const TOP = 100; // jumlah baris yang ditampilkan di papan Traders (peringkat 1-100)

// Clan simulasi. `glyph` = indeks lambang di layar Traders.
export const CLANS = [
  { id: 'void', name: 'Void Walkers', hue: 268, glyph: 0 },
  { id: 'moon', name: 'Moon Mafia', hue: 46, glyph: 4 },
  { id: 'pixel', name: 'Pixel Pact', hue: 150, glyph: 2 },
  { id: 'rekt', name: 'Rekt Raiders', hue: 350, glyph: 3 },
  { id: 'neon', name: 'Neon Syndicate', hue: 195, glyph: 1 },
  { id: 'crown', name: 'Crown Guild', hue: 24, glyph: 5 },
];

const NA = ['Pepe', 'Doge', 'Moon', 'Rift', 'Void', 'Neon', 'Ghost', 'Pixel', 'Turbo', 'Chad', 'Wojak', 'Shiba', 'Nova', 'Cyber', 'Bonk', 'Frog', 'Cat', 'Sigma', 'Rekt', 'Based', 'Degen', 'Lunar', 'Shadow', 'Crown', 'King', 'Zen', 'Blaze', 'Mega', 'Wizard', 'Alpha', 'Meme', 'Hyper', 'Cosmic', 'Retro'];
const NB = ['Coin', 'Inu', 'AI', 'Cat', 'Dog', 'Frog', 'Wif', 'Hat', 'Pump', 'Gem', 'Bot', 'Fi', 'Swap', 'Man', 'Bull', 'Bear', 'Rocket', 'Mind', 'Soul', 'Rat', 'Duck', 'Punk', 'Ape', 'Bird', 'Cult', 'Dao', 'Core', 'Sage', 'Mage', 'Knight'];
const MARKS = ['\u{1F536}', '\u{1F48E}', '\u{1F525}', '\u{1F438}', '\u{1F9F2}', '\u{1F98D}'];
const TAGS = ['', '_sol', 'x', '_eth', '01', '_degen', 'fi', '_gm'];

const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const dayNo = () => Math.floor(Date.now() / 864e5);
const KEYS = RANGES.map((r) => r[0]);

function profile(b, i, dn) {
  const r = mulberry32(i * 7919 + 4217);
  const cap = (0.8 + Math.pow(r(), 2.4) * 14) * 1000;      // skala modal trader (USD)
  const skill = clamp((b.win - 0.35) / 0.5, 0, 1);          // 0..1, dari win rate bot
  const gp = gauss(r);                                      // kemampuan/keberuntungan yang menetap
  const inClan = r() < 0.65, clanPick = r(), markPick = r(), tagPick = r();
  // Papan hanya memuat trader yang profit, jadi PnL tiap bot selalu positif: modal x lognormal per potongan waktu.
  // Potongan dijumlahkan sehingga 7d memuat 24h, 30d memuat 7d, All memuat 30d.
  const part = (c, sg, seed) => {
    const g = 0.45 * gp + 0.893 * gauss(mulberry32(i * 104729 + seed * 6151 + 11));
    return cap * Math.exp(g * sg) * c * (0.6 + 0.8 * skill);
  };
  const p24 = part(0.17, 0.95, dn);
  const p7 = p24 + part(0.64, 0.9, 100000 + Math.floor(dn / 7));
  const p30 = p7 + part(1.68, 0.85, 200000 + Math.floor(dn / 30));
  const pAll = p30 + part(6.2, 0.8, 300000);

  const q = mulberry32(i * 31337 + dn);
  const nAll = 40 + b.tr;
  const n = { '24h': 1 + Math.round(nAll * 0.016) + Math.floor(q() * 3), '7d': 2 + Math.round(nAll * 0.09), '30d': 3 + Math.round(nAll * 0.3), All: nAll };
  const wr = (k) => clamp(b.win + (mulberry32(hashStr(b.id + k + (k === '24h' ? dn : 0)))() - 0.5) * 0.2, 0.2, 0.92);
  const w = { '24h': wr('24h'), '7d': wr('7d'), '30d': wr('30d'), All: b.win };
  const tk = {};
  KEYS.forEach((k) => { tk[k] = Math.max(1, Math.round(n[k] * (0.35 + q() * 0.3))); });

  // Token andalan: yang multiple-nya terbesar di depan. Ikonnya tetap sama di semua rentang.
  const fav = Array.from({ length: 6 }, (_, k) => {
    const t = mulberry32(hashStr(b.id + ':tok' + k));
    const a = NA[Math.floor(t() * NA.length)], c = NB[Math.floor(t() * NB.length)];
    return { sym: (a.slice(0, 4) + c.slice(0, 2)).toUpperCase(), name: a === c ? a : a + ' ' + c, seed: hashStr(b.id + ':ic' + k), hue: Math.floor(t() * 360), x: +(2 + t() * t() * 60 / (1 + k * 0.6)).toFixed(1) };
  }).sort((a, c) => c.x - a.x);

  const slug = b.handle.toLowerCase().replace(/[^a-z0-9_]/g, '');
  return {
    id: b.id, bot: b, name: b.handle, tag: '@' + slug + TAGS[Math.floor(tagPick * TAGS.length)], hue: b.hue,
    mark: markPick < 0.22 ? MARKS[Math.floor((markPick / 0.22) * MARKS.length)] : '',
    clan: inClan ? Math.floor(clanPick * CLANS.length) : -1, cap,
    p: { '24h': p24, '7d': p7, '30d': p30, All: pAll }, n, w, tk, fav,
  };
}

let cache = { key: '', list: [] };
function people() {
  const dn = dayNo(), key = dn + ':' + bots.length;
  if (cache.key !== key) cache = { key, list: bots.map((b, i) => profile(b, i, dn)) };
  return cache.list;
}

// Data satu trader simulasi (dipakai halaman profil). PnL per rentang = angka yang sama dengan di papan.
export const person = (id) => people().find((p) => p.id === id);

// Posisi pemain: PnL realized dalam rentang (USD, harga SOL sesi ini) + token yang pernah ia trade.
export function mine(range) {
  const since = Date.now() - RANGES.find((r) => r[0] === range)[1], px = SOL_USD();
  const tr = S.trades.filter((t) => t.ts >= since);
  const sells = tr.filter((t) => t.side === 'sell' && t.pnl != null);
  // "All" memakai total realized di akun (tidak ikut terpotong batas 300 riwayat trade).
  const pnl = (range === 'All' ? S.realized : sells.reduce((a, t) => a + t.pnl, 0)) * px;
  const seen = new Set(), fav = [];
  for (const t of tr) {
    if (seen.has(t.tokenId)) continue;
    seen.add(t.tokenId);
    const live = tokens.get(t.tokenId);
    fav.push({ sym: t.sym, name: t.sym, seed: live ? live.seed : hashStr(t.sym), hue: t.hue ?? (live ? live.hue : 270) });
  }
  return {
    id: 'me', me: true, name: S.displayName || S.handle, tag: '@' + (S.xHandle || S.handle), mark: '', hue: 280, clan: -1,
    pnl, trades: tr.length, win: sells.length ? sells.filter((t) => t.pnl > 0).length / sells.length : null, toks: seen.size, fav,
  };
}

// Trader yang profit saja (termasuk pemain bila PnL-nya positif), urut PnL tertinggi. `rank` = posisi global.
export function board(range) {
  const rows = people().map((p) => ({ id: p.id, bot: p.bot, name: p.name, tag: p.tag, mark: p.mark, hue: p.hue, clan: p.clan, pnl: p.p[range], trades: p.n[range], win: p.w[range], toks: p.tk[range], fav: p.fav }));
  const you = mine(range);
  if (you.pnl >= 0.005) rows.push(you); // PnL nol atau rugi tidak masuk papan
  rows.sort((a, b) => b.pnl - a.pnl);
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// Peringkat clan = jumlah PnL anggotanya pada rentang yang sama.
export function clanBoard(range) {
  const by = new Map();
  people().forEach((p) => {
    if (p.clan < 0) return;
    const c = by.get(p.clan) || { ...CLANS[p.clan], idx: p.clan, members: [], pnl: 0 };
    c.members.push({ id: p.id, name: p.name, tag: p.tag, hue: p.hue, pnl: p.p[range] });
    c.pnl += p.p[range];
    by.set(p.clan, c);
  });
  const rows = [...by.values()];
  rows.forEach((c) => c.members.sort((a, b) => b.pnl - a.pnl));
  rows.sort((a, b) => b.pnl - a.pnl);
  rows.forEach((c, i) => { c.rank = i + 1; });
  return rows;
}
