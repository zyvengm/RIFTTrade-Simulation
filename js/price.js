// Harga SOL asli (USD), diambil dari browser pemain. Mencoba beberapa sumber publik berurutan.
const KEY = 'rift.solprice';
const SOURCES = [
  ['https://api.coinbase.com/v2/prices/SOL-USD/spot', (j) => +j.data.amount],
  ['https://api.kraken.com/0/public/Ticker?pair=SOLUSD', (j) => +Object.values(j.result)[0].c[0]],
  ['https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', (j) => +j.solana.usd],
  ['https://api.binance.com/api/v3/ticker/price?symbol=SOLUSDT', (j) => +j.price],
];
async function one(url, parse, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) return null;
    const p = parse(await r.json());
    return Number.isFinite(p) && p > 1 && p < 100000 ? p : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
export function cachedPrice() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.p > 1 && Date.now() - o.t < 7 * 864e5) return o.p; } catch (e) { /* abaikan */ }
  return null;
}
// Mengembalikan { price, src: 'live' | 'cached' | 'fallback' }. Maksimal ~5 detik.
export async function loadSolPrice(fallback) {
  const live = await new Promise((res) => {
    let left = SOURCES.length, done = false;
    const fin = (v) => { if (!done) { done = true; res(v); } };
    setTimeout(() => fin(null), 5000);
    SOURCES.forEach(([u, f]) => one(u, f, 4500).then((p) => { if (p) fin(p); else if (--left === 0) fin(null); }));
  });
  if (live) { try { localStorage.setItem(KEY, JSON.stringify({ p: live, t: Date.now() })); } catch (e) { /* abaikan */ } return { price: live, src: 'live' }; }
  const c = cachedPrice();
  return c ? { price: c, src: 'cached' } : { price: fallback, src: 'fallback' };
}
