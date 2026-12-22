// Sheet "Callout Filter" untuk tab Callouts: jenis callout, minimal holdings caller, minimal panjang callout.
// Aturan (simulasi):
//   Only Manifesto   = callout bertulisan panjang (>= MANIFESTO_CHARS karakter)
//   Only KOL         = trader dengan pengikut >= KOL_FOLLOWERS
//   Only Safe Token  = token belum rug, tanpa blacklist/mint/pajak, dev <= 10%, top 10 <= 40%
// Beberapa jenis yang aktif berlaku bersamaan (AND).
import { bots, tokens } from './engine.js';
import { openSheet, closeSheet, I } from './ui.js';
import { esc, hashStr } from './util.js';

const KOL_FOLLOWERS = 3000, MANIFESTO_CHARS = 28;
export const defaultCF = () => ({ manifesto: false, kol: false, safe: false, hold: '', len: '' });
export const cfActive = (f) => { const d = defaultCF(); return Object.keys(d).some((k) => f[k] !== d[k]); };
// Ukuran posisi caller (USD): angka yang sama dengan kolom Position di kartu callout.
export const callerHoldings = (c) => 100 + (hashStr(c.id) % 900);
const isSafe = (t) => !!t && !t.rugged && !t.blacklist && t.noMint && t.tax === 0 && t.devPct <= 10 && t.top10 <= 40;

export function cfPass(f, c) {
  if (f.manifesto && c.text.length < MANIFESTO_CHARS) return false;
  if (f.kol) { const b = bots.find((x) => x.id === c.bot); if (!b || b.followers < KOL_FOLLOWERS) return false; }
  if (f.safe && !isSafe(tokens.get(c.tokenId))) return false;
  const hold = parseFloat(f.hold); if (hold > 0 && callerHoldings(c) < hold) return false;
  const len = parseFloat(f.len); if (len > 0 && c.text.length < len) return false;
  return true;
}

const TYPES = [['manifesto', 'Only Manifesto'], ['kol', 'Only KOL'], ['safe', 'Only Safe Token']];
const badge = `<span style="position:absolute;top:-1.5px;right:-1.5px;width:28px;height:19px;background:#f2f2f2;border-radius:0 13px 0 12px;display:flex;align-items:center;justify-content:center;color:#000">${I.check.replace('<svg', '<svg width="13" height="13"')}</span>`;
const chip = (k, label, on) => `<button type="button" data-k="${k}" aria-pressed="${on}" style="position:relative;height:48px;padding:0 24px;border-radius:14px;background:transparent;color:${on ? '#fff' : '#e6e6e6'};font:inherit;font-size:18px;font-weight:${on ? 600 : 400};cursor:pointer;border:1.5px solid ${on ? '#f2f2f2' : '#333'}">${label}${on ? badge : ''}</button>`;
const LBL = 'font-size:21px;color:#dcdcdc;margin:26px 0 14px';
const btn = 'flex:1;height:52px;border:0;border-radius:26px;font:inherit;font-size:17px;font-weight:700;cursor:pointer';
const field = (id, ph, val, suf) => `<label style="position:relative;display:block"><input id="${id}" type="number" inputmode="decimal" min="0" placeholder="${ph}" value="${esc(val)}" style="width:100%;height:56px;box-sizing:border-box;border:1px solid ${val ? '#bdbdbd' : '#333'};border-radius:14px;background:transparent;color:#fff;font:inherit;font-size:22px;padding:0 96px 0 22px;outline:none"><span style="position:absolute;right:22px;top:50%;transform:translateY(-50%);color:#9a9a9a;font-size:22px;pointer-events:none">${suf}</span></label>`;

export function calloutFilterSheet(cur, onApply) {
  let d = { ...cur };
  const sh = openSheet('');
  function render() {
    sh.innerHTML = `<div class="grab"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid #2a2a2a;margin:0 -16px 0;padding-left:16px;padding-right:16px"><b style="font-size:26px">Callout Filter</b><button type="button" data-reset style="height:44px;padding:0 22px;border:0;border-radius:22px;background:#232323;color:#ddd;font:inherit;font-size:18px;cursor:pointer">Reset</button></div>
      <div id="cf-sc" style="max-height:62vh;overflow-y:auto;overscroll-behavior:contain;padding-top:2px">
        <div style="${LBL}">Callout Type</div>
        <div id="cf-types" style="display:flex;flex-wrap:wrap;gap:12px">${TYPES.map(([k, l]) => chip(k, l, d[k])).join('')}</div>
        <div style="${LBL}">Caller Holdings \u2265</div>
        ${field('cf-hold', 'Enter', d.hold, 'USD')}
        <div style="${LBL}">Callout length \u2265</div>
        ${field('cf-len', 'Enter', d.len, 'chars')}
      </div>
      <div style="display:flex;gap:12px;padding-top:18px"><button type="button" data-close style="${btn};background:#2a2a2a;color:#fff">Cancel</button><button type="button" id="cf-ok" style="${btn};background:#f2f2f2;color:#000">Apply</button></div>`;
    // menggulir isi tidak boleh memicu geser-untuk-menutup milik sheet
    sh.querySelector('#cf-sc').addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }
  sh.addEventListener('input', (e) => { if (e.target.matches('input')) e.target.style.borderColor = e.target.value ? '#bdbdbd' : '#333'; });
  sh.addEventListener('click', (e) => {
    const c = e.target.closest('[data-k]');
    if (c) { const k = c.dataset.k; d[k] = !d[k]; c.outerHTML = chip(k, TYPES.find((t) => t[0] === k)[1], d[k]); return; } // hanya chip yang diganti, isian angka tidak terhapus
    if (e.target.closest('[data-reset]')) { d = defaultCF(); render(); return; }
    if (e.target.closest('#cf-ok')) {
      const num = (id) => { const v = parseFloat(sh.querySelector('#' + id).value); return Number.isFinite(v) && v > 0 ? String(v) : ''; };
      closeSheet(); onApply({ ...d, hold: num('cf-hold'), len: num('cf-len') });
    }
  });
  render();
}
