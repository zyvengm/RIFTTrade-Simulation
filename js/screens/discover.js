// S1 Discover: Watchlist / Hot Searches / Trending (tata letak mengikuti referensi).
import { S, listTokens } from '../engine.js';
import { I, userAvatar, discoverRow, emptyState } from '../ui.js';
import { esc } from '../util.js';

let tab = 'hot', q = '';
export function mount(root) {
  root.innerHTML = `
    <div class="hd"><button data-go="#/portfolio">${userAvatar({ handle: S.handle, hue: 280, me: true }, 'round s')}</button>
      <div class="search">${I.search}<input id="q" placeholder="🔥 Search name / ticker" value="${esc(q)}"></div>
      <button class="ib" data-go="#/rewards">${I.gift}</button></div>
    <div class="tabs" id="tt" style="padding-top:4px"><button data-t="watch">Watchlist</button><button data-t="hot">Hot Searches</button><button data-t="trending">Trending</button></div>
    <div class="dh" style="padding-top:14px"><span>Age / Hype</span><span>1h Vol / TXs</span><span>MC / 1h%</span></div>
    <div id="list"></div>`;
  const list = root.querySelector('#list');
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    let rows = listTokens((t) => !t.rugged && (!q || (t.sym + ' ' + t.name).toLowerCase().includes(q.toLowerCase())));
    if (tab === 'watch') rows = listTokens((t) => S.watch.includes(t.id));
    const score = tab === 'hot' ? (t) => t.txs + t.holders * 2 : (t) => t.vol;
    rows.sort((a, b) => score(b) - score(a));
    list.innerHTML = rows.length ? rows.slice(0, 40).map(discoverRow).join('') : emptyState(tab === 'watch' ? 'Your watchlist is empty. Tap the star on a token page.' : 'No Data');
  }
  root.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); } });
  draw();
  return { tick: () => { if (document.activeElement !== root.querySelector('#q')) draw(); }, state: draw };
}
