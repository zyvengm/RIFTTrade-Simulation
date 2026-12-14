// S2 Trenches: feed token New / Almost bonded / Migrated + beli cepat.
import { S, listTokens, save } from '../engine.js';
import { I, LOGO, tokenRow, emptyState, openSheet, closeSheet } from '../ui.js';
import { fmtUsd } from '../util.js';

let tab = 'new';
export function mount(root) {
  root.innerHTML = `
    <div class="top"><div class="brand"><img src="${LOGO}" alt=""><span>RI<b>FT</b></span></div>
      <button class="ico" data-go="#/cooking" title="Cooking">🔥</button>
      <button class="ico" data-go="#/rewards" title="Rewards">🎁</button>
      <button class="ico" data-go="#/settings">${I.gear}</button></div>
    <div class="tabs" id="tt"><button data-t="new">New</button><button data-t="almost">Almost bonded</button><button data-t="migrated">Migrated</button></div>
    <div class="chips" id="pc"></div>
    <div id="list"></div>`;
  const list = root.querySelector('#list');
  function chips() {
    root.querySelector('#pc').innerHTML =
      [0, 1, 2].map((i) => `<button class="chip ${S.preset === i ? 'on' : ''}" data-p="${i}">P${i + 1}</button>`).join('') +
      `<button class="chip" data-q>⚡ ${S.quick} SOL</button>`;
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  }
  function draw() {
    const rows = listTokens((t) => (tab === 'new' ? t.status === 'new' && !t.rugged : tab === 'almost' ? t.status === 'almost' && !t.rugged : t.status === 'migrated' && !t.rugged))
      .sort((a, b) => (tab === 'migrated' ? b.vol - a.vol : b.born - a.born)).slice(0, 40);
    list.innerHTML = rows.length ? rows.map((t) => tokenRow(t, { quick: true, bond: tab !== 'migrated' })).join('') : emptyState('Waiting for tokens...');
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; chips(); draw(); }
    const p = e.target.closest('[data-p]'); if (p) { S.preset = +p.dataset.p; save(); chips(); }
    if (e.target.closest('[data-q]')) {
      const sh = openSheet(`<h3>Quick buy amount (SOL)</h3><div class="qa">${S.quickBuy.map((v) => `<button data-v="${v}" class="${v === S.quick ? 'on' : ''}">${v}</button>`).join('')}</div>
        <div class="field"><input id="qv" type="number" step="0.01" min="0.001" value="${S.quick}"><span>SOL</span></div><button class="btn pri block" id="qs">Confirm</button>`);
      sh.addEventListener('click', (ev) => { const v = ev.target.closest('[data-v]'); if (v) sh.querySelector('#qv').value = v.dataset.v; });
      sh.querySelector('#qs').onclick = () => { const v = parseFloat(sh.querySelector('#qv').value); if (v > 0) { S.quick = v; save(); chips(); draw(); closeSheet(); } };
    }
  });
  chips(); draw();
  return { tick: draw, state: () => { chips(); draw(); } };
}
