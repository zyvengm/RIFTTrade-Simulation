# RIFT Trade Simulation

<img src="assets/logo.png" width="96" alt="RIFT">

A mobile-first memecoin trading simulation game: Trenches token cards, Discover, token pages with charts and indicators, Portfolio, Traders, Track, and Settings. On desktop it switches to a three-pane layout (sidebar, list, token detail panel).

Everything is **virtual**: balances, tokens and traders. There is no real money and no blockchain connection. This is a simulation for fun and learning, not financial advice.

## How it works
- Every player starts with **5 SOL** (`CONFIG.startBalance`). The starting balance cannot be topped up.
- The SOL price is fetched live when the game opens (Coinbase first, then Kraken / CoinGecko / Binance as fallbacks, and 150 USD if all of them fail) and stays fixed for the session.
- Funds can be sent to other traders on RIFT from Buying Power (Move Funds > Send). Sent funds leave your account for good.
- Trades cost a 1% fee plus the preset fee and tip.
- Risky tokens (large dev holding, large top-10 share) are more likely to **rug**.

## Features
- **Trenches**: New / Almost bonded / Migrated token feeds, 1-tap quick buy, presets P1-P3
- **Discover**: Watchlist, Hot Searches, Trending, filters by age / market cap / order, search
- **Token detail**: candle chart (1s-1m), MA / EMA / BOLL / RSI indicators, token audit, recent trades, price alerts
- **Trade**: market buy/sell with slippage, fee and tip; limit orders (buy dip, take profit, stop loss)
- **Traders**: PnL leaderboard (24h / 7d / 30d / All) with a "Your rank" card, Everyone / Following / Copying filters and a Clans tab. Tap a trader to Follow, auto CopyTrade and see stats (win rate, average multiple, best token). Lists the top 100 of 100 simulated traders plus you, profitable traders only: you appear once your realized PnL is positive. Bot PnL is scaled to a 5 SOL bankroll and reshuffles daily (UTC). Tap a trader's photo to open their public profile (simulated assets, PnL chart, open and closed positions, callouts).
- **Notifications**: the bell on Discover opens an in-app inbox. Settings > Notification Settings has an All notifications switch and controls each type (friends' callouts and trades, followers, leaderboard, price alerts, briefs, fictional X accounts). Chain Alerts has a page per chain with Tracked Wallet filters and Trenches alerts; only Solana has simulated tokens, so other chains store settings but never fire. Friend trade alerts follow both Friends' Trades and the Solana Tracked Wallet settings. All events are simulated and only arrive while the app is open; there are no push notifications when it is closed.
- **Manage Wallets** (Settings): create a wallet on any chain, rename, transfer, convert, set public, archive, delete and restore with a `rift-sim-` key. Only Solana wallets trade; EVM wallets are addresses with a zero balance. Real private keys are rejected. Cloud accounts keep their wallets on the server (`rift_wallets`); sending SOL to traders is still local-only.
- **Track**: Callouts, Friends Feed, Wallet Tracker
- **Portfolio**: total assets, positions, trade history, orders, alerts, shareable PnL card
- **Cooking**: launch your own token and earn creator rewards
- **Rewards**: credits, daily tasks, lucky spin

## Accounts and cloud sync
The game can run in two modes:

- **Cloud account (Supabase Auth)**: sign in with email and password. Your balance, positions and trades are stored in your account and restored on any device. Every trade is validated by the server inside an atomic, idempotent database function, so a rejected trade is rolled back in the client.
- **Offline**: choose "Play offline" on the login screen. Progress is saved in this browser's `localStorage` only. Reset it from Settings > Reset account.

Cloud accounts lock the features that are not synced yet (launching tokens, sending funds, creator claims).

Known limitation: the token price used for a trade is sent by the client, so the server cannot verify it yet. Treat the cloud leaderboard as casual play, not a competitive ranking.

## Run locally
No build step and no dependencies. Serve the folder as a static site:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

It can be hosted as-is on GitHub Pages or Vercel (root folder).

## Connect your own Supabase project (optional)
Offline mode works without any backend. To enable cloud accounts:

1. Create a Supabase project and apply the SQL files in `supabase/migrations/` in filename order (SQL Editor, or `supabase db push`). They create the `rift_*` tables with Row Level Security and the `rift_init_account`, `rift_buy`, `rift_sell` and `rift_leaderboard` functions.
2. Put the project URL and the **publishable** key in `js/config.js` (`supabaseUrl`, `supabaseAnonKey`). Never put a `service_role` key in client code.
3. In Supabase Auth settings, add your site URL (for example your Vercel domain) to the redirect URLs, and decide whether email confirmation is required.

If `js/config.js` is left empty the game runs fully offline and the login screen is skipped.

## Project structure
```
index.html          app shell
css/styles.css      RIFT purple theme
css/desktop.css     desktop three-pane layout
css/login.css       login screen theme (loaded only on the login screen)
js/engine.js        market simulation, trading, player state
js/cloud.js         Supabase auth and account sync
js/chart.js         candle chart (canvas)
js/screens/*.js     one file per screen
assets/login/       login artwork (WebP)
supabase/migrations/ database schema used by cloud accounts
replica/            early recon notes
```
