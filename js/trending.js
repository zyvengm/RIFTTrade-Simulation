// Mengisi Hot Searches dan Trending di Discover dengan data asli CoinGecko lewat /api/trending (api/trending.js, Vercel).
// Hasilnya diubah jadi token simulasi yang bisa dibeli (lihat seedTokens di engine.js).
// Tanpa proxy (bukan di Vercel) atau saat CoinGecko gagal, daftar tetap memakai token simulasi biasa.
import { seedTokens } from './engine.js';

async function load(kind) {
  try {
    const r = await fetch('/api/trending?kind=' + kind, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j.items) ? j.items : null;
  } catch (e) { return null; }
}

export async function refreshTrending() {
  const [hot, trend] = await Promise.all([load('hot'), load('trend')]);
  if (hot && hot.length) seedTokens(hot.slice(0, 15), 'hot');
  if (trend && trend.length) seedTokens(trend.slice(0, 20), 'trend');
}

let timer = null;
// Ambil sekali saat boot, lalu tiap 3 menit selagi tab terlihat (respons di-cache 2 menit di Vercel, jadi kuota CoinGecko aman).
export function startTrending() {
  refreshTrending();
  if (!timer) timer = setInterval(() => { if (document.visibilityState === 'visible') refreshTrending(); }, 180000);
}
