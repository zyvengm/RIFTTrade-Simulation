// Sheet "Callout Filter" untuk tab Callouts: tipe callout, minimum holdings caller, panjang teks callout.
import { tokens, bots } from './engine.js';
import { openSheet, closeSheet, I } from './ui.js';
import { esc, hashStr } from './util.js';

export const defaultCF = () => ({ manifesto: false, kol: false, safe: false, holdings: '100', length: '' });
// Aktif bila ada penyaring yang benar-benar mempersempit hasil. Holdings 100 USD adalah bawaan dan tidak menyaring apa pun,
// karena posisi caller di RIFT selalu minimal 100 USD.
export const cfActive = (f) => f.manifesto || f.kol || f.safe || (parseFloat(f.holdings) || 0) > 100 || (parseInt(f.length, 10) || 0) > 0;

// Aturan di simulasi (callout RIFT dibuat dari 8 kalimat tetap oleh trader bot):
// - Manifesto: callout yang menyebut alasan beli (chart, dev lock, meta, holder, volume), bukan sekadar ajakan.
// - KOL: caller dengan pengikut >= 3.000.
// - Safe Token: token belum rug, risiko rendah, tanpa blacklist, mint dicabut, dan tanpa pajak.
const MANIFESTO = new Set(['aped in early, chart looks clean', 'dev locked, sending it', 'new meta, sized up', 'holders growing fast, loading', 'volume is waking up']);
export const KOL_FOLLOWERS = 3000;
export const isSafeToken = (t) => !!t && !t.rugged && t.risk < 0.35 && !t.blacklist && t.noMint && t.tax === 0;
// Posisi caller yang tampil di kartu callout.
export const holdingsOf = (c) => 100 + (hashStr(c.id) % 900);

export function passesCF(f, c) {
  if (f.manifesto && !MANIFESTO.has(c.text)) return false;
  if (f.kol) { const b = bots.find((x) => x.id === c.bot); if (!b || b.followers < KOL_FOLLOWERS) return false; }
  if (f.safe && !isSafeToken(tokens.get(c.tokenId))) return false;
  if (holdingsOf(c) < (parseFloat(f.holdings) || 0)) return false;
  if (c.text.length < (parseInt(f.length, 10) || 0)) return false;
  return true;
}

const TYPES = [['manifesto', 'Only Manifesto'], ['kol', 'Only KOL'], ['safe', 'Only Safe Token']];
const INP = 'width:100%;height:58px;box-sizing:border-box;border:1px solid #333;border-radius:14px;background:transparent;color:#fff;font:inherit;font-size:20px;padding:0 70px 0 18px;outline:none';
const LBL = 'font-size:19px;color:#e6e6e6;margin:26px 0 12px';
const btn = 'flex:1;height:52px;border:0;border-radius:26px;font:inherit;font-size:17px;font-weight:700;cursor:pointer';

export function calloutFilterSheet(cur, onApply) {
  let d = { ...cur };
  const sh = openSheet('');
  const chip = ([k, label]) => {
    const on = d[k];
    return `<button type="button" data-k="${k}" aria-pressed="${on}" style="position:relative;height:46px;padding:0 18px;border-radius:12px;border:${on ? '1.5px solid #f2f2f2' : '1px solid #333'};background:transparent;color:#fff;font:inherit;font-size:17px;font-weight:${on ? 700 : 400};cursor:pointer">${label}${on ? `<span style="position:absolute;top:-1px;right:-1px;width:26px;height:17px;border-radius:0 11px 0 9px;background:#f2f2f2;color:#000;display:flex;align-items:center;justify-content:center">${I.check.replace('<svg', '<svg width="12" height="12"')}</span>` : ''}</button>`;
  };
  const field = (id, ph, val, suf) => `<label style="position:relative;display:block"><input id="${id}" type="number" inputmode="numeric" min="0" placeholder="${ph}" value="${esc(val)}" style="${INP}"><span style="position:absolute;right:18px;top:50%;transform:translateY(-50%);color:#9a9a9a;font-size:19px;pointer-events:none">${suf}</span></label>`;
  const renderTypes = () => { sh.querySelector('#cf-types').innerHTML = TYPES.map(chip).join(''); };
  function render() {
    sh.innerHTML = `<div class="grab"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid #2a2a2a;margin:0 -16px 4px;padding-left:16px;padding-right:16px"><b style="font-size:24px">Callout Filter</b><button type="button" data-reset style="background:#262626;border:0;border-radius:14px;padding:10px 22px;color:#e6e6e6;font:inherit;font-size:17px;cursor:pointer">Reset</button></div>
      <div id="cf-sc" style="max-height:60vh;overflow-y:auto;overscroll-behavior:contain">
        <div style="${LBL};margin-top:22px">Callout Type</div>
        <div id="cf-types" style="display:flex;flex-wrap:wrap;gap:12px"></div>
        <div style="${LBL}">Caller Holdings ≥</div>
        ${field('cf-hold', 'Enter', d.holdings, 'USD')}
        <div style="${LBL}">Callout length ≥</div>
        ${field('cf-len', 'Enter', d.length, 'chars')}
      </div>
      <div style="display:flex;gap:12px;padding-top:18px"><button type="button" data-close style="${btn};background:#2a2a2a;color:#fff">Cancel</button><button type="button" id="cf-ok" style="${btn};background:#f2f2f2;color:#000">Apply</button></div>`;
    renderTypes();
    // menggulir isi tidak boleh memicu geser-untuk-menutup milik sheet
    sh.querySelector('#cf-sc').addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }
  sh.addEventListener('click', (e) => {
    const k = e.target.closest('[data-k]'); if (k) { d[k.dataset.k] = !d[k.dataset.k]; renderTypes(); return; }
    if (e.target.closest('[data-reset]')) { d = defaultCF(); render(); return; }
    if (e.target.closest('#cf-ok')) {
      const num = (id) => { const v = parseFloat(sh.querySelector('#' + id).value); return Number.isFinite(v) && v >= 0 ? String(Math.floor(v)) : ''; };
      const out = { ...d, holdings: num('cf-hold'), length: num('cf-len') };
      closeSheet(); onApply(out);
    }
  });
  render();
}
