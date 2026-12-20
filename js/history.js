// Riwayat harga per menit untuk jendela waktu panjang (6h, 24h) di Discover.
// Candle detik di engine hanya menyimpan ~20 menit, jadi 1h/6h/24h tidak bisa dihitung darinya.
// Modul ini mencatat 1 titik per menit (maks 24 jam) lewat event tick, tanpa mengubah engine.
// Saat token pertama kali dilihat: bagian yang tercakup candle diambil dari candle asli, bagian yang lebih tua
// (token legacy yang sudah berumur jam/hari) diisi jalan acak mundur dari harga sekarang, bukan data nyata.
import { tokens, subscribe, tokenChange } from './engine.js';
import { gauss } from './util.js';

const STEP = 60000, MAX = 1440; // 1 menit, 24 jam
const hist = new Map(); // id token -> [{ t, c }] urut naik

function build(t) {
  const c = t.candles, now = Date.now();
  let h = [];
  // bagian nyata: sampel candle tiap 60 detik (dari yang terbaru ke belakang)
  for (let i = c.length - 1; i >= 0; i -= 60) h.push({ t: c[i].t, c: c[i].c });
  h.reverse();
  // bagian lebih tua dari candle: sintetis, mundur dari harga tertua yang diketahui
  const startT = h.length ? h[0].t : now, startC = h.length ? h[0].c : t.mc;
  const n = Math.min(Math.floor((startT - t.born) / STEP), MAX - h.length);
  if (n > 0) {
    const back = []; let ts = startT, px = startC;
    for (let k = 0; k < n; k++) { ts -= STEP; px = Math.max(600, px * Math.exp(gauss() * 0.012)); back.push({ t: ts, c: px }); }
    h = back.reverse().concat(h);
  }
  return h;
}
function ensure(t) {
  let h = hist.get(t.id);
  if (!h) { h = build(t); hist.set(t.id, h); }
  return h;
}

let n = 0;
subscribe((type) => {
  if (type !== 'tick') return;
  const now = Date.now();
  for (const t of tokens.values()) {
    const h = ensure(t), last = h[h.length - 1];
    if (!last || now - last.t >= STEP) { h.push({ t: now, c: t.mc }); if (h.length > MAX) h.shift(); }
  }
  if (++n % 120 === 0) for (const id of hist.keys()) if (!tokens.has(id)) hist.delete(id); // buang token yang sudah di-prune
});

// Perubahan harga (%) dalam jendela `secs` detik. Jendela pendek memakai candle detik, yang panjang memakai riwayat menit.
// Token yang lebih muda dari jendelanya dihitung sejak peluncuran.
export function windowChange(t, secs) {
  const c = t.candles; if (!c.length) return 0;
  if (secs < c.length) return tokenChange(t, secs);
  const h = ensure(t), target = c[c.length - 1].t - secs * 1000;
  let base = h.length ? h[0].c : c[0].c;
  for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= target) { base = h[i].c; break; }
  return (t.mc / base - 1) * 100;
}
