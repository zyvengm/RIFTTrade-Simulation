// Konfigurasi RIFT. Bila dua nilai Supabase terisi, akun, saldo, posisi dan riwayat trade disimpan di server (js/cloud.js).
// Kosongkan keduanya untuk mode lokal murni. supabaseAnonKey adalah kunci PUBLIK (publishable); jangan pernah menaruh service_role key di sini.
// API key CoinGecko TIDAK diisi di sini: simpan di Vercel sebagai Environment Variable COINGECKO_API_KEY (dipakai api/prices.js).
export const CONFIG = {
  supabaseUrl: 'https://qotuwxrwdnrebzhbrwud.supabase.co',
  supabaseAnonKey: 'sb_publishable_WbqiSoje-mEAAdTLN3g1kQ_Qv7O0hKf',
  solUsd: 150,            // harga cadangan bila harga asli gagal diambil (USD)
  startBalance: 5,        // modal awal (SOL). Tidak ada cara menambah saldo
  tickMs: 1000,           // kecepatan simulasi
  maxTokens: 90,
  bondMc: 69000,          // MC migrasi ke DEX (USD)
  almostBondMc: 45000,
  version: 4,
};
