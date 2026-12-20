// Konfigurasi RIFT. Bila dua nilai Supabase terisi, akun, saldo, posisi dan riwayat trade disimpan di server (js/cloud.js).
// Kosongkan keduanya untuk mode lokal murni. supabaseAnonKey adalah kunci PUBLIK (publishable); jangan pernah menaruh service_role key di sini.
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

// Parameter yang bisa diubah admin (disimpan di perangkat ini). Dibaca saat boot, sebelum modul lain memakai CONFIG.
export const ADMIN_CFG_KEY = 'rift.admin.cfg';
export const LIMITS = { startBalance: [0.1, 1000], solUsd: [1, 10000], maxTokens: [20, 200], tickMs: [250, 5000] };
try {
  const o = JSON.parse(localStorage.getItem(ADMIN_CFG_KEY) || '{}');
  for (const k of Object.keys(LIMITS)) { const v = +o[k]; if (Number.isFinite(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1]) CONFIG[k] = v; }
} catch (e) { /* abaikan */ }
