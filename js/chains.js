// Daftar chain untuk filter Discover (urutan mengikuti sheet "Select Chain" referensi).
// Logo diambil dari assets/chains/<file>.png. Kalau file gagal dimuat, tampil lingkaran berhuruf.
// Catatan: market simulasi RIFT hanya berjalan di Solana. Chain lain bisa dipilih tetapi belum punya token.
import { I, openSheet, closeSheet } from './ui.js';
import { esc } from './util.js';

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

// Semua token di simulasi berasal dari Solana; "All Chain" dan "Solana" menampilkan semuanya.
export const chainHasTokens = (id) => id === 'all' || id === 'solana';

export function chainSheet(current, onPick) {
  const row = (c) => `<div class="opt ${c.id === current ? 'on' : ''}" data-ch="${c.id}"><span class="l">${chainIcon(c, 40)}<span>${esc(c.name)}</span></span><i class="radio"></i></div>`;
  const web = WEBVIEW_CHAINS.length ? `<p class="mut" style="margin:14px 0 10px;line-height:1.4">The following chain will open in WebView mode.</p>${WEBVIEW_CHAINS.map(row).join('')}` : '';
  const sh = openSheet(`<div class="sh-t">Select Chain</div><div style="max-height:62vh;overflow-y:auto;overscroll-behavior:contain">${CHAINS.map(row).join('')}${web}</div>`);
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-ch]'); if (d) { closeSheet(); onPick(d.dataset.ch); } });
}
