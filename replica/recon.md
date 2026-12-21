# RIFT recon map (dari ±579 screenshot app mobile yang direplika)

Sumber: 4 arsip screenshot app mobile. Brand asli diganti menjadi **RIFT**.
Logo: pixel-art makhluk bermahkota ungu (assets/logo.png). Tema: latar hitam, aksen ungu.

## Navigasi (tab bawah, 5)
| ID | Layar | Isi |
| --- | --- | --- |
| S1 | Discover | Watchlist / Hot Searches / Trending; filter chain, umur, sort, filter angka |
| S2 | Trenches | Feed token: New / Almost bonded / Migrated; kartu token + tombol beli cepat; preset P1-P3, filter launchpad |
| S3 | Track | Callouts, Friends Feed, Wallet Tracker (Activity/Signal), X Tracker, CopyTrade |
| S4 | Traders | Versi lama: Callout God, Top Callers, tab Track/Renames/CopyTrade, filter umur 24H/7D/30D. **Versi terbaru (dipakai di RIFT)**: judul Traders / Clans, tab rentang 24h / 7d / 30d / All, filter "Everyone", kartu "Your rank" (rank, chip Link X, PnL, share), baris trader (rank berwarna emas/perak/perunggu, avatar, nama, @handle, PnL hijau, tumpukan ikon token + hitungan "+N") |
| S5 | Portfolio | Profil, Total Assets, Buying Power, tab Positions/Trades/Order/Callouts, share kartu PnL |

## Layar lain
| ID | Layar | Isi |
| --- | --- | --- |
| S6 | Token detail | Header (MC, ATH), chart candle + timeframe (1s..1D), indikator (MA, EMA, BOLL, SAR, VOL, MACD, KDJ, RSI), tab Callouts/Holders/Activity/Trader, Buy/Sell, token audit, info dasar |
| S7 | Trade sheet | Preset 1-3, slippage, fee, priority fee, tip, anti-MEV, jumlah cepat |
| S8 | Price alert | Aturan: harga naik/turun, MC naik/turun |
| S9 | Share PnL | Kartu PnL (duel/replay), share |
| S10 | Cooking | Launch token: nama, ticker, platform, preset, dev buy |
| S11 | Settings | Trade settings, notifikasi, wallet manager, security, preferences, blacklist, about |
| S12 | Rewards | Credits, daily tasks, lucky spins, raffle |
| S13 | Wallet manager | Buat/import wallet, pilih chain |
| S14 | Copytrade | Wallet copy, signal copy, filter, fee, sell method (TP/SL/TSL) |

## Alur inti (game loop)
1. Mulai dengan saldo virtual 10 SOL.
2. Lihat token baru di Trenches / Discover.
3. Buka token, baca chart, beli dengan SOL virtual.
4. Harga bergerak lewat simulasi (bonding curve, rug, pump).
5. Jual, PnL tercatat, naik peringkat di Leaderboard.

## Data model tersirat
user, wallet, token, candle, position, trade, order (limit), alert, watchlist, trader(bot), callout, copytrade_rule, reward_task.

## Yang sengaja tidak direplika
Dana asli, on-chain, KYC, kartu kripto, login pihak ketiga, API privat. Semua simulasi.
