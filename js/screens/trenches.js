// S2 Trenches: feed token New / Almost bonded / Migrated + beli cepat (tata letak mengikuti referensi).
import { S, listTokens } from '../engine.js';
import { I, tokenCard, emptyState, showToast } from '../ui.js';
import { newCard } from './card-new.js';
import { presetSheet, filterSheet, quickSheet } from '../sheets.js';
import { chainById, chainIcon } from '../chains.js';
import { selectChainsSheet, allChainIds } from '../chainfilter.js';

let tab = 'new', paused = false, muted = false, pads = [], chains = allChainIds();
export function mount(root) {
  root.innerHTML = `
    <div class="hd"><div class="tabs" id="tt"><button data-t="new">New</button><button data-t="almost">Almost bonded</button><button data-t="migrated">Migrated</button></div>
      <button class="ib" data-go="#/discover">${I.search}</button>
      <button type="button" class="chain" data-chains aria-label="Select chain">${chainIcon(chainById('solana'), 26)}${I.chevD.replace('<svg', '<svg width="14" height="14" style="color:#999"')}</button></div>
    <div class="tb" id="tb"></div>
    <div id="list"></div>`;
  const list = root.querySelector('#list'), tb = root.querySelector('#tb');
  function bar() {
    tb.innerHTML = `<button class="pill sq" data-go="#/cooking" title="Cooking">${I.list}</button>
      <button class="pill" data-q>${I.bolt}${S.quick}${chainIcon(chainById('solana'), 18)}</button>
      <div class="pill split"><button data-pp>P${S.preset + 1}<i class="gdot"></i>${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button><button data-pg>${I.hex.replace('<svg', '<svg width="18" height="18"')}</button></div>
      <span class="sp"></span>
      <button class="pill sq ${paused ? 'on' : ''}" data-pause>${I.pause}</button>
      <button class="pill sq ${muted ? 'on' : ''}" data-mute>${I.bellOff}</button>
      <button class="pill sq ${pads.length ? 'on' : ''}" data-filter>${I.filter}</button>`;
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  }
  function draw() {
    if (paused) return;
    const sol = chains.includes('solana'); // semua token simulasi ada di Solana
    // token dari data asli CoinGecko (t.ext) hanya tampil di Discover > Hot Searches / Trending
    const rows = !sol ? [] : listTokens((t) => !t.ext && (tab === 'new' ? t.status === 'new' && !t.rugged : tab === 'almost' ? t.status === 'almost' && !t.rugged : t.status === 'migrated' && !t.rugged) && (!pads.length || pads.includes(t.launchpad)))
      .sort((a, b) => (tab === 'migrated' ? b.vol - a.vol : b.born - a.born)).slice(0, 40);
    list.innerHTML = rows.length ? rows.map(tab === 'new' ? newCard : tokenCard).join('') : emptyState(sol ? 'Waiting for tokens...' : 'No tokens on these chains yet. Select Solana to see the market');
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; bar(); draw(); return; }
    if (e.target.closest('[data-chains]')) return selectChainsSheet(chains, (v) => { chains = v; draw(); });
    if (e.target.closest('[data-q]')) return quickSheet(() => { bar(); draw(); });
    if (e.target.closest('[data-pp]')) { S.preset = (S.preset + 1) % 3; bar(); return; }
    if (e.target.closest('[data-pg]')) return presetSheet(() => bar());
    if (e.target.closest('[data-pause]')) { paused = !paused; bar(); showToast(paused ? 'Feed paused' : 'Feed resumed'); draw(); return; }
    if (e.target.closest('[data-mute]')) { muted = !muted; bar(); showToast(muted ? 'Alerts muted' : 'Alerts on'); return; }
    if (e.target.closest('[data-filter]')) return filterSheet({ launchpads: pads }, (v) => { pads = v; bar(); draw(); });
  });
  bar(); draw();
  return { tick: draw, state: () => { bar(); draw(); } };
}
