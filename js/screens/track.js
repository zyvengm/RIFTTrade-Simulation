// S3 Track: Callouts, Friends Feed, Wallet Tracker.
import { S, callouts, tokens, listTokens } from '../engine.js';
import { I, avatar, emptyState } from '../ui.js';
import { fmtUsd, fmtPct, fmtAge, cls, esc, fmtTime } from '../util.js';

let tab = 'callouts';
export function mount(root) {
  root.innerHTML = `<div class="top"><h1>Track</h1><button class="ico" data-go="#/settings">${I.gear}</button></div>
    <div class="tabs" id="tt"><button data-t="callouts">Callouts</button><button data-t="friends">Friends Feed</button><button data-t="wallet">Wallet Tracker</button></div><div id="list"></div>`;
  const list = root.querySelector('#list');
  const card = (c) => {
    const t = tokens.get(c.tokenId); const mc = t ? t.mc : c.mc0; const g = (mc / c.mc0 - 1) * 100;
    return `<div class="card" data-open="${c.tokenId}"><div style="display:flex;gap:10px;align-items:center">${avatar({ sym: c.handle, hue: c.hue }, 'sm')}
      <div class="grow"><b>${esc(c.handle)}</b> <span class="tag">Callout</span><div class="sub">${fmtAge(Date.now() - c.ts)} ago</div></div></div>
      <p style="margin:8px 0">${esc(c.text)} <b class="pri">$${esc(c.sym)}</b></p>
      <div class="kv"><span>Called at MC</span><span>${fmtUsd(c.mc0)}</span></div>
      <div class="kv"><span>Now</span><span>${fmtUsd(mc)} <b class="${cls(g)}">${fmtPct(g)}</b></span></div></div>`;
  };
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    if (tab === 'callouts') list.innerHTML = callouts.length ? callouts.slice(0, 25).map(card).join('') : emptyState();
    else if (tab === 'friends') {
      const rows = callouts.filter((c) => S.copy[c.bot]);
      list.innerHTML = rows.length ? rows.slice(0, 25).map(card).join('') : emptyState('Copy traders on the Traders tab to fill your feed');
    } else {
      const ev = [];
      for (const t of listTokens()) for (const f of t.feed.slice(0, 6)) if (f.usd > 400) ev.push({ t, f });
      ev.sort((a, b) => b.f.ts - a.f.ts);
      list.innerHTML = ev.length ? ev.slice(0, 40).map(({ t, f }) => `<div class="row" data-open="${t.id}">${avatar(t, 'sm')}<div class="grow"><div class="nm">${esc(t.sym)} <span class="${f.side === 'buy' ? 'up' : 'dn'}">${f.side.toUpperCase()}</span></div><div class="sub">${f.who} · ${fmtTime(f.ts).slice(-5)}</div></div><div class="right"><b>${fmtUsd(f.usd)}</b><div class="sub" style="justify-content:flex-end">MC ${fmtUsd(f.mc)}</div></div></div>`).join('') : emptyState('Watching wallets...');
    }
  }
  root.addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); } });
  draw();
  return { tick: () => { if (tab !== 'callouts' || Math.random() < 0.5) draw(); }, state: draw };
}
