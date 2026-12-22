// Harga asli (USD) diambil dari browser pemain.
// Sumber utama: CoinGecko, satu permintaan untuk koin native SEMUA chain sekaligus (harga + perubahan 24 jam).
// Lewat proxy /api/prices (api/prices.js, Vercel) yang memegang API key di server; kalau proxy tidak ada,
// langsung ke CoinGecko dengan kuota publik. Cadangan khusus SOL: Coinbase, Kraken, Binance (balapan).

const KEY = 'rift.solprice';
const TKEY = 'rift.coinprices';
const CG = 'https://api.coingecko.com/api/v3';

// Koin yang membayar gas di tiap chain (id chain = id di js/chains.js, coin = id koin di CoinGecko).
// Banyak chain memakai koin yang sama: Base, Arbitrum, Robinhood Chain, MegaETH memakai ETH; Elysium memakai HYPE.
// Arc membayar gas dengan USDC dan Stable dengan USDT0 (dipantau lewat harga USDT yang ter-peg 1:1).
// Daftar koin yang diizinkan juga ada di api/prices.js; ubah keduanya bersamaan.
export const NATIVE = {
  solana: { coin: 'solana', sym: 'SOL' },
  bsc: { coin: 'binancecoin', sym: 'BNB' },
  robinhood: { coin: 'ethereum', sym: 'ETH' },
  base: { coin: 'ethereum', sym: 'ETH' },
  hyperevm: { coin: 'hyperliquid', sym: 'HYPE' },
  ethereum: { coin: 'ethereum', sym: 'ETH' },
  elysium: { coin: 'hyperliquid', sym: 'HYPE' },
  xlayer: { coin: 'okb', sym: 'OKB' },
  arbitrum: { coin: 'ethereum', sym: 'ETH' },
  avalanche: { coin: 'avalanche-2', sym: 'AVAX' },
  stable: { coin: 'tether', sym: 'USDT0' },
  arc: { coin: 'usd-coin', sym: 'USDC' },
  megaeth: { coin: 'ethereum', sym: 'ETH' },
  monad: { coin: 'monad', sym: 'MON' },
};
const COINS = [...new Set(Object.values(NATIVE).map((n) => n.coin))];

// tabel harga terakhir yang diketahui: { [coinId]: { usd, chg } }, disimpan supaya tetap ada saat offline
let table = {}, tableAt = 0;
try {
  const o = JSON.parse(localStorage.getItem(TKEY) || 'null');
  if (o && o.table && Date.now() - o.at < 7 * 864e5) { table = o.table; tableAt = o.at; }
} catch (e) { /* abaikan */ }

async function getJson(url, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    return r.ok ? await r.json() : null; // 404 (tanpa proxy), 429 (kuota habis), dan error lain: lanjut ke sumber berikutnya
  } catch (e) { return null; } finally { clearTimeout(t); }
}

async function fetchCoinGecko(ms) {
  const q = `ids=${COINS.join(',')}`;
  let j = await getJson(`/api/prices?${q}`, ms); // proxy server (API key tersimpan di Vercel)
  if (!j) j = await getJson(`${CG}/simple/price?${q}&vs_currencies=usd&include_24hr_change=true`, ms); // langsung, kuota publik
  if (!j) return null;
  const out = {};
  for (const c of COINS) {
    const o = j[c], usd = o ? +o.usd : NaN;
    if (Number.isFinite(usd) && usd > 0) out[c] = { usd, chg: o && Number.isFinite(+o.usd_24h_change) ? +o.usd_24h_change : null };
  }
  return Object.keys(out).length ? out : null;
}

// Perbarui tabel harga dari CoinGecko. Mengembalikan true bila berhasil; bila gagal tabel lama tetap dipakai.
export async function refreshPrices(ms = 4000) {
  const t = await fetchCoinGecko(ms);
  if (!t) return false;
  table = { ...table, ...t }; tableAt = Date.now();
  try { localStorage.setItem(TKEY, JSON.stringify({ table, at: tableAt })); } catch (e) { /* abaikan */ }
  return true;
}
// Harga koin native sebuah chain: { usd, chg (persen 24 jam atau null), sym } atau null bila belum ada datanya.
export function coinPrice(chainId) {
  const n = NATIVE[chainId], p = n && table[n.coin];
  return p ? { usd: p.usd, chg: p.chg, sym: n.sym } : null;
}
export const pricesUpdatedAt = () => tableAt;

// ---------- Harga SOL untuk simulasi (konstan sepanjang sesi) ----------
const BACKUPS = [
  ['https://api.coinbase.com/v2/prices/SOL-USD/spot', (j) => +j.data.amount],
  ['https://api.kraken.com/0/public/Ticker?pair=SOLUSD', (j) => +Object.values(j.result)[0].c[0]],
  ['https://api.binance.com/api/v3/ticker/price?symbol=SOLUSDT', (j) => +j.price],
];
const okPrice = (p) => Number.isFinite(p) && p > 1 && p < 100000;
export function cachedPrice() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.p > 1 && Date.now() - o.t < 7 * 864e5) return o.p; } catch (e) { /* abaikan */ }
  return null;
}
let timer = null;
// Mengembalikan { price, src: 'live' | 'cached' | 'fallback' }. Maksimal sekitar 8 detik.
// Urutan: CoinGecko dulu (sekaligus mengisi harga semua chain), lalu sumber cadangan.
export async function loadSolPrice(fallback) {
  let live = null;
  if (await refreshPrices(4000) && table.solana && okPrice(table.solana.usd)) live = table.solana.usd;
  if (!live) {
    live = await new Promise((res) => {
      let left = BACKUPS.length, done = false;
      const fin = (v) => { if (!done) { done = true; res(v); } };
      setTimeout(() => fin(null), 4000);
      BACKUPS.forEach(([u, f]) => getJson(u, 3800).then((j) => { let p = NaN; try { p = f(j); } catch (e) { /* abaikan */ } if (okPrice(p)) fin(p); else if (--left === 0) fin(null); }));
    });
  }
  // setelah boot, harga semua chain diperbarui tiap menit selagi tab terlihat (hanya untuk tampilan; harga SOL simulasi tetap)
  if (!timer) timer = setInterval(() => { if (document.visibilityState === 'visible') refreshPrices(); }, 60000);
  if (live) { try { localStorage.setItem(KEY, JSON.stringify({ p: live, t: Date.now() })); } catch (e) { /* abaikan */ } return { price: live, src: 'live' }; }
  const c = cachedPrice();
  return c ? { price: c, src: 'cached' } : { price: fallback, src: 'fallback' };
}
