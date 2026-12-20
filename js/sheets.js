// Sheet bersama: preset trade, filter launchpad, kuantitas cepat.
import { S, save } from './engine.js';
import { I, openSheet, closeSheet, selectSheet } from './ui.js';

export function presetSheet(onDone, idx = S.preset, draft = JSON.parse(JSON.stringify(S.presets)), side = 'buy') {
  const SLIPS = ['5', '10', '20', '30', '50'], FEES = ['0.0001', '0.0005', '0.001', '0.005'];
  const sh = openSheet('');
  const again = () => presetSheet(onDone, idx, draft, side);
  function render() {
    const p = draft[idx];
    const slip = side === 'buy' ? p.slip : (p.sellSlip ?? p.slip);
    sh.innerHTML = `<div class="grab"></div>
      <div class="tabs sm line" style="padding:0;margin:0 -16px 14px;gap:0;justify-content:space-around">${[0, 1, 2].map((i) => `<button data-i="${i}" class="${i === idx ? 'on' : ''}">Preset ${i + 1}${i === S.preset ? ' <small style="font-size:11px;color:var(--pri2)">Active</small>' : ''}</button>`).join('')}</div>
      <div class="seg acc ${side === 'sell' ? 'sell' : ''}"><button data-s="buy" class="${side === 'buy' ? 'on' : ''}">Buy</button><button data-s="sell" class="${side === 'sell' ? 'on' : ''}">Sell</button></div>
      <div class="box">
        <div class="r" data-edit="slip"><span class="k">Slippage</span><span class="inl">${slip}% ${I.chevD.replace('<svg', '<svg width="18" height="18"')}</span></div>
        <div class="r" data-edit="fee"><span class="k">Fees</span><span class="inl warn">${p.fee} SOL ${I.chevD.replace('<svg', '<svg width="18" height="18" style="color:#fff"')}</span></div>
        <div class="r"><span class="k">Anti-MEV</span><div class="seg" style="margin:0;width:62%">${[['off', 'Off'], ['red', 'Red.'], ['sec', 'Sec.']].map(([k, l]) => `<button data-m="${k}" class="${p.mev === k ? 'on' : ''}" style="height:32px;font-size:13.5px">${l}</button>`).join('')}</div></div>
      </div>
      <div class="row2" style="margin-top:6px"><button class="btn w" id="sv">Save</button></div>`;
  }
  sh.addEventListener('click', (e) => {
    const i = e.target.closest('[data-i]'); if (i) { idx = +i.dataset.i; render(); return; }
    const s = e.target.closest('[data-s]'); if (s) { side = s.dataset.s; render(); return; }
    const m = e.target.closest('[data-m]'); if (m) { draft[idx].mev = m.dataset.m; render(); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const k = ed.dataset.edit, p = draft[idx];
      const cur = k === 'slip' ? (side === 'buy' ? p.slip : p.sellSlip ?? p.slip) + '%' : String(p.fee);
      selectSheet(k === 'slip' ? 'Slippage' : 'Fees (SOL)', k === 'slip' ? SLIPS.map((v) => v + '%') : FEES, cur, (v) => {
        if (k === 'slip') { if (side === 'buy') p.slip = parseFloat(v); else p.sellSlip = parseFloat(v); } else p.fee = parseFloat(v);
        again();
      });
      return;
    }
    if (e.target.closest('#sv')) { S.presets = draft; S.preset = idx; save(); closeSheet(); if (onDone) onDone(); }
  });
  render();
}

export const LAUNCHPADS = ['Pump', 'Moonshot', 'Bonk', 'Boop', 'Believe', 'Mayhem', 'Bags', 'Studio'];
export function filterSheet(state, onApply) {
  const sel = new Set(state.launchpads);
  const sh = openSheet('');
  function render() {
    sh.innerHTML = `<div class="grab"></div><div style="display:flex;align-items:center;gap:22px;margin-bottom:14px"><b style="font-size:20px">Select</b><span class="mut" style="font-size:20px;font-weight:600">Filter</span><span class="sp"></span><button class="chip" data-reset>Reset</button></div>
      <div class="chips" style="padding:0 0 12px"><span class="chip on">Launchpads</span><span class="chip">Basics</span><span class="chip">Trading Indicators</span><span class="chip">Social Media</span></div>
      <div class="cgrid">${LAUNCHPADS.map((l) => `<button class="chip acc ${sel.has(l) ? 'on' : ''}" data-l="${l}" style="height:38px">${l}</button>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;margin:6px 0 10px"><b style="font-size:17px">Quote Tokens</b><span class="mut">${sel.size ? sel.size + ' selected' : 'All'}</span></div>
      <div class="cgrid"><span class="chip acc on" style="height:38px">SOL</span></div>
      <div class="row2"><button class="btn" data-close>Cancel</button><button class="btn w" id="ok">Confirm</button></div>`;
  }
  sh.addEventListener('click', (e) => {
    const l = e.target.closest('[data-l]'); if (l) { sel.has(l.dataset.l) ? sel.delete(l.dataset.l) : sel.add(l.dataset.l); render(); return; }
    if (e.target.closest('[data-reset]')) { sel.clear(); render(); return; }
    if (e.target.closest('#ok')) { closeSheet(); onApply([...sel]); }
  });
  render();
}

export function quickSheet(onDone) {
  const sh = openSheet(`<div class="sh-t">Quick buy amount</div>
    <div class="qa">${S.quickBuy.map((v) => `<button data-v="${v}" class="${v === S.quick ? 'on' : ''}">${v}</button>`).join('')}</div>
    <div class="field"><input id="qv" type="number" inputmode="decimal" step="0.01" min="0.001" value="${S.quick}"><span>SOL</span></div>
    <div class="row2" style="margin-top:6px"><button class="btn w" id="qs">Confirm</button></div>`);
  sh.addEventListener('click', (e) => { const v = e.target.closest('[data-v]'); if (v) sh.querySelector('#qv').value = v.dataset.v; });
  sh.querySelector('#qs').onclick = () => { const v = parseFloat(sh.querySelector('#qv').value); if (v > 0) { S.quick = v; save(); closeSheet(); if (onDone) onDone(); } };
}

// ---------- View Assets: pilih jaringan / sumber aset ----------
// Hanya Solana yang disimulasikan di RIFT; jaringan lain tampil $0.00 dan dipakai sebagai filter kosong.
export const CHAINS = [['Solana', '#14f195'], ['BSC', '#f0b90b'], ['Robinhood', '#c6f432'], ['Base', '#3b82f6'], ['HyperEVM', '#0d9488'], ['Ethereum', '#6366f1'], ['Elysium', '#0e7490'],
  ['X Layer', '#3f3f46'], ['Arbitrum', '#2563eb'], ['Avalanche', '#ef4444'], ['Stable', '#16a34a'], ['Arc', '#1e3a8a'], ['MegaETH', '#d4d4d8'], ['Monad', '#8b5cf6']];
// Logo jaringan: file lokal assets/chains/<slug>.(png|svg) -> CDN ikon publik -> lingkaran berhuruf.
const LLAMA = { solana: 'solana', bsc: 'binance', robinhood: 'robinhood', base: 'base', hyperevm: 'hyperliquid', ethereum: 'ethereum', elysium: 'elysium', 'x-layer': 'x-layer', arbitrum: 'arbitrum', avalanche: 'avalanche', stable: 'stable', arc: 'arc', megaeth: 'megaeth', monad: 'monad' };
const slug = (n) => n.toLowerCase().replace(/\s+/g, '-');
const srcs = (n) => { const k = slug(n); return [`assets/chains/${k}.png`, `assets/chains/${k}.svg`, `https://icons.llama.fi/${LLAMA[k] || k}.png`]; };
export const chainBadge = (name, size = 40) => {
  const c = (CHAINS.find((x) => x[0] === name) || ['', '#6b7280'])[1], l = srcs(name);
  return `<span class="cb2" style="width:${size}px;height:${size}px;background:${c};font-size:${Math.round(size * 0.42)}px" aria-hidden="true"><em>${name[0]}</em><img src="${l[0]}" data-fb="${l.slice(1).join('|')}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`;
};
if (typeof document !== 'undefined' && !window.__chainImg) {
  window.__chainImg = true;
  document.addEventListener('error', (e) => {
    const im = e.target; if (!(im instanceof HTMLImageElement) || !im.closest('.cb2')) return;
    const next = (im.dataset.fb || '').split('|').filter(Boolean);
    if (next.length) { im.dataset.fb = next.slice(1).join('|'); im.src = next[0]; } else im.remove(); // habis: tampil huruf
  }, true);
  document.addEventListener('load', (e) => { const im = e.target; if (im instanceof HTMLImageElement && im.closest('.cb2')) im.parentElement.classList.add('ok'); }, true);
}
// current: 'Total' | 'Public' | nama jaringan. usd: total aset (USD) untuk Solana dan baris ringkasan.
export function assetsSheet({ current, usd, onPick }) {
  const money = (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const wal = I.wallet.replace('<svg', '<svg width="15" height="15"');
  const sum = (key, t, s) => `<div class="opt va ${current === key ? 'on' : ''}" data-v="${key}" role="radio" aria-checked="${current === key}" tabindex="0"><span>${t}<small>${s}</small></span><span class="inl">${money(usd)} <i class="radio"></i></span></div>`;
  const row = (n) => `<div class="opt va ${current === n ? 'on' : ''}" data-v="${n}" role="radio" aria-checked="${current === n}" tabindex="0"><span class="l">${chainBadge(n, 46)}<span>${n}<small class="va-w">${wal}<b>${n === 'Solana' ? '1/1' : '1'}</b></small></span></span><span class="inl">${money(n === 'Solana' ? usd : 0)} <i class="radio"></i></span></div>`;
  const sh = openSheet(`<div class="sh-t va-t">View Assets</div><div class="va-list">${sum('Total', 'Total Assets', 'Everything you hold')}${sum('Public', 'Public Wallets', 'Assets the public can see')}${CHAINS.map(([n]) => row(n)).join('')}</div>`);
  const pick = (e) => { const d = e.target.closest('[data-v]'); if (d) { closeSheet(); onPick(d.dataset.v); } };
  sh.addEventListener('click', pick);
  sh.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
  return sh;
}
