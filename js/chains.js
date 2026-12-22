// Daftar chain untuk filter Discover dan sheet View Assets di Portfolio (urutan mengikuti sheet referensi).
// Logo diambil dari assets/chains/<file>.png. Kalau file gagal dimuat, tampil lingkaran berhuruf.
// Harga koin native tiap chain berasal dari CoinGecko (js/price.js).
// Catatan: market simulasi RIFT hanya berjalan di Solana. Chain lain bisa dipilih tetapi belum punya token/aset.
import { I, openSheet, closeSheet } from './ui.js';
import { esc, fmtUsd } from './util.js';
import { coinPrice } from './price.js';

export const CHAINS = [
  { id: 'all', name: 'All Chain', globe: true },
  { id: 'solana', name: 'Solana', file: 'solana' },
  { id: 'bsc', name: 'BSC', file: 'bsc' },
  { id: 'robinhood', name: 'Robinhood', file: 'robinhood' },
  { id: 'base', name: 'Base', file: 'base' },
  { id: 'hyperevm', name: 'HyperEVM', file: 'hyperevm' },
  { id: 'ethereum', name: 'Ethereum', file: 'ethereum' },
  { id: 'elysium', name: 'Elysium', file: 'elysium' },
  { id: 'xlayer', name: 'X Layer', file: 'x-layer' },
  { id: 'arbitrum', name: 'Arbitrum', file: 'arbitrum' },
  { id: 'avalanche', name: 'Avalanche', file: 'avalanche' },
  { id: 'stable', name: 'Stable', file: 'stable' },
  { id: 'arc', name: 'Arc', file: 'arc' },
  { id: 'megaeth', name: 'MegaETH', file: 'megaeth' },
  { id: 'monad', name: 'Monad', file: 'monad' },
];

// Chain yang dibuka dalam mode WebView di referensi (bagian bawah daftar).
// Isi daftar ini kalau sudah tahu chain-nya; bagian + catatan WebView otomatis muncul kalau tidak kosong.
export const WEBVIEW_CHAINS = [];

export const chainById = (id) => CHAINS.concat(WEBVIEW_CHAINS).find((c) => c.id === id) || CHAINS[1];

export function chainIcon(c, size = 40) {
  const base = `display:inline-flex;align-items:center;justify-content:center;flex:none;position:relative;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden`;
  if (c.globe) return `<span style="${base}">${I.globe.replace('<svg', '<svg width="100%" height="100%" style="color:#fff"')}</span>`;
  const letter = esc(c.name.charAt(0));
  return `<span style="${base};background:#2a2a2a;color:#fff;font-weight:700;font-size:${Math.round(size * 0.45)}px">${letter}<img src="assets/chains/${c.file}.png" alt="" loading="lazy" onerror="this.style.display='none'" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></span>`;
}

// Baris harga koin native sebuah chain, misalnya "ETH $3,120 +1.2%". Kosong bila datanya belum ada (CoinGecko belum menjawab).
const fmtP = (v) => (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
export function chainPriceLine(id) {
  const p = coinPrice(id);
  if (!p) return '';
  const c = p.chg == null ? '' : ` <span class="${p.chg >= 0 ? 'up' : 'dn'}">${p.chg >= 0 ? '+' : ''}${p.chg.toFixed(1)}%</span>`;
  return `${p.sym} $${fmtP(p.usd)}${c}`;
}

// Semua token di simulasi berasal dari Solana; "All Chain" dan "Solana" menampilkan semuanya.
export const chainHasTokens = (id) => id === 'all' || id === 'solana';

export function chainSheet(current, onPick) {
  const row = (c) => { const pl = chainPriceLine(c.id); return `<div class="opt ${c.id === current ? 'on' : ''}" data-ch="${c.id}"><span class="l">${chainIcon(c, 40)}<span>${esc(c.name)}${pl ? `<small>${pl}</small>` : ''}</span></span><i class="radio"></i></div>`; };
  const web = WEBVIEW_CHAINS.length ? `<p class="mut" style="margin:14px 0 10px;line-height:1.4">The following chain will open in WebView mode.</p>${WEBVIEW_CHAINS.map(row).join('')}` : '';
  const sh = openSheet(`<div class="sh-t">Select Chain</div><div style="max-height:62vh;overflow-y:auto;overscroll-behavior:contain">${CHAINS.map(row).join('')}${web}</div>`);
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-ch]'); if (d) { closeSheet(); onPick(d.dataset.ch); } });
}

// ---------- View Assets (Portfolio) ----------
// Pilihan: 'total' (Total Assets), 'public' (Public Wallets) atau id chain. Disimpan supaya sama setelah refresh.
const VIEW_KEY = 'rift.assetView';
export function loadAssetView() {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === 'total' || v === 'public' || CHAINS.concat(WEBVIEW_CHAINS).some((c) => c.id === v && c.id !== 'all') ? v : 'solana';
  } catch (e) { return 'solana'; }
}
export function saveAssetView(v) { try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* abaikan */ } }
// Aset hanya ada di Solana; Total Assets dan Public Wallets mencakup Solana saja.
export const assetViewHasTokens = (v) => v === 'total' || v === 'public' || chainHasTokens(v);
// Ikon + nama untuk tombol chain di header Portfolio.
export function assetViewChip(v) {
  if (v === 'total' || v === 'public') return { icon: chainIcon(CHAINS[0], 18), name: v === 'total' ? 'All Chain' : 'Public' };
  const c = chainById(v);
  return { icon: chainIcon(c, 18), name: c.name };
}
// usd: total aset akun dalam USD (semua ada di Solana). Chain lain tampil $0.00.
export function assetsSheet(current, usd, onPick) {
  const wal = (n, extra) => `<small style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${I.wallet.replace('<svg', '<svg width="15" height="15"')}${n}${extra ? ` · ${extra}` : ''}</small>`;
  const top = (id, name, note) => `<div class="opt ${current === id ? 'on' : ''}" data-av="${id}"><span>${name}<small>${note}</small></span><span class="inl ${current === id ? '' : 'mut'}">${fmtUsd(usd)} <i class="radio"></i></span></div>`;
  const row = (c) => {
    const has = chainHasTokens(c.id), on = current === c.id;
    return `<div class="opt ${on ? 'on' : ''}" data-av="${c.id}"><span class="l">${chainIcon(c, 40)}<span>${esc(c.name)}${wal(has ? '1/1' : '1', chainPriceLine(c.id))}</span></span><span class="inl ${on ? '' : 'mut'}">${fmtUsd(has ? usd : 0)} <i class="radio"></i></span></div>`;
  };
  const list = CHAINS.slice(1).concat(WEBVIEW_CHAINS);
  const sh = openSheet(`<div class="sh-t">View Assets</div><div style="max-height:62vh;overflow-y:auto;overscroll-behavior:contain">${top('total', 'Total Assets', 'Everything you hold')}${top('public', 'Public Wallets', 'Assets the public can see')}${list.map(row).join('')}</div>`);
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-av]'); if (d) { closeSheet(); onPick(d.dataset.av); } });
}
