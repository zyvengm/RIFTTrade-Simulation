// Daftar chain untuk filter Discover (urutan mengikuti sheet "Select Chain" referensi).
// Catatan: market simulasi RIFT hanya berjalan di Solana. Chain lain bisa dipilih tetapi belum punya token.
import { I, openSheet, closeSheet } from './ui.js';
import { esc } from './util.js';

const g = (d) => `<svg viewBox="0 0 24 24" width="62%" height="62%" aria-hidden="true">${d}</svg>`;
const SOLG = '<defs><linearGradient id="chsol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945ff"/><stop offset="1" stop-color="#14f195"/></linearGradient></defs><path fill="url(#chsol)" d="M6 16h13l-2 2.500H4zM6 5.500h13l-2 2.500H4zM6 10.700h13l-2 2.500H4z"/>';

export const CHAINS = [
  { id: 'all', name: 'All Chain', bg: 'transparent', ico: I.globe.replace('<svg', '<svg width="100%" height="100%" style="color:#fff"') },
  { id: 'solana', name: 'Solana', bg: '#2a2a2a', ico: g(SOLG) },
  { id: 'bsc', name: 'BSC', bg: '#f0b90b', ico: g('<g fill="#fff"><path d="M12 4l2.200 2.200L12 8.400 9.800 6.200z"/><path d="M6.200 9.800L8.400 12l-2.200 2.200L4 12z"/><path d="M17.800 9.800L20 12l-2.200 2.200L15.600 12z"/><path d="M12 15.600l2.200 2.200L12 20l-2.200-2.200z"/><path d="M12 10.200l1.800 1.800-1.800 1.800-1.800-1.800z"/></g>') },
  { id: 'robinhood', name: 'Robinhood', bg: '#ccff00', ico: g('<path fill="#000" d="M7 19c.8-4.200 3.800-9 10.500-12-.8 4.800-3 8-6 10l-1.200 2.200z"/>') },
  { id: 'base', name: 'Base', bg: '#0052ff', ico: g('<circle cx="12" cy="12" r="7.500" fill="#fff"/><rect x="4" y="11" width="8" height="2.200" fill="#0052ff"/>') },
  { id: 'hyperevm', name: 'HyperEVM', bg: '#0b3d36', ico: g('<path fill="#97fce4" d="M3 12c0 2.200 1.600 3.200 3.200 3.200 2.200 0 2.600-2.200 5.800-2.200s3.600 2.200 5.800 2.200c1.600 0 3.200-1 3.200-3.200S19.400 8.800 17.800 8.800c-2.200 0-2.600 2.200-5.800 2.200S8.400 8.800 6.200 8.800C4.600 8.800 3 9.800 3 12z"/>') },
  { id: 'ethereum', name: 'Ethereum', bg: '#627eea', ico: g('<g fill="#fff"><path d="M12 3l5.500 9.200L12 15.400 6.500 12.200z"/><path d="M12 16.600l5.500-3.200L12 21l-5.500-7.600z"/></g>') },
  { id: 'elysium', name: 'Elysium', bg: '#12343b', ico: g('<g fill="none" stroke="#7fe3d8" stroke-width="1.700" stroke-linecap="round"><path d="M3.500 8.500c2-2 4 2 8.500 0s6 2 8.500 0"/><path d="M3.500 12.500c2-2 4 2 8.500 0s6 2 8.500 0"/><path d="M3.500 16.500c2-2 4 2 8.500 0s6 2 8.500 0"/></g>') },
  { id: 'xlayer', name: 'X Layer', bg: '#2a2a2a', ico: g('<g fill="#fff"><rect x="4" y="4" width="5" height="5"/><rect x="15" y="4" width="5" height="5"/><rect x="9.500" y="9.500" width="5" height="5"/><rect x="4" y="15" width="5" height="5"/><rect x="15" y="15" width="5" height="5"/></g>') },
  { id: 'arbitrum', name: 'Arbitrum', bg: '#213147', ico: g('<path d="M12 3.200l6.600 3.800v7.800L12 20.800l-6.600-6V7z" fill="none" stroke="#28a0f0" stroke-width="1.800" stroke-linejoin="round"/><path d="M9.800 16.500L13 8l1.600 3.500" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>') },
  { id: 'avalanche', name: 'Avalanche', bg: '#e84142', ico: g('<path fill="#fff" d="M12 5l7.500 13.500h-4.800L12 13.500 9.300 18.500H4.500z"/>') },
  { id: 'stable', name: 'Stable', bg: '#00835e', ico: g('<path d="M16.200 8.500c-1-1-2.500-1.500-4.200-1.500-2 0-3.500 1-3.500 2.500S10 12 12 12s3.500 1 3.500 2.500S14 17 12 17c-1.700 0-3.200-.5-4.300-1.600" stroke="#fff" stroke-width="2.100" fill="none" stroke-linecap="round"/>') },
  { id: 'arc', name: 'Arc', bg: '#14264e', ico: g('<path d="M7 18l5-12 5 12M9.500 14.500h5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>') },
  { id: 'megaeth', name: 'MegaETH', bg: '#ffffff', ico: g('<text x="12" y="16.800" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial,sans-serif" fill="#000">M</text>') },
  { id: 'monad', name: 'Monad', bg: '#6e54ff', ico: g('<path d="M12 5.500l6.500 6.500-6.500 6.500L5.500 12z" fill="none" stroke="#fff" stroke-width="2.400" stroke-linejoin="round"/>') },
];

// Chain yang dibuka dalam mode WebView di referensi (bagian bawah daftar).
// Isi daftar ini kalau sudah tahu chain-nya; bagian + catatan WebView otomatis muncul kalau tidak kosong.
export const WEBVIEW_CHAINS = [];

export const chainById = (id) => CHAINS.concat(WEBVIEW_CHAINS).find((c) => c.id === id) || CHAINS[1];

export function chainIcon(c, size = 40) {
  return `<span style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:${size}px;height:${size}px;border-radius:50%;background:${c.bg};overflow:hidden">${c.ico}</span>`;
}

// Semua token di simulasi berasal dari Solana; "All Chain" dan "Solana" menampilkan semuanya.
export const chainHasTokens = (id) => id === 'all' || id === 'solana';

export function chainSheet(current, onPick) {
  const row = (c) => `<div class="opt ${c.id === current ? 'on' : ''}" data-ch="${c.id}"><span class="l">${chainIcon(c, 40)}<span>${esc(c.name)}</span></span><i class="radio"></i></div>`;
  const web = WEBVIEW_CHAINS.length ? `<p class="mut" style="margin:14px 0 10px;line-height:1.4">The following chain will open in WebView mode.</p>${WEBVIEW_CHAINS.map(row).join('')}` : '';
  const sh = openSheet(`<div class="sh-t">Select Chain</div><div style="max-height:62vh;overflow-y:auto;overscroll-behavior:contain">${CHAINS.map(row).join('')}${web}</div>`);
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-ch]'); if (d) { closeSheet(); onPick(d.dataset.ch); } });
}
