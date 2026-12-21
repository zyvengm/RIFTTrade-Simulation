// Sheet "Select Chain" multi-pilih untuk tombol All di Track (Callouts / Friends Feed).
// Logo memakai assets/chains lewat chainIcon().
import { openSheet, closeSheet, I } from './ui.js';
import { CHAINS, chainIcon } from './chains.js';
import { esc } from './util.js';

const LIST = CHAINS.filter((c) => c.id !== 'all');
export const allChainIds = () => LIST.map((c) => c.id);

// Teks tombol: "All", nama chain bila hanya satu, atau jumlahnya.
export function chainFilterLabel(ids) {
  if (ids.length === LIST.length) return 'All';
  if (ids.length === 1) return LIST.find((c) => c.id === ids[0]).name;
  return ids.length + ' Chains';
}

const box = (on) => `<span style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border-radius:6px;background:${on ? '#f2f2f2' : 'transparent'};box-shadow:${on ? 'none' : 'inset 0 0 0 1.5px #6b6b6b'};color:#000">${on ? I.check.replace('<svg', '<svg width="16" height="16"') : ''}</span>`;
const btn = 'flex:1;height:52px;border:0;border-radius:26px;font:inherit;font-size:16px;font-weight:700;cursor:pointer';

export function selectChainsSheet(current, onApply) {
  const sel = new Set(current);
  const sh = openSheet(`<div class="sh-t">Select Chain</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 12px">
      <span class="mut">Chain <b id="sc-n" style="color:#fff"></b></span>
      <button type="button" id="sc-all" role="checkbox" style="display:flex;align-items:center;gap:10px;background:none;border:0;padding:0;color:#fff;font:inherit;cursor:pointer"></button></div>
    <div id="sc-list" style="max-height:50vh;overflow-y:auto;overscroll-behavior:contain"></div>
    <div style="display:flex;gap:12px;padding-top:12px">
      <button type="button" id="sc-reset" style="${btn};background:#2a2a2a;color:#fff">Reset</button>
      <button type="button" id="sc-ok" style="${btn};background:#f2f2f2;color:#000"></button></div>`);
  const list = sh.querySelector('#sc-list'), ok = sh.querySelector('#sc-ok'), all = sh.querySelector('#sc-all');
  // menggulir daftar tidak boleh memicu geser-untuk-menutup milik sheet
  list.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

  function render() {
    const full = sel.size === LIST.length;
    list.innerHTML = LIST.map((c) => `<div data-ch="${c.id}" role="checkbox" aria-checked="${sel.has(c.id)}" tabindex="0" style="display:flex;align-items:center;gap:14px;padding:14px 16px;margin-bottom:10px;border-radius:14px;border:1px solid ${sel.has(c.id) ? '#d4d4d4' : '#333'};cursor:pointer">${chainIcon(c, 36)}<span style="flex:1">${esc(c.name)}</span>${box(sel.has(c.id))}</div>`).join('');
    sh.querySelector('#sc-n').textContent = sel.size + '/' + LIST.length;
    all.innerHTML = box(full) + 'Select All';
    all.setAttribute('aria-checked', full);
    ok.textContent = `Apply (${sel.size})`;
    ok.disabled = sel.size === 0;
    ok.style.opacity = sel.size ? 1 : 0.4;
  }
  const toggle = (row) => {
    const id = row.dataset.ch, top = list.scrollTop;
    sel.has(id) ? sel.delete(id) : sel.add(id);
    render(); list.scrollTop = top;
  };
  list.addEventListener('click', (e) => { const d = e.target.closest('[data-ch]'); if (d) toggle(d); });
  list.addEventListener('keydown', (e) => {
    const d = e.target.closest('[data-ch]');
    if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(d); }
  });
  all.onclick = () => {
    if (sel.size === LIST.length) sel.clear(); else LIST.forEach((c) => sel.add(c.id));
    render();
  };
  sh.querySelector('#sc-reset').onclick = () => { LIST.forEach((c) => sel.add(c.id)); render(); };
  ok.onclick = () => { closeSheet(); onApply(allChainIds().filter((id) => sel.has(id))); };
  render();
}
