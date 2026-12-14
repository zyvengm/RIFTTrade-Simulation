// S5 Portfolio: profil, aset, Positions / Trades / Order / Callouts, kartu PnL.
import { S, tokens, portfolio, posValue, sell, cancelOrder, myStats, SOL_USD } from '../engine.js';
import { I, LOGO, avatar, emptyState, openSheet, closeSheet } from '../ui.js';
import { fmtUsd, fmtSol, fmtPct, fmtAge, cls, esc } from '../util.js';

let tab = 'positions';
export function mount(root) {
  root.innerHTML = `<div class="prof"><div class="av lg" style="background:#000;padding:0"><img src="${LOGO}" width="56" height="56" style="border-radius:14px;image-rendering:pixelated" alt=""></div>
    <button class="ico" data-go="#/settings" style="position:absolute;right:10px;top:10px">${I.gear}</button>
    <h2 style="margin:0">${esc(S.handle)}</h2><div class="sub" id="meta"></div>
    <div class="sub" style="margin-top:10px">Total Assets (SOL)</div><div class="hl" id="tot"></div><div id="tot2" class="sub"></div>
    <div style="display:flex;gap:10px;margin-top:12px"><button class="btn sm pri" data-share>Share PnL</button><button class="btn sm" data-go="#/rewards">Rewards</button></div></div>
    <div class="stats" id="st"></div>
    <div class="tabs" id="tt"><button data-t="positions">Positions</button><button data-t="trades">Trades</button><button data-t="order">Order</button><button data-t="alerts">Alerts</button></div><div id="list"></div>`;
  const list = root.querySelector('#list');
  function head() {
    const p = portfolio(), ms = myStats();
    root.querySelector('#meta').textContent = `${ms.trades} trades · joined ${new Date(S.createdAt).toLocaleDateString()}`;
    root.querySelector('#tot').textContent = fmtSol(p.total, 4) + ' SOL';
    const pl = p.total - S.startBalance;
    root.querySelector('#tot2').innerHTML = `${fmtUsd(p.total * SOL_USD())} · <span class="${cls(pl)}">${pl >= 0 ? '+' : ''}${fmtSol(pl, 4)} SOL (${fmtPct((pl / S.startBalance) * 100)})</span>`;
    root.querySelector('#st').innerHTML = [['Buying Power', fmtSol(S.balance, 3) + ' SOL'], ['Positions', fmtSol(p.value, 3)], ['Realized', (S.realized >= 0 ? '+' : '') + fmtSol(S.realized, 3)], ['Win rate', ms.winRate.toFixed(0) + '%']]
      .map(([a, b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('');
  }
  function body() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    if (tab === 'positions') {
      const ids = Object.keys(S.positions).filter((id) => S.positions[id].qty > 0);
      list.innerHTML = ids.length ? ids.map((id) => {
        const p = S.positions[id], t = tokens.get(id), v = posValue(id), pnl = v - p.costSol, pc = p.costSol ? (pnl / p.costSol) * 100 : 0;
        return `<div class="row" data-open="${id}">${avatar(p, 'sm')}<div class="grow"><div class="nm">${esc(p.sym)} ${t && t.rugged ? '<span class="tag rug">RUG</span>' : ''}</div><div class="sub">Cost ${fmtSol(p.costSol, 3)} · Value ${fmtSol(v, 3)} SOL</div></div>
          <div class="right"><b class="${cls(pnl)}">${pnl >= 0 ? '+' : ''}${fmtSol(pnl, 3)}</b><div class="sub ${cls(pnl)}" style="justify-content:flex-end">${fmtPct(pc)}</div>
          <button class="btn sm sell" data-sell="${id}" style="margin-top:6px">Sell all</button></div></div>`;
      }).join('') : emptyState('No open positions');
    } else if (tab === 'trades') {
      list.innerHTML = S.trades.length ? S.trades.slice(0, 60).map((t) => `<div class="row" ${t.tokenId ? `data-open="${t.tokenId}"` : ''}>${avatar(t, 'sm')}<div class="grow"><div class="nm">${esc(t.sym)} <span class="${t.side === 'buy' ? 'up' : 'dn'}">${t.side.toUpperCase()}</span></div><div class="sub">${fmtAge(Date.now() - t.ts)} ago · MC ${fmtUsd(t.mc)}</div></div>
        <div class="right"><b>${fmtSol(t.sol, 4)} SOL</b>${t.pnl != null ? `<div class="sub ${cls(t.pnl)}" style="justify-content:flex-end">${t.pnl >= 0 ? '+' : ''}${fmtSol(t.pnl, 4)}</div>` : ''}</div></div>`).join('') : emptyState('No trades yet');
    } else if (tab === 'order') {
      const os = S.orders.filter((o) => o.status === 'open');
      list.innerHTML = os.length ? os.map((o) => `<div class="row"><div class="grow"><div class="nm">${esc(o.sym)} <span class="tag">${o.type === 'buy' ? 'Buy dip' : o.type === 'tp' ? 'Take profit' : 'Stop loss'}</span></div><div class="sub">Trigger MC ${fmtUsd(o.trigMc)} · ${o.type === 'buy' ? o.sol + ' SOL' : o.pct + '%'}</div></div><button class="btn sm" data-cancel="${o.id}">Cancel</button></div>`).join('') : emptyState('No open orders');
    } else {
      list.innerHTML = S.alerts.length ? S.alerts.map((a) => `<div class="row"><div class="grow"><div class="nm">${esc(a.sym)} <span class="tag">${a.rule.replace('_', ' ')}</span></div><div class="sub">Target ${a.rule.startsWith('mc') ? fmtUsd(a.target) : '$' + a.target} ${a.fired ? '· <span class="up">fired</span>' : ''}</div></div></div>`).join('') : emptyState('No alerts');
    }
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; body(); return; }
    const s = e.target.closest('[data-sell]'); if (s) { e.stopPropagation(); const r = sell(s.dataset.sell, 100); if (!r.ok) openSheet(`<h3>${esc(r.err)}</h3>`); head(); body(); return; }
    const c = e.target.closest('[data-cancel]'); if (c) { cancelOrder(c.dataset.cancel); return; }
    if (e.target.closest('[data-share]')) shareCard();
  });
  function shareCard() {
    const ms = myStats(), p = portfolio(), pl = p.total - S.startBalance;
    openSheet(`<div class="pnlcard"><img class="lg" src="${LOGO}" alt=""><div class="sub">${esc(S.handle)} · RIFT</div><div class="big2 ${cls(pl)}">${pl >= 0 ? '+' : ''}${fmtSol(pl, 3)} SOL</div>
      <div class="sub">${fmtPct((pl / S.startBalance) * 100)} total return · ${ms.trades} trades · win ${ms.winRate.toFixed(0)}%</div>
      <div class="kv" style="margin-top:12px"><span>Total assets</span><span>${fmtSol(p.total, 3)} SOL</span></div><div class="kv"><span>Realized</span><span>${fmtSol(S.realized, 3)} SOL</span></div>
      <div class="sub" style="margin-top:10px">Simulation only. Not real money.</div></div>
      <button class="btn pri block" id="cp">Copy summary</button>`, (sh) => {
      sh.querySelector('#cp').onclick = () => { const txt = `RIFT Trade Simulation — ${S.handle}: ${pl >= 0 ? '+' : ''}${pl.toFixed(3)} SOL (${((pl / S.startBalance) * 100).toFixed(1)}%), ${ms.trades} trades, win ${ms.winRate.toFixed(0)}%`; try { navigator.clipboard.writeText(txt); } catch (e) { /* abaikan */ } closeSheet(); };
    });
  }
  head(); body();
  return { tick: () => { head(); if (tab === 'positions') body(); }, state: () => { head(); body(); } };
}
