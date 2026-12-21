// Sheet "Move Funds" (tombol titik tiga di Portfolio). Sistem Bank sudah dihapus, jadi satu-satunya aksi adalah Send:
// kirim SOL dari Buying Power ke trader lain (lihat js/sendto.js).
import { I, openSheet, closeSheet } from './ui.js';
import { sendFlow } from './sendto.js';

const sz = (s) => s.replace('<svg', '<svg width="100%" height="100%"');
const ACTS = [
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
    sendFlow();
  });
}
