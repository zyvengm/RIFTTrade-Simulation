// S4 Traders: leaderboard (Callout God / Top Callers) + copytrade.
import { S, bots, leaderboard, toggleCopy, myStats } from '../engine.js';
import { I, avatar, selectSheet, openSheet, closeSheet } from '../ui.js';
import { fmtUsd, cls, esc } from '../util.js';

let tab = 'callers', range = '24H';
export function mount(root) {
  root.innerHTML = `<div class="top"><h1>Traders</h1><button class="ico" data-go="#/settings">${I.gear}</button></div>
    <div class="tabs" id="tt"><button data-t="callers">Top Callers</button><button data-t="pnl">Top PnL</button><button data-t="copy">CopyTrade</button></div>
    <div class="chips"><button class="chip" data-r>${range} ▾</button></div><div id="list"></div>`;
  const list = root.querySelector('#list');
  const row = (r, i) => `<div class="row lbrow ${r.me ? 'me' : ''}"><div class="rk">${i + 1}</div>${avatar({ sym: r.handle, hue: r.hue }, 'sm')}
    <div class="grow"><div class="nm">${esc(r.handle)} ${r.me ? '<span class="tag">You</span>' : ''}</div><div class="sub">Win ${(r.win * 100).toFixed(0)}% · ${r.tr} trades</div></div>
    <div class="right"><div class="mcv ${cls(r.pnl)}">${r.pnl >= 0 ? '+' : ''}${fmtUsd(r.pnl)}</div>
    ${r.me ? '' : `<button class="btn sm ${S.copy[r.id] ? 'pri' : ''}" data-copy="${r.id}" style="margin-top:6px">${S.copy[r.id] ? 'Copying' : 'Copy'}</button>`}</div></div>`;
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    if (tab === 'callers') {
      const rows = [...bots].sort((a, b) => b.avgX - a.avgX).slice(0, 30);
      list.innerHTML = rows.map((b, i) => `<div class="row"><div class="rk" style="width:26px;text-align:center;color:var(--mut);font-weight:700">${i + 1}</div>${avatar({ sym: b.handle, hue: b.hue }, 'sm')}
        <div class="grow"><div class="nm">${esc(b.handle)}</div><div class="sub">${b.calls} calls · Hit 2x+ ${b.hit}%</div></div>
        <div class="right"><div class="mcv pri">${b.avgX.toFixed(2)}x</div><div class="sub" style="justify-content:flex-end">Avg</div></div></div>`).join('');
    } else if (tab === 'pnl') {
      list.innerHTML = leaderboard(range).slice(0, 30).map(row).join('');
    } else {
      const rows = bots.filter((b) => S.copy[b.id]);
      list.innerHTML = `<div class="disc">CopyTrade: when a followed trader calls a token, RIFT buys a fixed amount for you automatically (virtual SOL).</div>` +
        (rows.length ? leaderboard(range).filter((r) => S.copy[r.id]).map(row).join('') : `<div class="empty">Not copying anyone yet.<br>Tap <b>Copy</b> on the Top PnL tab.</div>`);
    }
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); }
    if (e.target.closest('[data-r]')) selectSheet('Age', ['24H', '7D', '30D'], range, (v) => { range = v; root.querySelector('[data-r]').textContent = v + ' ▾'; draw(); });
    const c = e.target.closest('[data-copy]');
    if (c) {
      const id = c.dataset.copy;
      if (S.copy[id]) { toggleCopy(id); draw(); return; }
      const sh = openSheet(`<h3>Copy @${esc(bots.find((b) => b.id === id).handle)}</h3><div class="lbl">Buy amount per call (SOL)</div><div class="field"><input id="cv" type="number" step="0.01" value="0.05"><span>SOL</span></div><button class="btn pri block" id="go">Start copying</button>`);
      sh.querySelector('#go').onclick = () => { const v = parseFloat(sh.querySelector('#cv').value); if (v > 0) { toggleCopy(id, v); closeSheet(); draw(); } };
    }
  });
  draw();
  return { state: draw };
}
