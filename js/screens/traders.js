// S4 Traders: Leaderboard, Top Callers (Callout God), Track, Renames, CopyTrade.
import { S, bots, leaderboard, toggleCopy, toggleFollow, listTokens, tokens } from '../engine.js';
import { I, userAvatar, pixelSrc, selectSheet, openSheet, closeSheet, emptyState, hashStr } from '../ui.js';
import { fmtUsd, cls, esc, mulberry32 } from '../util.js';

let tab = 'callers', range = '24H', sortBy = 'Follow time', desc = true;
const RK = { '24H': 1, '7D': 0.8, '30D': 0.6 };
export function mount(root) {
  root.innerHTML = `<div class="hd"><div class="tabs" id="tt"><button data-t="leaderboard">Leaderboard</button><button data-t="callers">Top Callers</button><button data-t="track">Track</button><button data-t="renames">Renames</button><button data-t="copy">CopyTrade</button></div>
    <button class="ib" id="srch">${I.search}</button><button class="ib" data-go="#/portfolio">${userAvatar({ handle: S.handle, hue: 280, me: true }, 'round xs')}</button></div><div id="body"></div>`;
  const body = root.querySelector('#body');
  const chipsOf = (b) => {
    const r = mulberry32(hashStr(b.id)); const pool = listTokens().slice(0, 40);
    return Array.from({ length: 3 }, (_, i) => { const t = pool[Math.floor(r() * pool.length)]; return t ? { t, x: i === 0 ? 1 + Math.round(r() * 20) : 1 } : null; }).filter(Boolean);
  };
  const callerCard = (b, i) => {
    const chips = chipsOf(b), ag = userAvatar(b, 'round s'), fol = S.follow.includes(b.id);
    const hdr = `<div class="hrow">${i === 0 ? '' : `<span class="rk">${i + 1}</span>`}${ag}<div class="nn"><b>${esc(b.handle)}</b><span>@${esc(b.handle.toLowerCase().replace(/\W/g, ''))}</span></div><div class="st"><b>${(b.avgX * RK[range]).toFixed(2)}x</b><span>Avg</span></div><div class="st"><b>${Math.round(b.hit * RK[range])}%</b><span>Hit 2x+</span></div></div>`;
    const tk = `<div class="tkc">${chips.map((c) => `<span class="c" data-open="${c.t.id}"><img src="${pixelSrc(c.t.seed, c.t.hue)}" alt="">${esc(c.t.sym.slice(0, 7))} <b>${c.x}x</b></span>`).join('')}<button class="fol ${fol ? 'on' : ''}" data-fol="${b.id}">${I.users.replace('<svg', '<svg width="22" height="22"')}</button></div>`;
    return i === 0 ? `<div class="cg top">${hdr}<div class="bm">BEST MULTIPLE</div><div class="bx">${(b.avgX * RK[range] * 4.2).toFixed(2)}x</div>${tk}</div>` : `<div class="cg">${hdr}${tk}</div>`;
  };
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    if (tab === 'callers') {
      const rows = [...bots].sort((a, b) => b.avgX - a.avgX).slice(0, 25);
      body.innerHTML = `<div class="cgh"><h3>Callout <b>God</b></h3><button class="pill" data-r>${range} ${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button></div>` + rows.map(callerCard).join('');
    } else if (tab === 'leaderboard') {
      body.innerHTML = `<div class="cgh"><h3>PnL <b>Leaderboard</b></h3><button class="pill" data-r>${range} ${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button></div>` +
        leaderboard(range).slice(0, 30).map((r, i) => `<div class="lb ${r.me ? 'me' : ''}"><span class="rk">${i + 1}</span>${userAvatar(r, 'round s')}<div class="m"><b>${esc(r.handle)} ${r.me ? '<span class="tag">You</span>' : ''}</b><div>Win ${(r.win * 100).toFixed(0)}% · ${r.tr} trades</div></div><div class="r"><b class="${cls(r.pnl)}">${r.pnl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(r.pnl))}</b></div></div>`).join('');
    } else if (tab === 'track') {
      let rows = bots.filter((b) => S.follow.includes(b.id));
      rows.sort(sortBy === 'Win Rate' ? (a, b) => b.win - a.win : sortBy === 'Avg Duration' ? (a, b) => a.tr - b.tr : (a, b) => S.follow.indexOf(a.id) - S.follow.indexOf(b.id));
      if (!desc) rows.reverse();
      body.innerHTML = `<div class="chips"><span class="chip on">All</span><span class="chip">Default</span><span class="chip">RIFT</span><button class="chip" style="width:34px;padding:0;justify-content:center">${I.pen.replace('<svg', '<svg width="16" height="16"')}</button></div>
        <div class="tb" style="padding-top:2px"><button class="pill" data-sort>${I.swap.replace('<svg', '<svg width="14" height="14" style="transform:rotate(90deg)"')}${sortBy} ${I.chevD.replace('<svg', '<svg width="11" height="11"')}</button><span class="sp"></span><button class="pill sq">${I.bell}</button><button class="pill sq">${I.search}</button><button class="pill sq">${I.list}</button></div>` +
        (rows.length ? rows.map((b) => `<div class="lb">${userAvatar(b, 'round s')}<div class="m"><b>${esc(b.handle)}</b><div>${b.followers} followers · Win ${(b.win * 100).toFixed(0)}%</div></div><button class="btn sm" data-fol="${b.id}">Following</button></div>`).join('') : emptyState('No followers'));
    } else if (tab === 'renames') {
      body.innerHTML = emptyState('No Data');
    } else {
      const rows = bots.filter((b) => S.copy[b.id]);
      body.innerHTML = `<div class="hero"><h3>CopyTrade</h3><p>When a trader you copy calls a token, RIFT buys a fixed amount for you automatically, using virtual SOL.</p></div>` +
        (rows.length ? `<div class="sec-t" style="padding:0 16px;font-size:17px">Copying (${rows.length})</div>` + rows.map((b) => `<div class="lb">${userAvatar(b, 'round s')}<div class="m"><b>${esc(b.handle)}</b><div>${S.copy[b.id].sol} SOL per call</div></div><button class="btn sm" data-cp="${b.id}">Stop</button></div>`).join('') : '') +
        `<div class="sec-t" style="padding:0 16px;font-size:17px">Traders</div>` + [...bots].sort((a, b) => b.win - a.win).slice(0, 15).map((b) => `<div class="lb">${userAvatar(b, 'round s')}<div class="m"><b>${esc(b.handle)}</b><div>Win ${(b.win * 100).toFixed(0)}% · ${b.avgX.toFixed(1)}x avg</div></div>${S.copy[b.id] ? '' : `<button class="btn sm w" data-cp="${b.id}">Copy</button>`}</div>`).join('');
    }
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; }
    if (e.target.closest('[data-r]')) return selectSheet('Age', ['24H', '7D', '30D'], range, (v) => { range = v; draw(); });
    const f = e.target.closest('[data-fol]'); if (f) { toggleFollow(f.dataset.fol); return; }
    if (e.target.closest('[data-sort]')) {
      const sh = openSheet(`<div class="sh-t">Sort by</div><div class="seg"><button data-d="1" class="${desc ? 'on' : ''}">High to Low</button><button data-d="0" class="${!desc ? 'on' : ''}">Low to High</button></div>${['Follow time', 'Last Activity', 'Avg Duration', 'Win Rate'].map((o) => `<div class="opt ${o === sortBy ? 'on' : ''}" data-o="${o}"><span>${o}</span><i class="radio"></i></div>`).join('')}`);
      sh.addEventListener('click', (ev) => { const d = ev.target.closest('[data-d]'); if (d) { desc = d.dataset.d === '1'; sh.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('on', x === d)); return; } const o = ev.target.closest('[data-o]'); if (o) { sortBy = o.dataset.o; closeSheet(); draw(); } });
      return;
    }
    const c = e.target.closest('[data-cp]');
    if (c) {
      const id = c.dataset.cp;
      if (S.copy[id]) { toggleCopy(id); return; }
      const sh = openSheet(`<div class="sh-t">Copy @${esc(bots.find((b) => b.id === id).handle)}</div><div class="lbl">Buy amount per call (SOL)</div><div class="field"><input id="cv" type="number" inputmode="decimal" step="0.01" value="0.05"><span>SOL</span></div><button class="btn w" id="go">Start copying</button>`);
      sh.querySelector('#go').onclick = () => { const v = parseFloat(sh.querySelector('#cv').value); if (v > 0) { toggleCopy(id, v); closeSheet(); } };
    }
  });
  root.querySelector('#srch').onclick = () => { tab = 'leaderboard'; draw(); };
  draw();
  return { state: draw };
}
