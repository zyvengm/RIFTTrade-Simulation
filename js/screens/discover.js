// S1 Discover: Watchlist / Hot Searches / Trending (tata letak mengikuti referensi).
// Atas: avatar + search + gift + bell, saldo, banner carousel.
// Watchlist: chip chain, All / Default, edit; chip timeframe, sort, filter; kolom Age/Liq, Vol/TXs, MC/1h%.
// Hot Searches dan Trending: token dari data asli CoinGecko (js/trending.js), tetap bisa dibeli sebagai token simulasi.
import { S, listTokens, portfolio, SOL_USD, toggleWatch } from '../engine.js';
import { I, LOGO, userAvatar, emptyState, selectSheet, showToast } from '../ui.js';
import { filterSheet } from '../sheets.js';
import { fmtUsd } from '../util.js';
import { discoverRow } from './discover-row.js';
import { chainById, chainIcon, chainHasTokens, chainSheet } from '../chains.js';
import { windowChange } from '../history.js';

const TFS = [['1m', 60], ['5m', 300], ['1h', 3600], ['6h', 21600], ['24h', 86400]];
const TF_KEY = 'rift.discoverTf';
function loadTf() { try { const i = TFS.findIndex((x) => x[0] === localStorage.getItem(TF_KEY)); return i >= 0 ? i : 2; } catch (e) { return 2; } }
function saveTf(v) { try { localStorage.setItem(TF_KEY, v); } catch (e) { /* abaikan */ } }
const SORTS = ['Time Saved', 'Age', 'Market Cap', 'Volume', 'Change'];
const SLIDES = [
  ['Your 2026 Recap is here', 'Replay your year in trades', '#/performance'],
  ['Daily rewards', 'Spin the wheel and claim credits', '#/rewards'],
  ['Start cooking', 'Launch your own simulated coin', '#/cooking'],
];
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="dc-ar"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
const caret = I.chevD;

// state layar (bertahan selama sesi; jendela waktu juga diingat setelah refresh)
let tab = 'watch', q = '', grp = 'all', tfI = loadTf(), sortI = 0, desc = true, showPrice = false, pads = [], edit = false, chain = 'solana';

export function mount(root) {
  root.innerHTML = `
    <div class="hd"><button data-go="#/settings" aria-label="Settings">${userAvatar({ handle: S.handle, hue: 280, me: true }, 'round s')}</button>
      <div class="search">${I.search}<input id="q" placeholder="🔥 Search name / ticker / CA" value="" autocomplete="off"></div>
      <button class="ib" data-go="#/rewards" aria-label="Rewards">${I.gift}</button>
      <button class="ib" data-bell aria-label="Notifications">${I.bell}</button></div>
    <div class="dc-bal"><b id="bal"></b></div>
    <div class="dc-ban"><div class="dc-sl" id="sl">${SLIDES.map(([t, s, go]) => `<div class="dc-s" data-go="${go}" role="button"><div><b>${t}</b><span>${s}</span></div><img src="${LOGO}" alt=""></div>`).join('')}</div>
      <div class="dc-dots" id="dots">${SLIDES.map(() => '<i></i>').join('')}</div></div>
    <div class="tabs dc-t" id="tt"><button data-t="watch">Watchlist</button><button data-t="hot">Hot Searches</button><button data-t="trending">Trending</button></div>
    <div id="fl"></div>
    <div class="dh" id="dh"></div>
    <div id="list"></div>`;
  const $ = (s) => root.querySelector(s);
  const list = $('#list'), input = $('#q');
  input.value = q;

  const tfSecs = () => TFS[tfI][1];

  function chrome() {
    const fl = $('#fl'), dh = $('#dh');
    if (tab === 'watch') {
      fl.innerHTML = `<div class="dc-f"><button class="dc-c" data-chain aria-label="Chain: ${chainById(chain).name}">${chainIcon(chainById(chain), 22)}${caret}</button><i class="dc-vl"></i>
          <button class="dc-c ${grp === 'all' ? 'on' : ''}" data-g="all">All</button><button class="dc-c ${grp === 'default' ? 'on' : ''}" data-g="default">Default</button>
          <button class="dc-c ic ${edit ? 'on' : ''}" data-edit aria-label="Edit watchlist">${I.pen}</button></div>
        <div class="dc-f"><button class="dc-c" data-tf>${TFS[tfI][0]}${caret}</button>
          <button class="dc-c" data-sort>${ARROW.replace('class="dc-ar"', `class="dc-ar ${desc ? '' : 'up'}"`)}${SORTS[sortI]} sort${caret}</button>
          <button class="dc-c ic r ${pads.length ? 'on' : ''}" data-filter aria-label="Filter">${I.filter}</button></div>`;
      dh.innerHTML = `<span>Age <i>/</i> Liq</span><span>Vol <i>/</i> TXs</span><span><button data-px>${showPrice ? 'Price' : 'MC'} ${I.swap}</button> <i>/</i> ${TFS[tfI][0]}%</span>`;
    } else {
      fl.innerHTML = '';
      dh.innerHTML = '<span>Age / Hype</span><span>1h Vol / TXs</span><span>MC / 1h%</span>';
    }
  }

  function sortVal(t) {
    if (sortI === 0) return S.watch.indexOf(t.id);
    if (sortI === 1) return Date.now() - t.born;
    if (sortI === 2) return t.mc;
    if (sortI === 3) return t.vol;
    return windowChange(t, tfSecs());
  }
  function rowsFor() {
    // Semua token simulasi berasal dari Solana; chain lain belum punya token.
    if (!chainHasTokens(chain)) return [];
    const ql = q.toLowerCase();
    const match = (t) => !ql || (t.sym + ' ' + t.name + ' ' + t.ca).toLowerCase().includes(ql);
    if (tab === 'watch') {
      const r = listTokens((t) => S.watch.includes(t.id) && match(t) && (!pads.length || pads.includes(t.launchpad)));
      return r.sort((a, b) => (sortVal(b) - sortVal(a)) * (desc ? 1 : -1));
    }
    // Hot Searches = koin paling dicari di CoinGecko, Trending = pool DEX Solana yang sedang trending (urut peringkat CoinGecko).
    // Selama datanya belum datang (atau bila /api/trending tidak tersedia), daftar memakai token simulasi seperti sebelumnya.
    const field = tab === 'hot' ? 'hotRank' : 'trendRank';
    if (!q) {
      const real = listTokens((t) => t[field] != null);
      if (real.length) return real.sort((a, b) => a[field] - b[field]);
    }
    const score = tab === 'hot' ? (t) => t.txs + t.holders * 2 : (t) => t.vol;
    return listTokens((t) => !t.rugged && match(t)).sort((a, b) => score(b) - score(a));
  }
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const rows = rowsFor();
    const o = tab === 'watch' ? { liq: true, price: showPrice, secs: tfSecs(), edit } : {};
    if (rows.length) { list.innerHTML = rows.slice(0, 40).map((t, i) => discoverRow(t, i, o)).join(''); return; }
    const hint = !chainHasTokens(chain) ? `<p class="dc-hint">${chainById(chain).name} has no tokens in this simulation yet. The market runs on Solana only.</p>`
      : tab === 'watch' && !q && !pads.length ? '<p class="dc-hint">Tap the star on a token page to add it here.</p>' : '';
    list.innerHTML = emptyState('No Data') + hint;
  }
  const updBal = () => { $('#bal').textContent = fmtUsd(portfolio().total * SOL_USD()); };

  // carousel: titik mengikuti posisi geser
  const sl = $('#sl'), dots = root.querySelectorAll('#dots i');
  const setDot = () => { const n = Math.round(sl.scrollLeft / Math.max(1, sl.clientWidth)); dots.forEach((d, i) => d.classList.toggle('on', i === n)); };
  sl.addEventListener('scroll', setDot, { passive: true });
  setDot();

  input.addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; edit = false; chrome(); draw(); return; }
    const rm = e.target.closest('[data-unwatch]'); if (rm) { e.stopPropagation(); toggleWatch(rm.dataset.unwatch); return; }
    const g = e.target.closest('[data-g]'); if (g) { grp = g.dataset.g; chrome(); draw(); return; }
    if (e.target.closest('[data-edit]')) { edit = !edit; chrome(); draw(); return; }
    if (e.target.closest('[data-px]')) { showPrice = !showPrice; chrome(); draw(); return; }
    if (e.target.closest('[data-bell]')) { location.hash = '#/inbox'; return; }
    if (e.target.closest('[data-chain]')) return chainSheet(chain, (v) => { chain = v; chrome(); draw(); });
    if (e.target.closest('[data-tf]')) return selectSheet('Age', TFS.map((x) => x[0]), TFS[tfI][0], (v) => { tfI = TFS.findIndex((x) => x[0] === v); saveTf(v); chrome(); draw(); });
    if (e.target.closest('[data-sort]')) {
      return selectSheet('Sort by', SORTS, SORTS[sortI], (v) => {
        const i = SORTS.indexOf(v);
        if (i === sortI) desc = !desc; else { sortI = i; desc = true; }
        chrome(); draw();
      }, SORTS.map((_, i) => (i === sortI ? (desc ? 'Descending. Tap again to reverse' : 'Ascending. Tap again to reverse') : '')));
    }
    if (e.target.closest('[data-filter]')) return filterSheet({ launchpads: pads }, (v) => { pads = v; chrome(); draw(); });
  });
  chrome(); draw(); updBal();
  return { tick: () => { updBal(); if (document.activeElement !== input) draw(); }, state: () => { updBal(); draw(); } };
}
