// Konfigurasi RIFT. Semua data game disimpan lokal di browser.
// Isi dua nilai Supabase di bawah HANYA bila ingin leaderboard global (lihat replica/schema.sql).
export const CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  solUsd: 150,            // harga SOL virtual (USD)
  startBalance: 0,        // saldo awal (SOL). Isi lewat tombol + di Portfolio (faucet virtual)
  tickMs: 1000,           // kecepatan simulasi
  maxTokens: 90,
  bondMc: 69000,          // MC migrasi ke DEX (USD)
  almostBondMc: 45000,
  version: 2,
};
