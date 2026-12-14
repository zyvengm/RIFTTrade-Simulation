// S1 Discover: Watchlist / Hot Searches / Trending + filter + search.
import { S, listTokens, tokens, tokenChange } from '../engine.js';
import { I, LOGO, tokenRow, emptyState, openSheet, closeSheet, selectSheet } from '../ui.js';
import { fmtUsd, esc } from '../util.js';

let tab = 'trending', sortKey = 'vol', minMc = 0, ageMax = Infinity, q = '';
const SORTS = { vol: 'Volume', mc: 'Market Cap', new: 'Token Created Date', chg: '1m%', txs: 'TXs' };
const AGES = [['Any', Infinity], ['1m', 60e3], ['5m', 300e3], ['1h', 3600e3], ['6h', 6 * 3600e3], ['24h', 86400e3]];

export function mount(root) {
  root.innerHTML = `
    <div class="top"><div class="field" style="flex:1;margin:0">${I.search}<input id="q" placeholder="Search name / ticker" value="${esc(q)}"></div>
      <button class="ico" data-go="#/settings">${I.gear}</button></div>
    <div class="tabs" id="tt"><button data-t="watch">Watchlist</button><button data-t="hot">Hot Searches</button><button data-t="trending">Trending</button></div>
    <div class="chips" id="fc"></div><div id="list"></div>`;
  const list = root.querySelector('#list');
  function chips() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    root.querySelector('#fc').innerHTML = `<button class="chip" data-age>Age: ${AGES.find((a) => a[1] === ageMax)[0]}</button>
      <button class="chip" data-sort>Sort: ${SORTS[sortKey]}</button><button class="chip ${minMc ? 'on' : ''}" data-mc>MC ≥ ${minMc ? fmtUsd(minMc, 0) : 'Any'}</button>`;
  }
  function draw() {
    let rows = listTokens((t) => !q || (t.sym + ' ' + t.name).toLowerCase().includes(q.toLowerCase()));
    if (tab === 'watch') rows = rows.filter((t) => S.watch.includes(t.id));
    rows = rows.filter((t) => t.mc >= minMc && Date.now() - t.born <= ageMax);
    const key = tab === 'hot' ? 'txs' : sortKey;
    const val = { vol: (t) => t.vol, mc: (t) => t.mc, new: (t) => t.born, chg: (t) => tokenChange(t, 60), txs: (t) => t.txs };
    rows.sort((a, b) => val[key](b) - val[key](a));
    list.innerHTML = rows.length ? rows.slice(0, 50).map((t) => tokenRow(t, { star: true })).join('') : emptyState(tab === 'watch' ? 'No tokens on your watchlist yet. Tap ☆ on any token.' : 'No Data');
  }
  root.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; chips(); draw(); return; }
    if (e.target.closest('[data-sort]')) selectSheet('Sort by', Object.values(SORTS), SORTS[sortKey], (v) => { sortKey = Object.keys(SORTS).find((k) => SORTS[k] === v); chips(); draw(); });
    if (e.target.closest('[data-age]')) selectSheet('Age', AGES.map((a) => a[0]), AGES.find((a) => a[1] === ageMax)[0], (v) => { ageMax = AGES.find((a) => a[0] === v)[1]; chips(); draw(); });
    if (e.target.closest('[data-mc]')) {
      const sh = openSheet(`<h3>Min market cap ($)</h3><div class="qa">${[0, 10000, 50000, 100000, 500000].map((v) => `<button data-v="${v}">${v ? fmtUsd(v, 0) : 'Any'}</button>`).join('')}</div>`);
      sh.addEventListener('click', (ev) => { const b = ev.target.closest('[data-v]'); if (b) { minMc = +b.dataset.v; closeSheet(); chips(); draw(); } });
    }
  });
  chips(); draw();
  return { tick: draw, state: () => { chips(); draw(); } };
}
