// S5 Portfolio: banner, profil, Total Assets + grafik, Buying Power, tab Positions/Trades/Order/Callouts.
import { S, tokens, portfolio, posValue, sell, cancelOrder, myStats, SOL_USD, walletCount } from '../engine.js';
import { I, LOGO, DEFAULT_PFP, avatar, emptyState, emptyWalletIllo, areaChart, openSheet, closeSheet, selectSheet, hashStr, showToast } from '../ui.js';
import { fmtUsd, fmtSol, fmtSolSub, fmtPct, fmtAge, cls, esc, fmtNum } from '../util.js';
import { assetsSheet as viewAssetsSheet, assetViewChip, assetViewHasTokens, loadAssetView, saveAssetView, chainById, chainIcon } from '../chains.js';
import { moveFundsSheet } from '../movefunds.js';
import { walletsSheet } from '../walletsheet.js';

// Mode PnL (Unrealized / Total Return) disimpan supaya tetap sama setelah refresh.
const MODE_KEY = 'rift.pnlMode';
function loadMode() { try { return localStorage.getItem(MODE_KEY) === 'total' ? 'total' : 'unrealized'; } catch (e) { return 'unrealized'; } }
function saveMode(m) { try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* abaikan */ } }
// Satuan Buying Power + Trades: 'usd' atau 'native' (koin asli chain yang dipilih). Disimpan.
const UNIT_KEY = 'rift.unit';
function loadUnit() { try { return localStorage.getItem(UNIT_KEY) === 'usd' ? 'usd' : 'native'; } catch (e) { return 'native'; } }
function saveUnit(u) { try { localStorage.setItem(UNIT_KEY, u); } catch (e) { /* abaikan */ } }
const NATIVE = { solana: 'SOL', bsc: 'BNB', robinhood: 'ETH', base: 'ETH', hyperevm: 'HYPE', ethereum: 'ETH', elysium: 'Elysium', xlayer: 'OKB', arbitrum: 'ETH', avalanche: 'AVAX', stable: 'USDT0', arc: 'USDC', megaeth: 'ETH', monad: 'MON' };
const ARROWS = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10a8 8 0 0114-4M18 2.500V6h-3.500M20 14a8 8 0 01-14 4M6 21.500V18h3.500"/></svg>';
const CSS = `<style>
.pf-unit{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border:0;border-radius:50%;background:#1c1c1c;color:#fff;cursor:pointer}
.pf-unit>span{position:absolute;display:flex;font-size:11px;font-weight:800}
.tr-row{display:flex;gap:14px;padding-left:16px;cursor:pointer}
.tr-row>.av{margin-top:14px}
.tr-b{flex:1;min-width:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 0;margin-right:16px;border-bottom:1px solid #1c1c1c}
.tr-b small{color:var(--mut);font-size:13px}
.tr-r{text-align:right;white-space:nowrap}
.tr-r>b,.tr-r>span{display:block}
.tr-tag{font-size:12px;font-weight:700;padding:2px 8px;border-radius:5px;margin-left:8px;background:rgba(127,127,127,.15)}
</style>`;
// view = pilihan di sheet View Assets: 'total' | 'public' | id chain. Aset hanya ada di Solana, chain lain kosong.
let tab = 'positions', ps = 'open', sortBy = 'Recent', pnlMode = loadMode(), hideSmall = false, view = loadAssetView(), unit = loadUnit(), side = 'All';
const TRI = '<i class="tri"></i>';
const RANGES = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, All: Infinity };
let range = 'All';
const viewChain = () => (view === 'total' || view === 'public' ? 'solana' : view);
// Nilai (dalam SOL) menurut satuan terpilih.
const amt = (sol) => (unit === 'usd' ? fmtUsd(sol * SOL_USD()) : `${fmtSolSub(sol)} ${NATIVE[viewChain()] || 'SOL'}`);

// Titik grafik PnL (USD). 24h/7d/30d: PnL realized kumulatif dari penjualan dalam rentang itu.
// All: realized sejak awal, ditutup dengan selisih akun saat ini (termasuk posisi terbuka) = angka di bawah total.
function pnlSeries(accountDiff, n = 60) {
  const now = Date.now(), px = SOL_USD();
  const sells = S.trades.filter((t) => t.side === 'sell' && t.pnl != null).sort((a, b) => a.ts - b.ts);
  const start = range === 'All' ? Math.min(S.createdAt || now - RANGES['24h'], sells.length ? sells[0].ts : now) - 60e3 : now - RANGES[range];
  const inR = sells.filter((t) => t.ts >= start);
  // Riwayat trade dibatasi; sisa realized yang lebih lama dihitung di titik awal supaya "All" tetap cocok.
  const older = range === 'All' ? S.realized - inR.reduce((a, t) => a + t.pnl, 0) : 0;
  let i = 0, sum = older;
  const pts = Array.from({ length: n }, (_, k) => {
    const t = start + ((now - start) * k) / (n - 1);
    while (i < inR.length && inR[i].ts <= t) sum += inR[i++].pnl;
    return k ? sum * px : 0;
  });
  if (range === 'All') pts[n - 1] = accountDiff;
  return pts;
}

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
  root.innerHTML = CSS + `
    <div class="pf-top"${S.banner ? ` style="background-image:url('${S.banner}')"` : ''}><button class="ib" data-go="#/settings">${I.hex}</button><span class="sp"></span><button class="ib" data-tab="trades">${I.clock}</button><button class="ib" data-shr>${I.share}</button><button class="ib" data-go="#/rewards">${I.gift}</button></div>
    <div class="pf-av" data-go="#/profile" role="button" aria-label="Edit profile">${S.avatar ? `<img src="${S.avatar}" alt="">` : DEFAULT_PFP}<span class="ed">${I.pen}</span></div>
    <div class="pf-n" data-go="#/profile" role="button"><h2>${esc(S.displayName || S.handle)}</h2><div class="hdl">@${esc(S.handle)}</div>${S.bio ? `<p class="pf-bio">${esc(S.bio)}</p>` : ''}</div>
    <div class="pf-f"><span><b>${S.follow.length}</b> Following</span><span><b>${(S.followers || []).length}</b> Followers</span></div>
    <div class="pf-m" id="meta"></div>
    <div class="pf-sel"><button data-assets id="chb" aria-label="View assets"></button><button data-wal aria-label="Wallets">${I.wallet}<span id="wc">1/${walletCount()}</span>${TRI}</button></div>
    <div class="big"><span id="tot" style="margin-right:auto"></span><div class="tp-rg" role="tablist" aria-label="Chart period">${Object.keys(RANGES).map((k) => `<button role="tab" data-r="${k}">${k}</button>`).join('')}</div><button class="cal" data-cal aria-label="PnL calendar">${I.cal}</button></div>
    <div id="dl" class="dl" data-pnl role="button" aria-label="PnL breakdown" style="cursor:pointer"></div>
    <div id="chart" class="pf-ch"></div>
    <div class="bp"><span class="k">Buying Power</span><div class="v"><span id="bp"></span><button class="ib" data-more aria-label="Move funds">${I.more}</button></div></div>
    <div class="tabs pft" id="tt" style="padding-top:0"><button data-t="positions">Positions</button><button data-t="trades">Trades</button><button data-t="order">Order</button><button data-t="callouts">Callouts</button></div>
    <div id="sub" class="pfsub"></div><div id="sum"></div><div id="list"></div>`;
  const $ = (s) => root.querySelector(s);
  function head() {
    const p = portfolio(), ms = myStats(), usd = p.total * SOL_USD(), inScope = assetViewHasTokens(view), chip = assetViewChip(view);
    const held = S.trades.filter((t) => t.held != null);
    const avg = held.length ? held.reduce((a, t) => a + t.held, 0) / held.length : 0;
    $('#meta').innerHTML = `<span>${I.clock}${fmtAge(avg)} avg.hold</span><span>${I.hex}${ms.trades} trades</span><span>${I.cal}joined ${new Date(S.createdAt).getFullYear()}/${String(new Date(S.createdAt).getMonth() + 1).padStart(2, '0')}</span>`;
    $('#wc').textContent = '1/' + walletCount();
    $('#chb').innerHTML = `${chip.icon}${esc(chip.name)}${TRI}`;
    $('#tot').textContent = fmtUsd(inScope ? usd : 0);
    // Selisih akun = nilai total - modal bersih (modal awal dikurangi SOL yang dikirim ke trader), jadi pengiriman bukan kerugian.
    const base = S.startBalance * SOL_USD(), d = Math.abs(usd - base) < 0.005 ? 0 : usd - base;
    const pct = base > 0 ? (d / base) * 100 : 0;
    $('#dl').innerHTML = inScope
      ? `<span style="color:${d >= 0 ? 'var(--up)' : 'var(--dn)'}">${d >= 0 ? '+' : '-'}${fmtUsd(Math.abs(d))}</span> <span class="mut" style="font-size:12px;margin-left:4px">${base > 0 ? fmtPct(pct) + ' · ' : ''}details ›</span>`
      : '<span class="mut">+$0.00</span>';
    const pts = inScope ? pnlSeries(d) : [0, 0];
    $('#chart').innerHTML = areaChart(pts);
    root.querySelectorAll('[data-r]').forEach((b) => { const on = b.dataset.r === range; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (inScope && range !== 'All') { // periode pendek: tampilkan PnL realized dalam periode itu
      const v = pts[pts.length - 1], neg = v <= -0.005;
      $('#dl').innerHTML = `<span style="color:${neg ? 'var(--dn)' : 'var(--up)'}">${neg ? '-' : '+'}${fmtUsd(Math.abs(v))}</span> <span class="mut" style="font-size:12px;margin-left:4px">realized ${range} · details ›</span>`;
    }
    $('#bp').innerHTML = amt(inScope ? S.balance : 0);
  }
  function sub() {
    const el = $('#sub');
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const swap = I.swap.replace('<svg', '<svg width="14" height="14"');
    const metric = ps !== 'open' ? `<span class="chip on">Realized</span>` : `<button class="chip on" data-sort aria-label="Switch PnL metric">${pnlMode === 'total' ? 'Total Return' : 'Unrealized'}${swap}</button>`;
    el.innerHTML = tab === 'positions' ? `<div class="chips"><button class="chip ${ps === 'open' ? 'on' : ''}" data-ps="open">Open</button><button class="chip ${ps === 'closed' ? 'on' : ''}" data-ps="closed">Closed</button>${metric}<button class="chip on" data-sortr>${sortBy}${TRI}</button><button class="ib flt ${hideSmall ? 'act' : ''}" data-hide aria-label="Hide small positions">${I.listfilter}</button></div>`
      : tab === 'trades' ? `<div class="tb"><button class="pill" data-side>${side}${TRI}</button><span class="sp"></span><button class="pf-unit" data-unit aria-label="Switch between USD and ${NATIVE[viewChain()] || 'SOL'}">${ARROWS}<span>${unit === 'usd' ? '$' : chainIcon(chainById(viewChain()), 12)}</span></button></div>` : '';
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
    // Chain selain Solana belum punya aset: tampilkan kosong.
    if (!assetViewHasTokens(view)) {
      sumEl.innerHTML = '';
      list.innerHTML = tab === 'positions' ? emptyState('No Holdings', emptyWalletIllo) : emptyState();
      return;
    }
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
      const rows = S.trades.filter((t) => side === 'All' || t.side === side.toLowerCase()).slice(0, 80);
      list.innerHTML = rows.length ? rows.map((t) => `<div class="tr-row" ${t.tokenId && tokens.get(t.tokenId) ? `data-open="${t.tokenId}"` : ''}>${avatar({ ...t, seed: hashStr(t.sym) }, 's')}<div class="tr-b"><div><b>${esc(t.sym)}</b><span class="tr-tag ${t.side === 'buy' ? 'up' : 'dn'}">${t.side === 'buy' ? 'Buy' : 'Sell'}</span><br><small>${fmtAge(Date.now() - t.ts)} ago${t.qty != null ? ' · ' + fmtNum(t.qty) : ''} &nbsp;MC ${fmtUsd(t.mc)}</small></div>
        <div class="tr-r"><b>${amt(t.sol)}</b>${t.pnl != null ? `<span class="${cls(t.pnl)}" style="font-size:13px">${t.pnl >= 0 ? '+' : '-'}${amt(Math.abs(t.pnl))}</span>` : ''}</div></div></div>`).join('') : emptyState();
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
      ${plain('Net capital', 'Modal awal dikurangi SOL yang dikirim (bukan profit)', net)}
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
  // Sheet View Assets (Total Assets, Public Wallets, semua chain): pilihan mengubah total, saldo, dan daftar posisi.
  function assetsSheet() {
    const usd = portfolio().total * SOL_USD();
    viewAssetsSheet(view, usd, (v) => { view = v; saveAssetView(v); head(); sub(); body(); });
  }
  root.addEventListener('click', (e) => {
    const r = e.target.closest('[data-r]'); if (r) { range = r.dataset.r; head(); return; }
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; sub(); body(); return; }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; sub(); body(); return; }
    const p = e.target.closest('[data-ps]'); if (p) { ps = p.dataset.ps; sub(); body(); return; }
    if (e.target.closest('[data-unit]')) { unit = unit === 'usd' ? 'native' : 'usd'; saveUnit(unit); head(); sub(); body(); return; }
    if (e.target.closest('[data-side]')) return selectSheet('Trades', ['All', 'Buy', 'Sell'], side, (v) => { side = v; sub(); body(); });
    const s = e.target.closest('[data-sell]'); if (s) { e.stopPropagation(); const rr = sell(s.dataset.sell, 100); if (!rr.ok) showToast(rr.err, 'err'); head(); body(); return; }
    const c = e.target.closest('[data-cancel]'); if (c) { cancelOrder(c.dataset.cancel); return; }
    if (e.target.closest('[data-shr]')) return shareCard();
    if (e.target.closest('[data-wal]')) return walletsSheet({ chainId: view === 'total' || view === 'public' ? 'solana' : view, onChange: () => { head(); sub(); body(); } });
    if (e.target.closest('[data-assets]')) return assetsSheet();
    if (e.target.closest('[data-pnl]')) { if (assetViewHasTokens(view)) pnlSheet(); return; }
    if (e.target.closest('[data-sort]')) { pnlMode = pnlMode === 'total' ? 'unrealized' : 'total'; saveMode(pnlMode); sub(); body(); return; }
    if (e.target.closest('[data-hide]')) { hideSmall = !hideSmall; sub(); body(); return; }
    if (e.target.closest('[data-cal]')) { location.hash = '#/performance'; return; }
    if (e.target.closest('[data-sortr]')) return selectSheet('Sort by', ['Recent', 'Gainers', 'Losers', 'Biggest'], sortBy, (v) => { sortBy = v; sub(); body(); }, ['Newest positions first', 'Highest PnL first (follows Unrealized / Total Return)', 'Lowest PnL first (follows Unrealized / Total Return)', 'Largest position value first']);
    if (e.target.closest('[data-more]')) return moveFundsSheet();
  });
  head(); sub(); body();
  return { tick: () => { head(); if (tab === 'positions' && ps === 'open') body(); }, state: () => { head(); sub(); body(); } };
}
