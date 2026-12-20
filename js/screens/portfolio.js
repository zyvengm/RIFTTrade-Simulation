// S5 Portfolio: banner, profil, Total Assets + grafik, Buying Power, tab Positions/Trades/Order/Callouts.
import { S, tokens, portfolio, posValue, sell, cancelOrder, myStats, SOL_USD } from '../engine.js';
import { I, LOGO, DEFAULT_PFP, avatar, emptyState, emptyWalletIllo, openSheet, closeSheet, selectSheet, hashStr, showToast } from '../ui.js';
import { fmtUsd, fmtSol, fmtSolSub, fmtPct, fmtAge, cls, esc, fmtNum } from '../util.js';

// Mode PnL (Unrealized / Total Return) disimpan supaya tetap sama setelah refresh.
const MODE_KEY = 'rift.pnlMode';
function loadMode() { try { return localStorage.getItem(MODE_KEY) === 'total' ? 'total' : 'unrealized'; } catch (e) { return 'unrealized'; } }
function saveMode(m) { try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* abaikan */ } }
let tab = 'positions', ps = 'open', sortBy = 'Recent', pnlMode = loadMode(), hideSmall = false;
const SOLC = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pfsol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945ff"/><stop offset="1" stop-color="#14f195"/></linearGradient></defs><path fill="url(#pfsol)" d="M6 16h13l-2 2.500H4zM6 5.500h13l-2 2.500H4zM6 10.700h13l-2 2.500H4z"/></svg>';
const TRI = '<i class="tri"></i>';

// ---------- Hitungan PnL ----------
// Unrealized   = nilai sekarang - modal yang masih tertanam (hanya posisi terbuka).
// Total Return = Unrealized + Realized (hasil jual sebagian/seluruhnya) untuk token yang sama.
//                Persennya dihitung dari TOTAL modal yang pernah dipakai di token itu
//                (modal tersisa + modal bagian yang sudah dijual), bukan dari modal tersisa saja.
const sg = (v) => (v >= 0 ? '+' : '-') + fmtUsd(Math.abs(v) * SOL_USD());
const sumBy = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
function soldMap() {
  const m = {};
  S.trades.forEach((t) => { if (t.side === 'sell') m[t.tokenId] = (m[t.tokenId] || 0) + (t.cost || 0); });
  return m;
}
function calc(id, sm) {
  const p = S.positions[id], live = p.qty > 0;
  const value = live ? posValue(id) : 0, open = live ? p.costSol : 0;
  const un = value - open, realized = p.realized || 0, invested = open + (sm[id] || 0);
  return { live, value, open, un, realized, invested, total: un + realized };
}

export function mount(root) {
  root.innerHTML = `
    <div class="pf-top"${S.banner ? ` style="background-image:url('${S.banner}')"` : ''}><button class="ib" data-go="#/settings">${I.hex}</button><span class="sp"></span><button class="ib" data-tab="trades">${I.clock}</button><button class="ib" data-shr>${I.share}</button><button class="ib" data-go="#/rewards">${I.gift}</button></div>
    <div class="pf-av" data-go="#/profile" role="button" aria-label="Edit profile">${S.avatar ? `<img src="${S.avatar}" alt="">` : DEFAULT_PFP}<span class="ed">${I.pen}</span></div>
    <div class="pf-n" data-go="#/profile" role="button"><h2>${esc(S.displayName || S.handle)}</h2><div class="hdl">@${esc(S.handle)}</div>${S.bio ? `<p class="pf-bio">${esc(S.bio)}</p>` : ''}</div>
    <div class="pf-f"><span><b>${S.follow.length}</b> Following</span><span><b>0</b> Followers</span></div>
    <div class="pf-m" id="meta"></div>
    <div class="pf-sel"><button data-assets>${SOLC}Solana${TRI}</button><button data-assets>${I.wallet}<span id="wc">1/1</span>${TRI}</button></div>
    <div class="big"><span id="tot"></span><button class="cal" data-cal aria-label="PnL calendar">${I.cal}</button></div>
    <div id="dl" class="dl" data-pnl role="button" aria-label="PnL breakdown" style="cursor:pointer"></div>
    <div class="bp"><span class="k">Buying Power</span><div class="v"><span id="bp"></span><button class="ib" data-add aria-label="Add funds">${I.plus}</button><button class="ib" data-more aria-label="More">${I.more}</button></div></div>
    <div class="tabs pft" id="tt" style="padding-top:0"><button data-t="positions">Positions</button><button data-t="trades">Trades</button><button data-t="order">Order</button><button data-t="callouts">Callouts</button></div>
    <div id="sub" class="pfsub"></div><div id="sum"></div><div id="list"></div>`;
  const $ = (s) => root.querySelector(s);
  function head() {
    const p = portfolio(), ms = myStats(), usd = p.total * SOL_USD();
    const held = S.trades.filter((t) => t.held != null);
    const avg = held.length ? held.reduce((a, t) => a + t.held, 0) / held.length : 0;
    $('#meta').innerHTML = `<span>${I.clock}${fmtAge(avg)} avg.hold</span><span>${I.hex}${ms.trades} trades</span><span>${I.cal}joined ${new Date(S.createdAt).getFullYear()}/${String(new Date(S.createdAt).getMonth() + 1).padStart(2, '0')}</span>`;
    $('#tot').textContent = fmtUsd(usd);
    // Selisih akun = nilai total - modal bersih (modal awal +/- pemindahan lewat Bank), jadi pemindahan bukan profit.
    const base = S.startBalance * SOL_USD(), d = Math.abs(usd - base) < 0.005 ? 0 : usd - base;
    const pct = base > 0 ? (d / base) * 100 : 0;
    $('#dl').innerHTML = `<span style="color:${d >= 0 ? 'var(--up)' : 'var(--dn)'}">${d >= 0 ? '+' : '-'}${fmtUsd(Math.abs(d))}</span> <span class="mut" style="font-size:12px;margin-left:4px">${base > 0 ? fmtPct(pct) + ' · ' : ''}details ›</span>`;
    $('#bp').innerHTML = fmtSolSub(S.balance) + ' SOL';
  }
  function sub() {
    const el = $('#sub');
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const swap = I.swap.replace('<svg', '<svg width="14" height="14"');
    const metric = ps !== 'open' ? `<span class="chip on">Realized</span>` : `<button class="chip on" data-sort aria-label="Switch PnL metric">${pnlMode === 'total' ? 'Total Return' : 'Unrealized'}${swap}</button>`;
    el.innerHTML = tab === 'positions' ? `<div class="chips"><button class="chip ${ps === 'open' ? 'on' : ''}" data-ps="open">Open</button><button class="chip ${ps === 'closed' ? 'on' : ''}" data-ps="closed">Closed</button>${metric}<button class="chip on" data-sortr>${sortBy}${TRI}</button><button class="ib flt ${hideSmall ? 'act' : ''}" data-hide aria-label="Hide small positions">${I.listfilter}</button></div>` : '';
  }
  // Ringkasan di atas daftar posisi: berubah mengikuti mode (Unrealized / Total Return) dan tab (Open / Closed).
  function summary(all, c) {
    const live = all.filter((id) => c[id].live);
    const box = (label, pnl, pct, l, r) => `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;padding:10px 16px 12px;border-bottom:1px solid rgba(255,255,255,.08)">
      <div><div class="mut" style="font-size:12px">${label}</div><div style="margin-top:2px"><b class="${cls(pnl)}" style="font-size:20px">${sg(pnl)}</b> <span class="${cls(pnl)}" style="font-size:13px">${pct == null ? '' : fmtPct(pct)}</span></div><div class="mut" style="font-size:12px;margin-top:2px">${l}</div></div>
      <div class="mut" style="text-align:right;font-size:12px;line-height:1.5">${r}</div></div>`;
    if (ps === 'closed') {
      const cl = all.filter((id) => !c[id].live && c[id].realized !== 0);
      if (!cl.length) return '';
      const re = sumBy(cl, (id) => c[id].realized), inv = sumBy(cl, (id) => c[id].invested);
      const w = cl.filter((id) => c[id].realized > 0).length;
      return box('Realized PnL (closed)', re, inv ? (re / inv) * 100 : null, `${w} win · ${cl.length - w} loss`, `Invested ${fmtUsd(inv * SOL_USD())}`);
    }
    if (!live.length) return '';
    const up = live.filter((id) => c[id].un >= 0).length, cnt = `${up} up · ${live.length - up} down`;
    if (pnlMode === 'total') {
      // Total Return mencakup semua token yang pernah dibeli, termasuk yang sudah ditutup.
      const pnl = sumBy(all, (id) => c[id].total), inv = sumBy(all, (id) => c[id].invested);
      const un = sumBy(live, (id) => c[id].un), re = sumBy(all, (id) => c[id].realized);
      return box('Total Return (all positions)', pnl, inv ? (pnl / inv) * 100 : null, `Realized ${sg(re)} · Unrealized ${sg(un)}`, `Invested ${fmtUsd(inv * SOL_USD())}<br>${cnt}`);
    }
    const un = sumBy(live, (id) => c[id].un), cost = sumBy(live, (id) => c[id].open), val = sumBy(live, (id) => c[id].value);
    return box('Unrealized PnL (open)', un, cost ? (un / cost) * 100 : null, cnt, `Value ${fmtUsd(val * SOL_USD())}<br>Cost ${fmtUsd(cost * SOL_USD())}`);
  }
  function body() {
    const list = $('#list'), sumEl = $('#sum');
    if (tab !== 'positions') sumEl.innerHTML = '';
    if (tab === 'positions') {
      const sm = soldMap(), all = Object.keys(S.positions), c = {};
      all.forEach((id) => { c[id] = calc(id, sm); });
      sumEl.innerHTML = summary(all, c);
      let ids = all.filter((id) => (ps === 'open' ? c[id].live : !c[id].live && c[id].realized !== 0));
      if (hideSmall && ps === 'open') ids = ids.filter((id) => c[id].value * SOL_USD() >= 1);
      const m = {};
      ids.forEach((id) => {
        const x = c[id];
        if (ps === 'closed') m[id] = { pnl: x.realized, pct: x.invested ? (x.realized / x.invested) * 100 : null };
        else if (pnlMode === 'total') m[id] = { pnl: x.total, pct: x.invested ? (x.total / x.invested) * 100 : 0 };
        else m[id] = { pnl: x.un, pct: x.open ? (x.un / x.open) * 100 : 0 };
      });
      ids.sort(sortBy === 'Gainers' ? (a, b) => m[b].pnl - m[a].pnl
        : sortBy === 'Losers' ? (a, b) => m[a].pnl - m[b].pnl
        : sortBy === 'Biggest' ? (a, b) => c[b].value - c[a].value
        : (a, b) => (S.positions[b].firstBuy || 0) - (S.positions[a].firstBuy || 0));
      list.innerHTML = ids.length ? ids.map((id) => {
        const p = S.positions[id], t = tokens.get(id), x = c[id], { pnl, pct } = m[id];
        const real = ps === 'open' && pnlMode === 'total' && x.realized ? `<div class="${cls(x.realized)}" style="font-size:12px">Realized ${sg(x.realized)}</div>` : '';
        return `<div class="pos-row" ${t ? `data-open="${id}"` : ''}>${avatar({ ...p, seed: t ? t.seed : hashStr(p.sym) }, 's')}<div class="m"><b>${esc(p.sym)} ${t && t.rugged ? '<span class="tag rug">RUG</span>' : ''}</b><div>${ps === 'open' ? `Cost ${fmtUsd(x.open * SOL_USD())} · ${fmtUsd(x.value * SOL_USD())}` : `Closed · Invested ${fmtUsd(x.invested * SOL_USD())}`}</div>${real}</div>
          <div class="r"><b class="${cls(pnl)}">${sg(pnl)}</b>${pct != null ? `<span class="${cls(pnl)}" style="font-size:13px">${fmtPct(pct)}</span>` : ''}${ps === 'open' ? `<br><button class="btn sm sell" data-sell="${id}" style="margin-top:6px;height:30px">Sell all</button>` : ''}</div></div>`;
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
  // Rincian PnL akun: Total PnL = Realized + Unrealized + biaya/lainnya.
  function pnlSheet() {
    const p = portfolio(), equity = p.total, net = S.startBalance, total = equity - net;
    const re = S.realized, un = p.unrealized, other = total - re - un;
    const row = (label, note, v, strong) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span><span${strong ? ' style="font-weight:700"' : ''}>${label}</span><div class="mut" style="font-size:12px">${note}</div></span><b class="${cls(v)}"${strong ? ' style="font-size:17px"' : ''}>${sg(v)}</b></div>`;
    const plain = (label, note, v) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span>${label}<div class="mut" style="font-size:12px">${note}</div></span><b>${fmtUsd(v * SOL_USD())}</b></div>`;
    openSheet(`<div class="sh-t">PnL breakdown</div>
      ${plain('Total assets', 'Buying power + nilai posisi terbuka', equity)}
      ${plain('Net capital', 'Modal awal +/- pemindahan Bank (bukan profit)', net)}
      ${row('Total PnL', net > 0 ? fmtPct((total / net) * 100) + ' dari modal bersih' : 'Belum ada modal', total, true)}
      ${row('Realized', 'Hasil dari penjualan yang sudah selesai', re)}
      ${row('Unrealized', 'Belum dijual, naik turun mengikuti harga', un)}
      ${Math.abs(other) * SOL_USD() >= 0.005 ? row('Fees & other', 'Fee/tip saat beli, biaya launch, creator rewards', other) : ''}
      <p class="mut" style="margin:12px 0 0;font-size:12px;line-height:1.45">Angka per posisi bisa berbeda dari Total PnL akun karena profit dari token lain bisa dipakai lagi untuk membeli token ini.</p>`);
  }
  function shareCard() {
    const ms = myStats(), p = portfolio(), pl = p.total - S.startBalance;
    openSheet(`<div style="border-radius:18px;padding:18px;position:relative;overflow:hidden;background:radial-gradient(circle at 85% 0,#6d28d9,#0a0612 70%);border:1px solid #3b2a63"><img src="${LOGO}" style="position:absolute;right:14px;top:14px;width:64px;image-rendering:pixelated" alt="">
      <div class="mut">${esc(S.handle)} · RIFT</div><div style="font-size:42px;font-weight:800;margin:8px 0;color:${pl >= 0 ? 'var(--up)' : 'var(--dn)'}">${pl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(pl) * SOL_USD())}</div>
      <div class="mut">${S.startBalance > 0 ? fmtPct((pl / S.startBalance) * 100) + ' total return' : 'No capital'} · ${ms.trades} trades · win ${ms.winRate.toFixed(0)}%</div><div class="mut" style="margin-top:14px;font-size:12px">Simulation only. Not real money.</div></div>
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
    if (e.target.closest('[data-pnl]')) return pnlSheet();
    if (e.target.closest('[data-sort]')) { pnlMode = pnlMode === 'total' ? 'unrealized' : 'total'; saveMode(pnlMode); sub(); body(); return; }
    if (e.target.closest('[data-hide]')) { hideSmall = !hideSmall; sub(); body(); return; }
    if (e.target.closest('[data-cal]')) return calSheet();
    if (e.target.closest('[data-sortr]')) return selectSheet('Sort by', ['Recent', 'Gainers', 'Losers', 'Biggest'], sortBy, (v) => { sortBy = v; sub(); body(); }, ['Newest positions first', 'Highest PnL first (follows Unrealized / Total Return)', 'Lowest PnL first (follows Unrealized / Total Return)', 'Largest position value first']);
    if (e.target.closest('[data-more]')) return selectSheet('More', ['Bank account', 'Reset account', 'Cancel'], '', (v) => { if (v === 'Bank account') location.hash = '#/bank'; if (v === 'Reset account') location.hash = '#/settings'; });
  });
  head(); sub(); body();
  return { tick: () => { head(); if (tab === 'positions' && ps === 'open') body(); }, state: () => { head(); sub(); body(); } };
}
