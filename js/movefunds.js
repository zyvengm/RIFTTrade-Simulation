// Sheet "Move Funds" (tombol titik tiga di Portfolio): Withdraw, Transfer, Send.
// Ketiganya memakai alur Bank yang sudah ada (PIN, batas, riwayat). Sheet ini menaruh aksi yang diminta di
// sessionStorage lalu membuka #/bank; bank.js membukakan sheet jumlah yang sesuai begitu Bank terbuka
// (setelah daftar/login kalau belum).
import { I, openSheet, closeSheet } from './ui.js';

export const BANK_PENDING_KEY = 'rift.bank.pending';
const sz = (s) => s.replace('<svg', '<svg width="100%" height="100%"');
const UP = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l7.500 8.500h-4.700V21H9.200v-9.500H4.500z"/></svg>';

// aksi di sheet -> aksi di bank.js: Withdraw = Buying Power ke Bank, Transfer = Bank ke Buying Power, Send = kirim ke trader lain
const ACTS = [
  { id: 'withdraw', icon: UP, title: 'Withdraw', note: 'From Buying Power to your RIFT Bank account' },
  { id: 'fund', icon: I.swap, title: 'Transfer', note: 'Move funds from your Bank to Buying Power' },
  { id: 'send', icon: I.tg, title: 'Send', note: 'To friends on RIFT' },
];

export function moveFundsSheet() {
  const card = (a) => `<div data-mf="${a.id}" role="button" tabindex="0" style="display:flex;align-items:center;gap:16px;padding:18px 16px;margin-bottom:12px;border:1px solid rgba(255,255,255,.1);border-radius:18px;cursor:pointer">
    <span style="flex:none;width:48px;height:48px;border-radius:50%;background:#262626;display:flex;align-items:center;justify-content:center;color:#fff"><span style="display:block;width:22px;height:22px">${sz(a.icon)}</span></span>
    <span style="flex:1;min-width:0"><b style="display:block;font-size:20px">${a.title}</b><span class="mut" style="display:block;font-size:15px;line-height:1.35;margin-top:2px">${a.note}</span></span>
    <span class="mut" style="flex:none;display:block;width:22px;height:22px">${sz(I.chevR)}</span></div>`;
  const sh = openSheet(`<div class="sh-t">Move Funds</div>${ACTS.map(card).join('')}`);
  sh.addEventListener('click', (e) => {
    const d = e.target.closest('[data-mf]'); if (!d) return;
    closeSheet();
    try { sessionStorage.setItem(BANK_PENDING_KEY, JSON.stringify({ a: d.dataset.mf, ts: Date.now() })); } catch (err) { /* abaikan */ }
    location.hash = '#/bank';
  });
}
