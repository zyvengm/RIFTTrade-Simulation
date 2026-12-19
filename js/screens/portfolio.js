// S5 Portfolio: banner, profil, Total Assets + grafik, Buying Power, tab Positions/Trades/Order/Callouts.
import { S, save, tokens, portfolio, posValue, sell, cancelOrder, myStats, deposit, SOL_USD } from '../engine.js';
import { I, LOGO, avatar, emptyState, emptyIllo, emptyChartIllo, openSheet, closeSheet, selectSheet, pixelSrc, hashStr, showToast } from '../ui.js';
import { fmtUsd, fmtSol, fmtPct, fmtAge, cls, esc, fmtNum } from '../util.js';

let tab = 'positions', range = 'All', ps = 'open', sortBy = 'Recent';
const RANGES = { '24h': 864e5, '7d': 6048e5, '30d': 2592e6, All: Infinity };
export function mount(root) {
  const av = pixelSrc(hashStr(S.handle), 280);
  root.innerHTML = `
    <div class="pf-top"><button class="ib" data-go="#/settings">${I.hex}</button><span class="sp"></span><button class="ib" data-tab="trades">${I.clock}</button><button class="ib" data-shr>${I.share}</button><button class="ib" data-go="#/rewards">${I.gift}</button></div>
    <div class="pf-av"><svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="1" height="1" fill="#f2b84b"/><rect x="6" y="2" width="1" height="1" fill="#f2b84b"/><rect x="8" y="2" width="1" height="1" fill="#f2b84b"/><rect x="10" y="2" width="1" height="1" fill="#f2b84b"/><rect x="4" y="3" width="1" height="1" fill="#f2b84b"/><rect x="5" y="3" width="1" height="1" fill="#f2b84b"/><rect x="6" y="3" width="1" height="1" fill="#f2b84b"/><rect x="7" y="3" width="1" height="1" fill="#f2b84b"/><rect x="8" y="3" width="1" height="1" fill="#f2b84b"/><rect x="9" y="3" width="1" height="1" fill="#f2b84b"/><rect x="10" y="3" width="1" height="1" fill="#f2b84b"/><rect x="3" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="6" width="1" height="1" fill="#fff"/><rect x="5" y="6" width="1" height="1" fill="#fff"/><rect x="6" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="6" width="1" height="1" fill="#fff"/><rect x="10" y="6" width="1" height="1" fill="#fff"/><rect x="11" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="7" width="1" height="1" fill="#fff"/><rect x="5" y="7" width="1" height="1" fill="#1a1030"/><rect x="6" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="7" width="1" height="1" fill="#fff"/><rect x="10" y="7" width="1" height="1" fill="#1a1030"/><rect x="11" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="9" width="1" height="1" fill="#5b32c4"/><rect x="5" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="9" width="1" height="1" fill="#5b32c4"/><rect x="11" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="10" width="1" height="1" fill="#5b32c4"/><rect x="6" y="10" width="1" height="1" fill="#5b32c4"/><rect x="7" y="10" width="1" height="1" fill="#5b32c4"/><rect x="8" y="10" width="1" height="1" fill="#5b32c4"/><rect x="9" y="10" width="1" height="1" fill="#5b32c4"/><rect x="10" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="12" width="1" height="1" fill="#8b5cf6"/></svg><span class="ed" data-edit>${I.pen}</span></div>
    <div class="pf-n"><h2>${esc(S.handle)}</h2><div class="hdl">@${esc(S.handle)}</div></div>
    <div class="pf-f"><span><b>${S.follow.length}</b> Following</span><span><b>0</b> Followers</span><span class="inl lk">${I.x.replace('<svg', '<svg width="18" height="18" style="color:#fff"')} Link</span></div>
    <div class="pf-m" id="meta"></div>
    <div class="ta">Total assets</div>
    <div class="big"><span id="tot"></span><div class="rr"><div class="rng" id="rng">${Object.keys(RANGES).map((k) => `<button data-r="${k}">${k}</button>`).join('')}</div><button class="cal">${I.cal.replace('<svg', '<svg width="20" height="20"')}</button></div></div>
    <div id="dl" class="dl"></div>
    <div class="pfw"><div class="nod" id="nod">${emptyChartIllo()}<div>No Data</div></div><canvas class="pfc" id="pfc"></canvas></div>
    <div class="bp"><span class="k">Buying Power</span><div class="v"><span id="bp"></span><button class="ib" data-add>${I.plus}</button><button class="ib" data-more>${I.more}</button></div></div>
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
    $('#bp').textContent = fmtUsd(S.balance * SOL_USD());
    root.querySelectorAll('#rng [data-r]').forEach((b) => b.classList.toggle('on', b.dataset.r === range));
    const empty = usd === 0 && !S.trades.length;
    $('#nod').style.display = empty ? 'flex' : 'none'; $('#pfc').style.display = empty ? 'none' : 'block';
    if (!empty) chart(d);
  }
  function chart(d) {
    const cv = $('#pfc'); const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = 150; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cut = Date.now() - RANGES[range];
    let pts = S.equity.filter((e) => e.t >= cut); if (pts.length < 2) pts = [{ t: Date.now() - 1000, v: S.startBalance * SOL_USD() }, { t: Date.now(), v: portfolio().total * SOL_USD() }];
    const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); const pad = (hi - lo) * 0.15 || 1; lo -= pad; hi += pad;
    const X = (i) => 8 + (i / (pts.length - 1)) * (w - 24), Y = (v) => 10 + (1 - (v - lo) / (hi - lo)) * (h - 24);
    const col = d >= 0 ? '#3ddc84' : '#ff6b8a';
    g.strokeStyle = '#2a2a2a'; g.setLineDash([2, 5]); g.beginPath(); const by = Y(S.startBalance * SOL_USD()); g.moveTo(0, by); g.lineTo(w, by); g.stroke(); g.setLineDash([]);
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(i), Y(p.v)) : g.moveTo(X(i), Y(p.v)))); g.stroke();
    const lx = X(pts.length - 1), ly = Y(pts[pts.length - 1].v); g.fillStyle = col; g.beginPath(); g.arc(lx, ly, 4.5, 0, 7); g.fill();
  }
  function sub() {
    const el = $('#sub');
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    el.innerHTML = tab === 'positions' ? `<div class="chips"><button class="chip ${ps === 'open' ? 'on' : ''}" data-ps="open">Open</button><button class="chip ${ps === 'closed' ? 'on' : ''}" data-ps="closed">Closed</button><span class="sp"></span><button class="chip on" data-sort>Total Return ${I.swap.replace('<svg', '<svg width="14" height="14"')}</button><button class="chip on" data-sortr>${sortBy} <span style="font-size:10px;margin-left:2px">&#9660;</span></button></div>` : '';
  }
  function body() {
    const list = $('#list');
    if (tab === 'positions') {
      let ids = Object.keys(S.positions).filter((id) => (ps === 'open' ? S.positions[id].qty > 0 : S.positions[id].qty <= 0 && S.positions[id].realized !== 0));
      const val = (id) => (ps === 'open' ? posValue(id) - S.positions[id].costSol : S.positions[id].realized);
      ids.sort(sortBy === 'Recent' ? (a, b) => (S.positions[b].firstBuy || 0) - (S.positions[a].firstBuy || 0) : (a, b) => val(b) - val(a));
      list.innerHTML = ids.length ? ids.map((id) => {
        const p = S.positions[id], t = tokens.get(id), v = ps === 'open' ? posValue(id) : 0, pnl = val(id), pc = p.costSol && ps === 'open' ? (pnl / p.costSol) * 100 : 0;
        return `<div class="pos-row" ${t ? `data-open="${id}"` : ''}>${avatar({ ...p, seed: t ? t.seed : hashStr(p.sym) }, 's')}<div class="m"><b>${esc(p.sym)} ${t && t.rugged ? '<span class="tag rug">RUG</span>' : ''}</b><div>${ps === 'open' ? `Cost ${fmtUsd(p.costSol * SOL_USD())} · ${fmtUsd(v * SOL_USD())}` : 'Closed'}</div></div>
          <div class="r"><b class="${cls(pnl)}">${pnl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(pnl) * SOL_USD())}</b>${ps === 'open' ? `<span class="${cls(pnl)}" style="font-size:13px">${fmtPct(pc)}</span><br><button class="btn sm sell" data-sell="${id}" style="margin-top:6px;height:30px">Sell all</button>` : ''}</div></div>`;
      }).join('') : emptyState();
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
    const r = e.target.closest('[data-r]'); if (r) { range = r.dataset.r; head(); return; }
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; sub(); body(); return; }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; sub(); body(); return; }
    const p = e.target.closest('[data-ps]'); if (p) { ps = p.dataset.ps; sub(); body(); return; }
    const s = e.target.closest('[data-sell]'); if (s) { e.stopPropagation(); const rr = sell(s.dataset.sell, 100); if (!rr.ok) showToast(rr.err, 'err'); head(); body(); return; }
    const c = e.target.closest('[data-cancel]'); if (c) { cancelOrder(c.dataset.cancel); return; }
    if (e.target.closest('[data-add]')) { location.hash = '#/bank'; return; }
    if (e.target.closest('[data-shr]')) return shareCard();
    if (e.target.closest('[data-assets]')) return assetsSheet();
    if (e.target.closest('[data-sort]')) { sortBy = 'Total Return'; sub(); body(); return; }
    if (e.target.closest('[data-sortr]')) return selectSheet('Sort by', ['Recent', 'Total Return'], sortBy, (v) => { sortBy = v; sub(); body(); });
    if (e.target.closest('[data-more]')) return selectSheet('More', ['Bank account', 'Reset account', 'Cancel'], '', (v) => { if (v === 'Bank account') location.hash = '#/bank'; if (v === 'Reset account') location.hash = '#/settings'; });
    if (e.target.closest('[data-edit]')) {
      const sh = openSheet(`<div class="sh-t">Your handle</div><div class="field"><input id="h" maxlength="24" value="${esc(S.handle)}"></div><button class="btn w" id="ok">Save</button>`);
      sh.querySelector('#ok').onclick = () => { const v = sh.querySelector('#h').value.trim(); if (v.length >= 3) { S.handle = v; save(); closeSheet(); location.hash = '#/portfolio'; location.reload(); } };
    }
  });
  head(); sub(); body();
  return { tick: () => { head(); if (tab === 'positions' && ps === 'open') body(); }, state: () => { head(); sub(); body(); } };
}
