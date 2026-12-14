# RIFT Trade Simulation - arsitektur

## 1. Stack (satu baris: web statis, ES modules, tanpa build, data di browser)

| layer | pilihan | kenapa |
| --- | --- | --- |
| web app | HTML + CSS + JavaScript ES modules, tanpa framework | npm tidak tersedia saat build; jalan di GitHub Pages / Vercel apa adanya |
| styling | CSS variables (token tema ungu RIFT) | satu file, mudah diganti |
| chart | Canvas 2D buatan sendiri | tanpa dependensi |
| state | localStorage (JSON, versi skema) | game single-player, nol server |
| backend (opsional) | Supabase Postgres + Auth, skema di `schema.sql` | leaderboard global bila `js/config.js` diisi |
| hosting | GitHub Pages atau Vercel (static) | gratis |

Satu aplikasi, nol microservice. Game ini tidak butuh arsitektur aslinya, hanya fiturnya.

## 2. Schema
Lihat `replica/schema.sql`: 7 tabel (profiles, tokens, positions, trades, orders, alerts, watchlist) + view `leaderboard`.
Uang = integer lamports (1 SOL = 1e9), waktu = timestamptz UTC, akses = Postgres RLS per `user_id`.
Mode lokal memakai bentuk data yang sama di localStorage, jadi migrasi ke Supabase tinggal menyalin.

## 3. API (mode lokal = fungsi di `js/engine.js`; mode Supabase = route yang sama)

| fungsi / route | fungsi | siapa | input | output | alur |
| --- | --- | --- | --- | --- | --- |
| buy(tokenId, sol, preset) | beli market | pemain | id, SOL, slippage/fee | trade | Trade |
| sell(tokenId, pct, preset) | jual market | pemain | id, persen | trade + pnl | Trade |
| placeOrder(...) | limit order | pemain | id, sisi, trigger MC, jumlah | order | Order |
| cancelOrder(id) | batalkan | pemain | id | - | Order |
| toggleWatch(tokenId) | watchlist | pemain | id | - | Discover |
| addAlert(...) | alert harga | pemain | id, aturan, target | alert | Token |
| launchToken(...) | Cooking | pemain | nama, ticker, dev buy | token | Cooking |
| copyTrader(botId, rule) | copytrade | pemain | bot, SOL per trade | rule | Track |
| resetAccount() | reset | pemain | - | - | Settings |
| tick() | gerak harga | sistem | - | candle baru | semua |

Tidak ada API privat milik aplikasi asli. Semua data pasar dihasilkan oleh engine sendiri.

## 4. Bagian yang berbahaya
1. **Simulasi harga**: harus terasa nyata tapi adil. Pakai PRNG ber-seed + bonding curve x*y=k, satu sumber kebenaran per token.
2. **Matematika uang**: lamports integer untuk saldo, float hanya untuk harga; selalu bulatkan saat menyimpan.
3. **Performa**: ratusan token ditick tiap detik. Hanya token yang terlihat/di-hold yang menghasilkan candle detail.
4. **Persistensi**: localStorage bisa kosong/terhapus; layar harus tetap jalan dengan state baru, dan ada versi skema untuk migrasi.
5. **Waktu**: semua timestamp UTC (ms), format lokal hanya saat tampil.

## 5. Urutan build
1. Irisan vertikal: engine + store, Trenches, token detail, beli/jual, Portfolio.
2. Must-have: Discover, Traders leaderboard, watchlist, preset.
3. Should: limit order, alert, indikator, kartu PnL, Track, Settings.
4. Could: Cooking, copytrade, Rewards, Supabase sync.
