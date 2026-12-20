// Konfigurasi RIFT. Semua data game disimpan lokal di browser.
// Isi dua nilai Supabase di bawah HANYA bila ingin leaderboard global (lihat replica/schema.sql).
export const CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  solUsd: 150,            // harga cadangan bila harga asli gagal diambil (USD)
  startBalance: 5,        // modal awal (SOL). Tidak ada cara menambah saldo
  tickMs: 1000,           // kecepatan simulasi
  maxTokens: 90,
  bondMc: 69000,          // MC migrasi ke DEX (USD)
  almostBondMc: 45000,
  version: 3,
};
