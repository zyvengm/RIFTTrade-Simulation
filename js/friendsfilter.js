// Sheet "Filter" untuk Friends Feed: aktivitas (Trades / Callout), token, jumlah trade minimum, rentang MC.
import { openSheet, closeSheet, I } from './ui.js';
import { esc } from './util.js';

export const defaultFF = () => ({ trades: true, callout: true, rwa: true, min: '', mcMin: '', mcMax: '' });
export const ffActive = (f) => { const d = defaultFF(); return Object.keys(d).some((k) => f[k] !== d[k]); };

const bx = (on) => `<span class="bx" style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border-radius:6px;background:${on ? '#f2f2f2' : 'transparent'};box-shadow:${on ? 'none' : 'inset 0 0 1.5px 1px #6b6b6b'};color:#000">${on ? I.check.replace('<svg', '<svg width="16" height="16"') : ''}</span>`;
const INP = 'width:100%;height:56px;box-sizing:border-box;border:0;border-radius:14px;background:#232323;color:#fff;font:inherit;font-size:18px;padding:0 18px;outline:none';
const LBL = 'color:#bdbdbd;font-size:17px;margin:22px 0 10px';
const btn = 'flex:1;height:52px;border:0;border-radius:26px;font:inherit;font-size:17px;font-weight:700;cursor:pointer';

export function friendsFilterSheet(cur, onApply) {
  let d = { ...cur };
  const sh = openSheet('');
  const row = (k, label) => `<div data-k="${k}" role="checkbox" aria-checked="${d[k]}" tabindex="0" style="display:flex;align-items:center;gap:12px;cursor:pointer">${bx(d[k])}<span style="font-size:18px">${label}</span></div>`;
  const field = (id, ph, val, suf) => `<label style="position:relative;display:block;flex:1;min-width:0"><input id="${id}" type="number" inputmode="decimal" min="0" placeholder="${ph}" value="${esc(val)}" style="${INP}${suf ? ';padding-right:44px' : ''}">${suf ? `<span style="position:absolute;right:18px;top:50%;transform:translateY(-50%);color:#8a8a8a;font-size:18px;pointer-events:none">${suf}</span>` : ''}</label>`;
  function render() {
    sh.innerHTML = `<div class="grab"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid #2a2a2a;margin:0 -16px 4px;padding-left:16px;padding-right:16px"><b style="font-size:22px">Filter</b><button type="button" data-reset style="background:none;border:0;color:#9a9a9a;font:inherit;font-size:18px;cursor:pointer">Reset</button></div>
      <div id="ff-sc" style="max-height:60vh;overflow-y:auto;overscroll-behavior:contain">
        <div style="font-size:21px;font-weight:700;margin:20px 0 16px">Activity</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">${row('trades', 'Trades')}${row('callout', 'Callout')}</div>
        <div style="font-size:21px;font-weight:700;margin:28px 0 16px">Token</div>
        ${row('rwa', 'Show RWA token trades')}
        <div style="${LBL}">Min Trade Amount ($)</div>
        ${field('ff-min', 'Min', d.min)}
        <div style="${LBL}">Trading Token MC</div>
        <div style="display:flex;align-items:center;gap:10px">${field('ff-mcmin', 'Min', d.mcMin, 'K')}<span style="color:#8a8a8a">–</span>${field('ff-mcmax', 'Max', d.mcMax, 'K')}</div>
      </div>
      <div style="display:flex;gap:12px;padding-top:18px"><button type="button" data-close style="${btn};background:#2a2a2a;color:#fff">Cancel</button><button type="button" id="ff-ok" style="${btn};background:#f2f2f2;color:#000">Apply</button></div>`;
    // menggulir isi tidak boleh memicu geser-untuk-menutup milik sheet
    sh.querySelector('#ff-sc').addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }
  const toggle = (r) => {
    const k = r.dataset.k; d[k] = !d[k];
    r.setAttribute('aria-checked', d[k]);
    r.querySelector('.bx').outerHTML = bx(d[k]); // hanya kotaknya yang diganti, isian angka tidak ikut terhapus
  };
  sh.addEventListener('click', (e) => {
    const r = e.target.closest('[data-k]'); if (r) { toggle(r); return; }
    if (e.target.closest('[data-reset]')) { d = defaultFF(); render(); return; }
    if (e.target.closest('#ff-ok')) {
      const num = (id) => { const v = parseFloat(sh.querySelector('#' + id).value); return Number.isFinite(v) && v >= 0 ? String(v) : ''; };
      const out = { ...d, min: num('ff-min'), mcMin: num('ff-mcmin'), mcMax: num('ff-mcmax') };
      if (out.mcMin !== '' && out.mcMax !== '' && +out.mcMin > +out.mcMax) [out.mcMin, out.mcMax] = [out.mcMax, out.mcMin];
      closeSheet(); onApply(out);
    }
  });
  sh.addEventListener('keydown', (e) => {
    const r = e.target.closest('[data-k]');
    if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(r); }
  });
  render();
}
