// Sheet "Send to": cari penerima lewat username (atau tempel dari clipboard), lalu lanjut ke sheet jumlah di bank.js.
// Penerima di simulasi = trader bot. Alamat Solana tidak bisa dipakai karena tidak ada dompet nyata.
import { S, bots } from './engine.js';
import { I, avatar, openSheet, closeSheet, showToast } from './ui.js';
import { esc, fmtNum } from './util.js';

const SOL_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const CLIP = '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M9.500 3h5l.8 1.800H18a1.500 1.500 0 011.500 1.500v13.200A1.500 1.500 0 0118 21H6a1.500 1.500 0 01-1.500-1.500V6.300A1.500 1.500 0 016 4.800h2.700zM8.500 10v1.800h7V10zm0 3.700v1.800h4.500v-1.800z"/></svg>';
const fit = (s) => s.replace('<svg', '<svg width="100%" height="100%"');

// handle yang pernah dikirimi (terbaru dulu, unik)
function recents() {
  const seen = new Set(), out = [];
  for (const t of S.bank.txs) {
    if (t.type !== 'send' || seen.has(t.to)) continue;
    const b = bots.find((x) => x.handle === t.to);
    if (b) { seen.add(t.to); out.push(b); }
    if (out.length >= 4) break;
  }
  return out;
}

export function sendToSheet(onPick) {
  const sh = openSheet(`<div class="sh-t">Send to</div><div style="min-height:78vh">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
      <label style="flex:1;min-width:0;display:flex;align-items:center;gap:12px;height:60px;padding:0 14px 0 18px;background:#262626;border-radius:30px;color:#8a8a8a">
        <span style="flex:none;width:24px;height:24px">${fit(I.search)}</span>
        <input id="st-q" placeholder="Username or Solana address" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Username or Solana address" style="flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:inherit;font-size:17px">
        <button type="button" id="st-paste" aria-label="Paste from clipboard" style="flex:none;width:28px;height:28px;padding:0;background:none;border:0;color:#9a9a9a">${CLIP}</button></label>
      <button type="button" id="st-scan" aria-label="Scan QR code" style="flex:none;width:60px;height:60px;padding:16px;border-radius:50%;background:#262626;border:0;color:#fff">${fit(I.scan)}</button></div>
    <div id="st-list"></div></div>`);
  const q = sh.querySelector('#st-q'), list = sh.querySelector('#st-list');
  let shown = [];
  const row = (b) => {
    const i = shown.push(b) - 1, f = S.follow.includes(b.id);
    return `<div data-i="${i}" role="button" tabindex="0" style="display:flex;align-items:center;gap:14px;padding:11px 4px;cursor:pointer">${avatar({ handle: b.handle, hue: b.hue }, 'round s')}
      <span style="flex:1;min-width:0"><b style="display:block;font-size:17px">@${esc(b.handle)}</b><span class="mut" style="font-size:13px">${fmtNum(b.followers)} followers · ${b.hit}% hit${f ? ' · Following' : ''}</span></span>
      <span class="mut" style="width:20px;height:20px;flex:none">${fit(I.chevR)}</span></div>`;
  };
  const head = (t) => `<div class="mut" style="font-size:13px;font-weight:600;margin:14px 0 4px;letter-spacing:.2px">${t}</div>`;
  function render() {
    shown = [];
    const term = q.value.trim().replace(/^@/, ''), tl = term.toLowerCase();
    if (!term) {
      const rc = recents(), ids = new Set(rc.map((b) => b.id));
      const rest = bots.filter((b) => !ids.has(b.id)).sort((a, b) => (S.follow.includes(b.id) ? 0 : 1) - (S.follow.includes(a.id) ? 0 : 1) || b.followers - a.followers);
      list.innerHTML = (rc.length ? head('Recent') + rc.map(row).join('') : '') + head('Traders') + rest.map(row).join('');
      return;
    }
    if (SOL_ADDR.test(term)) {
      list.innerHTML = `<div class="mut" style="padding:18px 4px;line-height:1.5">Sending to a Solana address isn't available in the simulation. Funds can only go to traders on RIFT, so search by username.</div>`;
      return;
    }
    const res = bots.filter((b) => b.handle.toLowerCase().includes(tl))
      .sort((a, b) => (a.handle.toLowerCase().startsWith(tl) ? 0 : 1) - (b.handle.toLowerCase().startsWith(tl) ? 0 : 1) || b.followers - a.followers);
    list.innerHTML = res.length ? res.map(row).join('') : `<div class="mut" style="padding:18px 4px">No user found for “${esc(term)}”.</div>`;
  }
  q.addEventListener('input', render);
  sh.querySelector('#st-paste').onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t) return showToast('Clipboard is empty'); q.value = t.trim().slice(0, 64); render(); } catch (e) { showToast('Clipboard is not available'); }
  };
  sh.querySelector('#st-scan').onclick = () => showToast("QR scan isn't available in the simulation");
  list.addEventListener('click', (e) => {
    const d = e.target.closest('[data-i]'); if (!d) return;
    const b = shown[+d.dataset.i]; if (!b) return;
    closeSheet(); onPick(b.handle);
  });
  render();
}
