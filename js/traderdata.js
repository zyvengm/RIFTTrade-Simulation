// Isi halaman profil trader simulasi: posisi terbuka, riwayat posisi tertutup, grafik, dan angka profil.
// Semuanya virtual. Posisi terbuka memakai token yang hidup di engine (nilainya ikut bergerak dan bisa dibuka);
// riwayat tertutup dibuat deterministik dan jumlahnya cocok dengan PnL per rentang di papan peringkat.
import { listTokens, tokens } from './engine.js';
import { person, RANGES } from './leaders.js';
import { mulberry32, hashStr } from './util.js';

const DAY = 864e5;
const PADS = ['Pump', 'Moonshot', 'Bonk', 'Boop', 'Believe', 'Mayhem', 'Bags', 'Studio'];
const A = ['Sol', 'In', 'Banth', 'Do', 'Ink', 'Stonk', 'Rat', 'Goon', 'Hack', 'Wor', 'Mast', 'Pay', 'Frog', 'Moon', 'Rift', 'Pixel', 'Ghost', 'Turbo', 'Chad', 'Nova'];
const B = ['ly', 'star', 'ropic', 'nut', 'launch', 'uals', 'tle', 'man', 'ed', 'gl', 'er', 'ai', 'inu', 'cat', 'wif', 'pepe', 'bot', 'dao', 'x', 'coin'];

let cache = { key: '', map: new Map() };
const openCache = new Map(); // posisi terbuka per trader, tetap selama sesi

const fakeToken = (seed) => {
  const r = mulberry32(seed);
  const sym = A[Math.floor(r() * A.length)] + B[Math.floor(r() * B.length)];
  return { sym: r() < 0.45 ? sym.toUpperCase() : sym, seed: seed | 0, hue: Math.floor(r() * 360), pad: PADS[Math.floor(r() * PADS.length)] };
};

// Posisi tertutup: PnL tiap potongan waktu (24h, 24h-7d, 7d-30d, sebelumnya) dipecah ke beberapa trade, termasuk yang rugi.
function closedOf(p) {
  const key = Math.floor(Date.now() / DAY) + '';
  if (cache.key !== key) cache = { key, map: new Map() };
  let list = cache.map.get(p.id);
  if (list) return list;
  const r = mulberry32(hashStr(p.id + ':closed:' + key));
  const now = Date.now(), dayStart = now - DAY;
  const buckets = [[p.p['24h'], 0, 0.99, 3], [p.p['7d'] - p.p['24h'], 1, 7, 8], [p.p['30d'] - p.p['7d'], 7, 30, 12], [p.p.All - p.p['30d'], 30, 150, 16]];
  list = [];
  buckets.forEach(([sum, from, to, n], bi) => {
    const w = Array.from({ length: n }, (_, i) => (i === 0 ? 2.2 + r() * 3 : r() < 0.28 ? -(0.05 + r() * 0.35) : 0.05 + r() * r()));
    const tw = w.reduce((a, b) => a + b, 0);
    w.forEach((x, i) => {
      const pnl = (sum * x) / tw;
      const pct = pnl < 0 ? -(6 + r() * 62) : i === 0 ? 300 + r() * r() * 2600 : 8 + r() * r() * 220;
      const ts = from === 0 ? dayStart + (0.02 + r() * 0.96) * DAY : now - (from + r() * (to - from)) * DAY;
      const fav = i === 0 && p.fav[bi];
      const tk = fav ? { sym: fav.sym, seed: fav.seed, hue: fav.hue, pad: PADS[fav.seed % PADS.length] } : fakeToken(hashStr(p.id + ':c' + bi + ':' + i));
      list.push({ ...tk, ts, pnl, pct });
    });
  });
  list.sort((a, b) => b.ts - a.ts);
  cache.map.set(p.id, list);
  return list;
}

function openOf(p) {
  let held = openCache.get(p.id);
  if (held) held = held.filter((h) => tokens.has(h.id));
  if (!held || !held.length) {
    const r = mulberry32(hashStr(p.id + ':open'));
    const pool = listTokens((t) => !t.rugged).sort((a, b) => hashStr(p.id + a.id) - hashStr(p.id + b.id));
    held = pool.slice(0, 4 + Math.floor(r() * 6)).map((t) => {
      const entry = t.mc / (0.72 + r() * r() * 1.1); // harga masuk relatif terhadap harga saat pertama dilihat
      const cost = p.cap * (0.012 + r() * r() * 0.14);
      return { id: t.id, entry, cost, realized: r() < 0.3 ? cost * (r() - 0.3) * 0.9 : 0, at: Date.now() - r() * 3 * DAY };
    });
  }
  openCache.set(p.id, held);
  return held.map((h) => {
    const t = tokens.get(h.id);
    const value = h.cost * (t.mc / h.entry), pnl = value - h.cost;
    return {
      id: t.id, sym: t.sym, seed: t.seed, hue: t.hue, pad: t.launchpad, at: h.at, value, qty: (value / t.mc) * t.supply,
      pnl, pct: (pnl / h.cost) * 100, total: pnl + h.realized, totalPct: ((pnl + h.realized) / h.cost) * 100,
    };
  });
}

export function profileData(id) {
  const p = person(id);
  if (!p) return null;
  const r = mulberry32(hashStr(id + ':meta'));
  const open = openOf(p), closed = closedOf(p);
  const buying = p.cap * (0.55 + r() * 0.8) + p.p['24h'] * 0.85;
  const joined = new Date(Date.now() - (160 + r() * 300) * DAY);
  return {
    p, open, closed, buying,
    assets: buying + open.reduce((a, o) => a + o.value, 0),
    following: 1 + Math.floor(r() * r() * 180),
    xFollowers: Math.floor(40 + r() * r() * r() * 24000),
    avgHold: (4 + r() * r() * 900) * 60e3,
    joined: joined.getFullYear() + '/' + String(joined.getMonth() + 1).padStart(2, '0'),
  };
}

// Titik grafik (PnL kumulatif) untuk satu rentang: naik lewat posisi yang ditutup, berakhir tepat di PnL papan.
export function series(d, range, n = 48) {
  const now = Date.now(), span = RANGES.find((x) => x[0] === range)[1];
  const first = d.closed.length ? d.closed[d.closed.length - 1].ts : now - DAY;
  const start = span === Infinity ? first - DAY : now - span;
  const inR = d.closed.filter((c) => c.ts >= start);
  const r = mulberry32(hashStr(d.p.id + range + 'chart'));
  const end = d.p.p[range];
  let noise = 0;
  return Array.from({ length: n }, (_, i) => {
    const t = start + ((now - start) * i) / (n - 1);
    const done = inR.reduce((a, c) => (c.ts <= t ? a + c.pnl : a), 0);
    noise = noise * 0.7 + (r() - 0.5) * end * 0.05;
    return i === 0 ? 0 : i === n - 1 ? end : done * 0.9 + end * 0.1 * (i / n) + noise;
  });
}
