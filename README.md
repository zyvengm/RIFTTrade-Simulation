# RIFT Trade Simulation

<img src="assets/logo.png" width="96" alt="RIFT">

Game simulasi trading memecoin dengan tampilan mobile-first: kartu token Trenches, Discover, halaman token dengan chart dan indikator, Portfolio, Traders, Track, dan Settings. Semua saldo, token, dan trader **virtual**. Modal awal pemain 5 SOL (`CONFIG.startBalance`) dan tidak bisa ditambah. Harga SOL diambil dari harga asli saat game dibuka (Coinbase, lalu Kraken/CoinGecko/Binance sebagai cadangan, 150 USD bila semuanya gagal) dan tetap sepanjang sesi. Akun Bank berisi USD; memindahkan dana antara Bank dan Buying Power memakai harga SOL live (dijeda bila harga live tidak tersedia).
Tidak ada dana asli, tidak ada koneksi blockchain.

## Fitur
- **Trenches**: feed token New / Almost bonded / Migrated, beli cepat 1-tap, preset P1-P3
- **Discover**: Watchlist, Hot Searches, Trending, filter umur / market cap / urutan, pencarian
- **Token detail**: chart candle (1s-1m), indikator MA / EMA / BOLL / RSI, audit token, transaksi terbaru, price alert
- **Trade**: market buy/sell dengan slippage, fee, tip; limit order (buy dip, take profit, stop loss)
- **Traders**: papan peringkat PnL (24h / 7d / 30d / All) dengan kartu "Your rank", filter Everyone / Following / Copying, tab Clans, dan tautan label X. Ketuk trader untuk Follow, CopyTrade otomatis, dan statistiknya (win rate, avg multiple, token terbaik). PnL bot di-skala untuk modal 5 SOL dan berganti urutan tiap hari (UTC); kamu ikut diranking dari PnL realized-mu
- **Track**: Callouts, Friends Feed, Wallet Tracker
- **Portfolio**: total aset, posisi, riwayat trade, order, alert, kartu PnL untuk dibagikan
- **Cooking**: luncurkan token sendiri dan dapat creator rewards
- **Rewards**: credits, daily tasks, lucky spin
- Risiko nyata di dalam game: token berisiko tinggi (dev holding besar, top 10 besar) lebih sering **rug**

## Menjalankan
Tanpa build dan tanpa dependensi. Cukup sajikan folder ini sebagai situs statis:

```bash
python3 -m http.server 8080
# buka http://localhost:8080
```

Bisa langsung di-host di GitHub Pages atau Vercel (folder root).
Progres tersimpan di `localStorage` browser. Reset lewat Settings > Reset account.

## Struktur
```
index.html          shell aplikasi
css/styles.css      tema ungu RIFT
js/engine.js        simulasi pasar, trading, state pemain
js/chart.js         chart candle (canvas)
js/screens/*.js     satu file per layar
replica/            recon, fitur, arsitektur, schema.sql
```

## Backend opsional
`replica/schema.sql` berisi skema Supabase (profil, token, posisi, trade, order, alert, leaderboard global dengan RLS).
Mode default tidak memerlukannya. Isi `js/config.js` hanya jika ingin menyambungkannya.

## Catatan
Proyek ini simulasi untuk hiburan dan belajar. Bukan saran keuangan.
