// S5 Portfolio: banner, profil, Total Assets + grafik, Buying Power, tab Positions/Trades/Order/Callouts.
import { S, save, tokens, portfolio, posValue, sell, cancelOrder, myStats, deposit, SOL_USD } from '../engine.js';
import { I, LOGO, avatar, emptyState, emptyWalletIllo, openSheet, closeSheet, selectSheet, hashStr, showToast } from '../ui.js';
import { fmtUsd, fmtSol, fmtSolSub, fmtPct, fmtAge, cls, esc, fmtNum } from '../util.js';

let tab = 'positions', ps = 'open', sortBy = 'Recent', hideSmall = false;
const SOLC = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pfsol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945ff"/><stop offset="1" stop-color="#14f195"/></linearGradient></defs><path fill="url(#pfsol)" d="M6 16h13l-2 2.500H4zM6 5.500h13l-2 2.500H4zM6 10.700h13l-2 2.500H4z"/></svg>';
const TRI = '<i class="tri"></i>';
export function mount(root) {
  root.innerHTML = `
    <div class="pf-top"><button class="ib" data-go="#/settings">${I.hex}</button><span class="sp"></span><button class="ib" data-tab="trades">${I.clock}</button><button class="ib" data-shr>${I.share}</button><button class="ib" data-go="#/rewards">${I.gift}</button></div>
    <div class="pf-av"><svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="1" height="1" fill="#f2b84b"/><rect x="6" y="2" width="1" height="1" fill="#f2b84b"/><rect x="8" y="2" width="1" height="1" fill="#f2b84b"/><rect x="10" y="2" width="1" height="1" fill="#f2b84b"/><rect x="4" y="3" width="1" height="1" fill="#f2b84b"/><rect x="5" y="3" width="1" height="1" fill="#f2b84b"/><rect x="6" y="3" width="1" height="1" fill="#f2b84b"/><rect x="7" y="3" width="1" height="1" fill="#f2b84b"/><rect x="8" y="3" width="1" height="1" fill="#f2b84b"/><rect x="9" y="3" width="1" height="1" fill="#f2b84b"/><rect x="10" y="3" width="1" height="1" fill="#f2b84b"/><rect x="3" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="6" width="1" height="1" fill="#fff"/><rect x="5" y="6" width="1" height="1" fill="#fff"/><rect x="6" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="6" width="1" height="1" fill="#fff"/><rect x="10" y="6" width="1" height="1" fill="#fff"/><rect x="11" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="7" width="1" height="1" fill="#fff"/><rect x="5" y="7" width="1" height="1" fill="#1a1030"/><rect x="6" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="7" width="1" height="1" fill="#fff"/><rect x="10" y="7" width="1" height="1" fill="#1a1030"/><rect x="11" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="9" width="1" height="1" fill="#5b32c4"/><rect x="5" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="9" width="1" height="1" fill="#5b32c4"/><rect x="11" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="10" width="1" height="1" fill="#5b32c4"/><rect x="6" y="10" width="1" height="1" fill="#5b32c4"/><rect x="7" y="10" width="1" height="1" fill="#5b32c4"/><rect x="8" y="10" width="1" height="1" fill="#5b32c4"/><rect x="9" y="10" width="1" height="1" fill="#5b32c4"/><rect x="10" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="12" width="1" height="1" fill="#8b5cf6"/></svg><span class="ed" data-edit>${I.pen}</span></div>
    <div class="pf-n"><h2>${esc(S.handle)}</h2><div class="hdl">@${esc(S.handle)}</div></div>
    <div class="pf-f"><span><b>${S.follow.length}</b> Following</span><span><b>0</b> Followers</span><span class="inl lk">${I.x.replace('<svg', '<svg width="18" height="18" style="color:#fff"')} Link</span></div>
    <div class="pf-m" id="meta"></div>
    <div class="pf-sel"><button data-assets>${SOLC}Solana${TRI}</button><button data-assets>${I.wallet}<span id="wc">1/1</span>${TRI}</button></div>
    <div class="big"><span id="tot"></span><button class="cal" data-cal aria-label="PnL calendar">${I.cal}</button></div>
    <div id="dl" class="dl"></div>
    <div class="bp"><span class="k">Buying Power</span><div class="v"><span id="bp"></span><button class="ib" data-add aria-label="Add funds">${I.plus}</button><button class="ib" data-more aria-label="More">${I.more}</button></div></div>
    <div class="tabs pft" id="tt" style="padding-top:0"><button data-t="positions">Positions</button><button data-t="trades">Trades</button><button data-t="order">Order</button><button data-t="callouts">Callouts</button></div>
    <div id="sub" class="pfsub"></div><div id="list"></div>`;
  const $ = (s) => root.querySelector(s);
  function head() {
    const p = portfolio(), ms = myStats(), usd = p.total * SOL_USD();
    const held = S.trades.filter((t) => t.held != null);
    const avg = held.length ? held.reduce((a, t) => a + t.held, 0) / held.length : 0;
    $('#meta').innerHTML = `<span>${I.clock}${fmtAge(avg)} avg.hold</span><span>${I.hex}${ms.trades} trades</span><span>${I.cal}joined ${new Date(S.createdAt).getFullYear()}/${String(new Date(S.createdAt).getMonth() + 1).padStart(2, '0')}</span>`;
    $('#tot').textContent = fmtUsd(usd);
    const base = S.startBalance * SOL_USD(), d = Math.abs(usd - base) < 0.005 ? 0 : usd - base;
    $('#dl').innerHTML = `<span style="color:${d >= 0 ? 'var(--up)' : 'var(--dn)'}">${d >= 0 ? '+' : '-'}${fmtUsd(Math.abs(d))}</span>`;
    $('#bp').innerHTML = fmtSolSub(S.balance) + ' SOL';
  }
  function sub() {
    const el = $('#sub');
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const pl = ps === 'open' ? 'Unrealized' : 'Realized';
    el.innerHTML = tab === 'positions' ? `<div class="chips"><button class="chip ${ps === 'open' ? 'on' : ''}" data-ps="open">Open</button><button class="chip ${ps === 'closed' ? 'on' : ''}" data-ps="closed">Closed</button><button class="chip on" data-sort>${pl}${I.swap.replace('<svg', '<svg width="14" height="14"')}</button><button class="chip on" data-sortr>${sortBy === 'Recent' ? 'Recent' : pl}${TRI}</button><button class="ib flt ${hideSmall ? 'act' : ''}" data-hide aria-label="Hide small positions">${I.listfilter}</button></div>` : '';
  }
  function body() {
    const list = $('#list');
    if (tab === 'positions') {
      let ids = Object.keys(S.positions).filter((id) => (ps === 'open' ? S.positions[id].qty > 0 : S.positions[id].qty <= 0 && S.positions[id].realized !== 0));
      if (hideSmall && ps === 'open') ids = ids.filter((id) => posValue(id) * SOL_USD() >= 1);
      const val = (id) => (ps === 'open' ? posValue(id) - S.positions[id].costSol : S.positions[id].realized);
      ids.sort(sortBy === 'Recent' ? (a, b) => (S.positions[b].firstBuy || 0) - (S.positions[a].firstBuy || 0) : (a, b) => val(b) - val(a));
      list.innerHTML = ids.length ? ids.map((id) => {
        const p = S.positions[id], t = tokens.get(id), v = ps === 'open' ? posValue(id) : 0, pnl = val(id), pc = p.costSol && ps === 'open' ? (pnl / p.costSol) * 100 : 0;
        return `<div class="pos-row" ${t ? `data-open="${id}"` : ''}>${avatar({ ...p, seed: t ? t.seed : hashStr(p.sym) }, 's')}<div class="m"><b>${esc(p.sym)} ${t && t.rugged ? '<span class="tag rug">RUG</span>' : ''}</b><div>${ps === 'open' ? `Cost ${fmtUsd(p.costSol * SOL_USD())} · ${fmtUsd(v * SOL_USD())}` : 'Closed'}</div></div>
          <div class="r"><b class="${cls(pnl)}">${pnl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(pnl) * SOL_USD())}</b>${ps === 'open' ? `<span class="${cls(pnl)}" style="font-size:13px">${fmtPct(pc)}</span><br><button class="btn sm sell" data-sell="${id}" style="margin-top:6px;height:30px">Sell all</button>` : ''}</div></div>`;
      }).join('') : emptyState('No Holdings', emptyWalletIllo);
    } else if (tab === 'trades') {
      list.innerHTML = S.trades.length ? S.trades.slice(0, 80).map((t) => `<div class="pos-row" ${t.tokenId && tokens.get(t.tokenId) ? `data-open="${t.tokenId}"` : ''}>${avatar({ ...t, seed: hashStr(t.sym) }, 's')}<div class="m"><b>${esc(t.sym)} <span class="${t.side === 'buy' ? 'up' : 'dn'}" style="font-size:13px">${t.side.toUpperCase()}</span></b><div>${fmtAge(Date.now() - t.ts)} ago · MC ${fmtUsd(t.mc)}</div></div>
        <div class="r"><b>${fmtUsd(t.sol * SOL_USD())}</b>${t.pnl != null ? `<span class="${cls(t.pnl)}" style="font-size:13px">${t.pnl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(t.pnl) * SOL_USD())}</span>` : ''}</div></div>`).join('') : emptyState();
    } else if (tab === 'order') {
      const os = S.orders.filter((o) => o.status === 'open');
      list.innerHTML = (os.length ? os.map((o) => `<div class="pos-row"><div class="m"><b>${esc(o.sym)} <span class="tag">${o.type === 'buy' ? 'Buy dip' : o.type === 'tp' ? 'Take profit' : 'Stop loss'}</span></b><div>Trigger MC ${fmtUsd(o.trigMc)} · ${o.type === 'buy' ? o.sol + ' SOL' : o.pct + '%'}</div></div><button class="btn sm" data-cancel="${o.id}">Cancel</button></div>`).join('') : '') +
        (S.alerts.length ? `<div class="sec-t" style="padding:0 16px;font-size:16px">Alerts</div>` + S.alerts.map((a) => `<div class="pos-row"><div class="m"><b>${esc(a.sym)} <span class="tag">${a.rule.replace('_', ' ')}</span></b><div>Target ${a.rule.startsWith('mc') ? fmtUsd(a.target) : '$' + a.target} ${a.fired ? '· fired' : ''}</div></div></div>`).join('') : '') || emptyState();
    } else list.innerHTML = emptyState();
  }
  function shareCard() {
    const ms = myStats(), p = portfolio(), pl = p.total - S.startBalance;
    openSheet(`<div style="border-radius:18px;padding:18px;position:relative;overflow:hidden;background:radial-gradient(circle at 85% 0,#6d28d9,#0a0612 70%);border:1px solid #3b2a63"><img src="${LOGO}" style="position:absolute;right:14px;top:14px;width:64px;image-rendering:pixelated" alt="">
      <div class="mut">${esc(S.handle)} · RIFT</div><div style="font-size:42px;font-weight:800;margin:8px 0;color:${pl >= 0 ? 'var(--up)' : 'var(--dn)'}">${pl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(pl) * SOL_USD())}</div>
      <div class="mut">${S.startBalance > 0 ? fmtPct((pl / S.startBalance) * 100) + ' total return' : 'No deposits yet'} · ${ms.trades} trades · win ${ms.winRate.toFixed(0)}%</div><div class="mut" style="margin-top:14px;font-size:12px">Simulation only. Not real money.</div></div>
      <div class="row2"><button class="btn w" id="cp">Copy summary</button></div>`, (sh) => {
      sh.querySelector('#cp').onclick = () => { const txt = `RIFT Trade Simulation - ${S.handle}: ${pl >= 0 ? '+' : ''}${pl.toFixed(3)} SOL (${S.startBalance > 0 ? ((pl / S.startBalance) * 100).toFixed(1) : '0.0'}%), ${ms.trades} trades, win ${ms.winRate.toFixed(0)}%`; try { navigator.clipboard.writeText(txt); } catch (e) { /* abaikan */ } closeSheet(); showToast('Summary copied'); };
    });
  }
  function calSheet() {
    const m = new Date(); m.setDate(1); m.setHours(0, 0, 0, 0);
    const sh = openSheet('<div class="sh-t">PnL Calendar</div><div id="pcal"></div>');
    const box = sh.querySelector('#pcal');
    function draw() {
      const y = m.getFullYear(), mo = m.getMonth(), lead = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
      const by = {}; let tot = 0;
      S.trades.forEach((t) => { if (t.pnl == null) return; const d = new Date(t.ts); if (d.getFullYear() === y && d.getMonth() === mo) { by[d.getDate()] = (by[d.getDate()] || 0) + t.pnl; tot += t.pnl; } });
      const usd = (v) => (v >= 0 ? '+' : '-') + fmtUsd(Math.abs(v) * SOL_USD());
      let cells = '<i></i>'.repeat(lead);
      for (let d = 1; d <= days; d++) { const v = by[d]; cells += `<div class="cd ${v == null ? '' : v >= 0 ? 'up' : 'dn'}"><span>${d}</span>${v == null ? '' : `<b>${usd(v)}</b>`}</div>`; }
      box.innerHTML = `<div class="pcal-h"><button class="ib" data-m="-1" aria-label="Previous month" style="transform:rotate(180deg)">${I.chevR}</button><b>${m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b><button class="ib" data-m="1" aria-label="Next month">${I.chevR}</button></div>
        <div class="pcal-t">Realized PnL <b class="${cls(tot)}">${usd(tot)}</b></div>
        <div class="pcal-g pcal-w">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="pcal-g">${cells}</div>`;
    }
    box.addEventListener('click', (e) => { const n = e.target.closest('[data-m]'); if (n) { m.setMonth(m.getMonth() + Number(n.dataset.m)); draw(); } });
    draw();
  }
  function addSheet() {
    let amt = 10;
    const sh = openSheet(`<div class="sh-t">Add virtual SOL</div><p class="mut" style="margin:0 0 14px;line-height:1.45">RIFT is a simulation. Top up with virtual SOL to start trading. No real funds are involved.</p>
      <div class="qa">${[1, 5, 10, 50].map((v) => `<button data-v="${v}" class="${v === amt ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="field"><input id="dv" type="number" inputmode="decimal" min="0" value="${amt}"><span>SOL</span></div><button class="btn w" id="go">Add funds</button>`);
    sh.addEventListener('click', (e) => { const v = e.target.closest('[data-v]'); if (v) { sh.querySelector('#dv').value = v.dataset.v; sh.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', b === v)); } });
    sh.querySelector('#go').onclick = () => { if (deposit(parseFloat(sh.querySelector('#dv').value))) closeSheet(); };
  }
  function assetsSheet() {
    const p = portfolio(), usd = p.total * SOL_USD();
    const sh = openSheet(`<div class="sh-t">View Assets</div>
      <div class="opt on"><span>Total Assets<small>Everything you hold</small></span><span class="inl">${fmtUsd(usd)} <i class="radio"></i></span></div>
      <div class="opt"><span>Public Wallets<small>Assets the public can see</small></span><span class="inl mut">${fmtUsd(usd)} <i class="radio"></i></span></div>
      <div class="opt"><span class="l"><span class="cdot" style="width:40px;height:40px">${I.sol.replace('<svg', '<svg width="20" height="20"')}</span><span>Solana<small>${Object.keys(S.positions).filter((i) => S.positions[i].qty > 0).length} positions</small></span></span><span class="inl mut">${fmtUsd(usd)} <i class="radio"></i></span></div>`);
    sh.addEventListener('click', (e) => { if (e.target.closest('.opt')) closeSheet(); });
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; sub(); body(); return; }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; sub(); body(); return; }
    const p = e.target.closest('[data-ps]'); if (p) { ps = p.dataset.ps; sub(); body(); return; }
    const s = e.target.closest('[data-sell]'); if (s) { e.stopPropagation(); const rr = sell(s.dataset.sell, 100); if (!rr.ok) showToast(rr.err, 'err'); head(); body(); return; }
    const c = e.target.closest('[data-cancel]'); if (c) { cancelOrder(c.dataset.cancel); return; }
    if (e.target.closest('[data-add]')) { location.hash = '#/bank'; return; }
    if (e.target.closest('[data-shr]')) return shareCard();
    if (e.target.closest('[data-assets]')) return assetsSheet();
    if (e.target.closest('[data-sort]')) { sortBy = 'PnL'; sub(); body(); return; }
    if (e.target.closest('[data-hide]')) { hideSmall = !hideSmall; sub(); body(); return; }
    if (e.target.closest('[data-cal]')) return calSheet();
    if (e.target.closest('[data-sortr]')) { const pl = ps === 'open' ? 'Unrealized' : 'Realized'; return selectSheet('Sort by', ['Recent', pl], sortBy === 'Recent' ? 'Recent' : pl, (v) => { sortBy = v === 'Recent' ? 'Recent' : 'PnL'; sub(); body(); }); }
    if (e.target.closest('[data-more]')) return selectSheet('More', ['Bank account', 'Reset account', 'Cancel'], '', (v) => { if (v === 'Bank account') location.hash = '#/bank'; if (v === 'Reset account') location.hash = '#/settings'; });
    if (e.target.closest('[data-edit]')) {
      const sh = openSheet(`<div class="sh-t">Your handle</div><div class="field"><input id="h" maxlength="24" value="${esc(S.handle)}"></div><button class="btn w" id="ok">Save</button>`);
      sh.querySelector('#ok').onclick = () => { const v = sh.querySelector('#h').value.trim(); if (v.length >= 3) { S.handle = v; save(); closeSheet(); location.hash = '#/portfolio'; location.reload(); } };
    }
  });
  head(); sub(); body();
  return { tick: () => { head(); if (tab === 'positions' && ps === 'open') body(); }, state: () => { head(); sub(); body(); } };
}
