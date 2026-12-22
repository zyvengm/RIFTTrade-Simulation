// Pengaturan Chain Alerts per chain. Disimpan di S.notif.chain. Token simulasi hanya ada di Solana,
// jadi chain lain menyimpan pengaturannya tetapi belum punya kejadian.
import { S, save } from './engine.js';
import { CHAINS } from './chains.js';

export const ALERT_CHAINS = CHAINS.filter((c) => c.id !== 'all');
export const TYPES = ['Buy', 'First Buy', 'Buy More', 'Sell', 'Sell Partial', 'Sell All'];
export const GROUPS = { Buy: ['First Buy', 'Buy More'], Sell: ['Sell Partial', 'Sell All'] };
export const MC_PRESETS = [[50, ''], [100, ''], [500, '']];

// Mata uang + pilihan cepat "Vol" untuk Tracked Wallet.
const VOL = {
  solana: ['SOL', 5, 10, 50], bsc: ['BNB', 5, 10, 50], robinhood: ['ETH', 5, 10, 50], base: ['ETH', 0.5, 2, 5], hyperevm: ['HYPE', 5, 10, 50],
  ethereum: ['ETH', 0.5, 2, 5], elysium: ['HYPE', 10, 20, 100], xlayer: ['OKB', 5, 10, 50], arbitrum: ['ETH', 5, 10, 50], avalanche: ['AVAX', 50, 100, 500],
  stable: ['USDT', 5, 10, 50], arc: ['USDC', 5, 10, 50], megaeth: ['ETH', 0.5, 2, 5], monad: ['MON', 1000, 5000, 10000],
};
export const volOf = (id) => ({ unit: VOL[id][0], presets: VOL[id].slice(1) });

// Baris di halaman tiap chain.
export const ITEMS = {
  wallet: ['Tracked Wallet', 'Alerts for tracked wallet trading activity'],
  copy: ['Copy Trade', 'WalletCopy &amp; SignalCopy trade alerts'],
  smart: ['Smart Money Alerts', 'Alerts for smart money net inflows'],
  trenches: ['Trenches Alerts', 'Set personalized alerts for tokens in the trenches.'],
  kol: ['KOL Wallet Net Inflow Signal', 'KOL Wallet Net Inflow Alert'],
  cto: ['CTO Community Takeover', 'Alerts for tokens under community takeover'],
  completed: ['Completed Alert', "Notify when a token's launch is completed and migrating to DEX."],
};
const FULL = ['wallet', 'copy', 'smart', 'trenches', 'kol', 'cto', 'completed'];
const SHORT = ['wallet', 'completed'];
export const itemsOf = (id) => ({ solana: FULL, bsc: FULL, robinhood: ['wallet', 'trenches', 'completed'], ethereum: ['wallet', 'smart', 'kol', 'cto', 'completed'], base: ['wallet', 'smart', 'kol', 'cto', 'completed'] }[id] || SHORT);

const trench = () => ({ on: false, mc: ['', ''], vol: ['', ''], age: ['', ''] });
function defaults(id) {
  const sol = id === 'solana';
  return {
    on: true, wallet: true, copy: sol || id === 'bsc', smart: sol, kol: sol, cto: sol, completed: sol,
    types: TYPES.slice(), vol: ['', ''], mc: ['', ''], wallets: {}, new: trench(), mig: trench(),
  };
}
function root() {
  const n = S.notif || (S.notif = {});
  delete n.chainNew; delete n.chainAlmost; delete n.chainRug; // bentuk pengaturan lama
  if (!n.chain) n.chain = { all: true, by: {} };
  return n.chain;
}
export const allOn = () => root().all;
export function setAll(on) { root().all = on; save(); }
export function chain(id) {
  const by = root().by;
  if (!by[id]) by[id] = defaults(id);
  return by[id];
}
export const chainOn = (id) => root().all && chain(id).on;
// Saklar satu jenis alert di satu chain, dengan memperhitungkan saklar chain dan saklar semua chain.
export const alertOn = (id, key) => chainOn(id) && !!chain(id)[key];
export const wallet = (id, bot) => chain(id).wallets[bot] || { display: true, push: true };
export function setWallet(id, bot, patch) { chain(id).wallets[bot] = { ...wallet(id, bot), ...patch }; save(); }

export const inRange = (v, [from, to]) => (from === '' || v >= +from) && (to === '' || v <= +to);
