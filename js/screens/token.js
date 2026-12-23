// S6 Token detail (+ trade sheet, alert, info) - tata letak mengikuti referensi.
import { S, tokens, bots, callouts, price, buy, sell, posValue, placeOrder, addAlert, toggleWatch, tokenChange, save, SOL_USD, listTokens } from '../engine.js';
import { I, avatar, userAvatar, openSheet, closeSheet, selectSheet, emptyState, showToast, pixelSrc } from '../ui.js';
import { drawChart } from '../chart.js';
import { fmtUsd, fmtPrice, fmtPct, fmtSol, fmtNum, fmtAge, cls, esc, shortAddr, mulberry32, fmtTime } from '../util.js';
import { shortCA } from '../address.js';
import { tp, floating, webview, confirmTrade } from '../tradeprefs.js';

const TFS = [[1, '1s'], [5, '5s'], [30, '30s'], [60, '1m']];
const MORE = [[15, '15s'], [300, '5m']];
let tf = 5; const ind = { MA: false, EMA: true, BOLL: false, VOL: true, MACD: false, RSI: true };
let tab = 'callouts';

function holdersOf(t) {
  const r = mulberry32(t.seed + 99); const n = 20; const w = []; for (let i = 0; i < n; i++) w.push(Math.pow(0.78, i) * (0.6 + r() * 0.8));
  const sum10 = w.slice(0, 10).reduce((a, b) => a + b, 0);
  return w.map((x, i) => ({ rank: i + 1, addr: shortAddr(t.seed + i * 17), pct: i < 10 ? (x / sum10) * t.top10 : x * 0.6, tag: i === 0 ? 'LP' : i === 1 && t.devPct > 0 ? 'DEV' : '' }));
}
function postsOf(t) {
  const r = mulberry32(t.seed + 5); const out = []; const n = Math.min(4, Math.floor((Date.now() - t.born) / 20000));
  for (let i = 0; i < n; i++) {
    const b = bots[Math.floor(r() * bots.length)]; const idx = Math.max(0, t.candles.length - 1 - Math.floor(r() * Math.min(t.candles.length, 300)));
    const mc0 = t.candles[idx] ? t.candles[idx].c : t.mc; const pos = 80 + r() * 900;
    out.push({ b, mc0, pos, pnl: pos * (t.mc / mc0 - 1), age: (i + 1) * 20000 + r() * 8000, text: ['aped in, chart looks clean', 'holders growing fast', 'dev is active, sized up', 'volume waking up'][Math.floor(r() * 4)] });
  }
  return out.concat(callouts.filter((c) => c.tokenId === t.id).map((c) => ({ b: bots.find((x) => x.id === c.bot), mc0: c.mc0, pos: 150, pnl: 150 * (t.mc / c.mc0 - 1), age: Date.now() - c.ts, text: c.text })));
}

export function mount(root, { arg }) {
  const t = tokens.get(arg);
  if (!t) { root.innerHTML = `<div class="hd"><button class="ib" data-back>${I.back}</button></div>` + emptyState('This token is no longer listed'); return {}; }
  document.getElementById('view').classList.add('nonav');
  if (t.candles.length < 90) tf = 1;
  const addr = shortCA(t.ca);
  root.innerHTML = `
    <div class="th"><button class="ib" data-back>${I.back}</button>${avatar(t, 's')}
      <div class="meta"><div class="n1">${esc(t.sym.length > 6 ? t.sym.slice(0, 5) + '…' : t.sym)} <em>🪙 1% ${esc(t.name)}</em></div>
        <div class="n2"><b id="age"></b><span class="inl">${I.eye.replace('<svg', '<svg width="13" height="13"')}<span id="hld"></span></span><span title="${t.ca}">${addr}</span><span data-copy style="cursor:pointer">${I.copy.replace('<svg', '<svg width="13" height="13"')}</span></div></div>
      <button class="ib" id="star">${I.star}</button><button class="ib" id="al">${I.bell}</button><button class="ib" data-shr>${I.share}</button></div>
    <div class="mcr"><div><div class="mcl">MC ${I.swap.replace('<svg', '<svg width="14" height="14"')}</div><div class="mcv"><span id="mc"></span><small id="chg"></small></div></div>
      <div style="text-align:right"><div class="bdg" data-info><span class="b1">${I.hex}${I.x}${I.globe}${I.search}</span><span class="b2">✓✓✓✓</span></div><div class="athr">ATH <b id="ath"></b>${I.swap.replace('<svg', '<svg width="13" height="13" style="display:inline"')}</div><div class="athb"><i id="athb"></i></div></div></div>
    <div class="ss" id="ss"></div>
    <div class="tfr" id="tfr">${TFS.map(([s, l]) => `<button data-tf="${s}">${l}</button>`).join('')}<button data-more>More ${I.chevD.replace('<svg', '<svg width="11" height="11" style="display:inline"')}</button><span class="sp"></span><button class="ib" data-info>${I.trend}</button><button class="ib" data-info>${I.users}</button><button class="ib" data-ph>${I.hex}</button></div>
    <div class="cvw"><canvas class="cv" id="cv"></canvas></div>
    <div class="indr" id="indr">${['MA', 'EMA', 'BOLL'].map((k) => `<button data-ind="${k}">${k}</button>`).join('')}<i class="sep"></i>${['VOL', 'MACD', 'RSI'].map((k) => `<button data-ind="${k}">${k}</button>`).join('')}</div>
    <div class="ttabs" id="ttabs"></div>
    <div id="tc" style="min-height:260px"></div>
    <div style="height:110px"></div>
    <div class="tbar"><button class="btn buy" data-buy>Buy</button><button class="btn sell" data-sell>Sell</button>${floating() ? `<button class="ql" data-ql>${I.bolt}</button>` : ''}</div>`;
  const $ = (s) => root.querySelector(s);
  function btns() {
    root.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('on', +b.dataset.tf === tf));
    root.querySelector('[data-more]').classList.toggle('on', MORE.some(([s]) => s === tf));
    root.querySelectorAll('[data-ind]').forEach((b) => b.classList.toggle('on', !!ind[b.dataset.ind]));
    const on = S.watch.includes(t.id); $('#star').style.color = on ? 'var(--warn)' : ''; $('#star').innerHTML = on ? I.star.replace('fill="none"', 'fill="currentColor"') : I.star;
  }
  function tabs() {
    $('#ttabs').innerHTML = [['callouts', 'Callouts'], ['holders', `Holders <small>(${fmtNum(t.holders)})</small>`], ['activity', 'Activity'], ['trader', 'Trader'], ['orders', 'My Orders']].map(([k, l]) => `<button data-tt="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('');
  }
  let follOnly = false, holdOnly = true;
  function content() {
    const c = $('#tc');
    if (tab === 'callouts') {
      let ps = postsOf(t);
      if (follOnly) ps = ps.filter((p) => S.follow.includes(p.b.id));
      c.innerHTML = `<div class="hold-t"><button class="togg" data-foll><i class="sw ${follOnly ? 'on' : ''}"></i>Following (${S.follow.length})</button><span class="sp"></span><button class="pill" data-hold>${I.chevD.replace('<svg', '<svg width="14" height="14" style="transform:rotate(180deg)"')}${holdOnly ? 'Holding' : 'All'} ${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button><button class="pill sq">${I.scan}</button></div>` +
        (ps.length ? ps.map((p) => `<div class="post"><span class="tp-link" data-trader="${p.b.id}" role="link" tabindex="0" aria-label="Open profile">${userAvatar(p.b, 'round s')}</span><div class="bd"><div class="who"><div><b>${esc(p.b.handle)}</b><span>@${esc(p.b.handle.toLowerCase().replace(/\W/g, ''))}</span></div><span>${fmtAge(p.age)}</span></div><p>${esc(p.text)} <b class="pri">$${esc(t.sym)}</b></p>
          <div class="pc">${avatar(t, 'xs')}<div class="a"><b>${esc(t.sym)}</b><span>${fmtAge(Date.now() - t.born)}</span><div>MC <b>${fmtUsd(p.mc0)}</b></div></div><div class="p">Position<b>${fmtUsd(p.pos)}</b></div><div class="p">PnL<b class="${cls(p.pnl)}">${p.pnl >= 0 ? '+' : '-'}${fmtUsd(Math.abs(p.pnl))}</b></div></div>
          <div class="acts"><span>${I.heart}</span><span>${I.repeat}Callback</span></div></div></div>`).join('') : emptyState());
    } else if (tab === 'holders') {
      c.innerHTML = `<div class="listr mut" style="font-size:12.5px"><span>Holder</span><span>% · Value</span></div>` + holdersOf(t).map((h) => `<div class="listr"><div class="l"><span class="mut" style="width:22px">${h.rank}</span><span>${h.addr}</span>${h.tag ? `<span class="tag ${h.tag === 'DEV' ? 'rug' : ''}">${h.tag}</span>` : ''}</div><div style="text-align:right"><b>${h.pct.toFixed(2)}%</b><div class="mut" style="font-size:12px">${fmtUsd((h.pct / 100) * t.mc)}</div></div></div>`).join('');
    } else if (tab === 'activity') {
      c.innerHTML = `<div class="listr mut" style="font-size:12.5px"><span>Time · Maker</span><span>Type · Amount</span></div>` + (t.feed.length ? t.feed.slice(0, 30).map((f) => `<div class="listr"><div class="l"><span class="mut" style="width:34px">${fmtAge(Date.now() - f.ts)}</span><span>${f.who}</span></div><div style="text-align:right"><b class="${f.side === 'buy' ? 'up' : 'dn'}">${f.side === 'buy' ? 'Buy' : 'Sell'} ${fmtUsd(f.usd)}</b><div class="mut" style="font-size:12px">MC ${fmtUsd(f.mc)}</div></div></div>`).join('') : emptyState());
    } else if (tab === 'trader') {
      const r = mulberry32(t.seed + 3);
      c.innerHTML = `<div class="listr mut" style="font-size:12.5px"><span>Trader</span><span>Bought / Sold · PnL</span></div>` + Array.from({ length: 10 }, (_, i) => { const b = bots[Math.floor(r() * bots.length)]; const bo = 200 + r() * 5000, so = bo * (0.4 + r() * 1.5); return { b, bo, so, p: so - bo }; }).sort((a, b) => b.p - a.p).map((x, i) => `<div class="listr"><div class="l"><span class="mut" style="width:22px">${i + 1}</span>${userAvatar(x.b, 'round xs')}<span>${esc(x.b.handle)}</span></div><div style="text-align:right"><b class="${cls(x.p)}">${x.p >= 0 ? '+' : '-'}${fmtUsd(Math.abs(x.p))}</b><div class="mut" style="font-size:12px">${fmtUsd(x.bo)} / ${fmtUsd(x.so)}</div></div></div>`).join('');
    } else {
      const os = S.orders.filter((o) => o.tokenId === t.id && o.status === 'open'); const tr = S.trades.filter((x) => x.tokenId === t.id);
      c.innerHTML = (os.length ? `<div class="sec-t" style="padding:0 16px;font-size:16px">Open orders</div>` + os.map((o) => `<div class="listr"><span>${o.type === 'buy' ? 'Buy dip' : o.type === 'tp' ? 'Take profit' : 'Stop loss'}</span><span>MC ${fmtUsd(o.trigMc)}</span></div>`).join('') : '') +
        (tr.length ? `<div class="sec-t" style="padding:0 16px;font-size:16px">My trades</div>` + tr.slice(0, 20).map((x) => `<div class="listr"><span class="${x.side === 'buy' ? 'up' : 'dn'}">${x.side.toUpperCase()} · ${fmtAge(Date.now() - x.ts)}</span><span>${fmtSol(x.sol, 4)} SOL${x.pnl != null ? ` <b class="${cls(x.pnl)}">(${x.pnl >= 0 ? '+' : ''}${fmtSol(x.pnl, 4)})</b>` : ''}</span></div>`).join('') : '') || emptyState();
    }
  }
  function update() {
    const chg = tokenChange(t, Math.min(t.candles.length - 1, 3600));
    $('#age').textContent = fmtAge(Date.now() - t.born); $('#hld').textContent = fmtNum(t.holders);
    $('#mc').textContent = fmtUsd(t.mc); $('#ath').textContent = fmtUsd(t.ath);
    $('#athb').style.width = Math.min(100, (t.mc / t.ath) * 100) + '%';
    $('#chg').className = cls(chg) + ' ' + ''; $('#chg').textContent = (chg >= 0 ? '+' : '') + (Math.abs(chg) >= 1000 ? (chg / 1000).toFixed(2) + 'K' : chg.toFixed(2)) + '%';
    const di = (l, v, c = '') => `<div><small>${l}</small><b class="${c}">${v}</b></div>`;
    $('#ss').innerHTML = di('Bundler', t.bundlers.toFixed(2) + '%', t.bundlers > 8 ? 'dn' : 'up') + di('Phishing', (t.risk * 18).toFixed(2) + '%', t.risk > 0.5 ? 'dn' : 'up') + di('Holders', fmtNum(t.holders)) + di('Insiders', Math.round(t.risk * 12) + '%', t.risk > 0.6 ? 'dn' : '') + di('Snipers', t.snipers + '%', t.snipers > 6 ? 'dn' : '') + di('Dex Paid', t.risk < 0.4 ? 'Paid' : 'Unpaid', t.risk < 0.4 ? 'up' : 'warn');
    const p = S.positions[t.id];
    const avg = p && p.qty > 0 ? ((p.costSol * SOL_USD()) / p.qty) * t.supply : null;
    const wv = webview(); $('#indr').style.display = wv ? 'none' : '';
    drawChart($('#cv'), t, { tf, ind: wv ? {} : ind, avgBuyMc: avg, line: wv });
    if (tab === 'activity') content();
  }
  // ---------- sheets ----------
  const initPct = (pos) => { const v = posValue(t.id); return v > 0 ? Math.min(100, Math.max(1, Math.ceil((pos.costSol / v) * 100))) : 100; };
  function tradeSheet(side0) {
    let side = side0, mode = 'market', sel = S.preset, otype = 'tp';
    const sh = openSheet('');
    function render() {
      const pos = S.positions[t.id], p = S.presets[sel];
      sh.innerHTML = `<div class="grab"></div>
        <div class="seg acc ${side === 'sell' ? 'sell' : ''}"><button data-sd="buy" class="${side === 'buy' ? 'on' : ''}">Buy</button><button data-sd="sell" class="${side === 'sell' ? 'on' : ''}">Sell</button></div>
        <div class="chips" style="padding:0 0 8px"><button class="chip ${mode === 'market' ? 'on' : ''}" data-m="market">Market</button><button class="chip ${mode === 'limit' ? 'on' : ''}" data-m="limit">Limit</button><span class="sp"></span><span class="mut" style="font-size:13px">Balance ${fmtSol(S.balance, 4)} SOL${pos && pos.qty > 0 ? ' · ' + fmtNum(pos.qty) + ' ' + esc(t.sym) : ''}</span></div>
        ${side === 'buy' ? `<div class="qa">${S.quickBuy.map((v) => `<button data-a="${v}">${v}</button>`).join('')}</div><div class="field"><input id="amt" type="number" inputmode="decimal" step="0.01" min="0" value="${S.quick}"><span>SOL</span></div>` : `<div class="qa">${[25, 50, 75, 100].map((v) => `<button data-a="${v}">${v}%</button>`).join('')}${tp().sellInits && pos && pos.qty > 0 ? `<button data-a="${initPct(pos)}">Init</button>` : ''}</div><div class="field"><input id="amt" type="number" inputmode="decimal" min="1" max="100" value="100"><span>%</span></div>`}
        ${mode === 'limit' ? `<div class="lbl">${side === 'buy' ? 'Buy when market cap falls to' : 'Trigger market cap'}</div><div class="field"><input id="trig" type="number" value="${Math.round(t.mc * (side === 'buy' ? 0.8 : 1.5))}"><span>MC $</span></div>${side === 'sell' ? `<div class="seg"><button data-ot="tp" class="${otype === 'tp' ? 'on' : ''}">Take profit</button><button data-ot="sl" class="${otype === 'sl' ? 'on' : ''}">Stop loss</button></div>` : ''}` : ''}
        <div class="qa">${S.presets.map((q, i) => `<button data-p="${i}" class="${i === sel ? 'on' : ''}">P${i + 1}</button>`).join('')}</div>
        <div class="mut" style="font-size:12.5px;margin-bottom:12px">Slippage ${side === 'buy' ? p.slip : p.sellSlip ?? p.slip}% · Fee ${p.fee} SOL · Tip ${p.tip} SOL · Anti-MEV ${p.mev}</div>
        <button class="btn ${side === 'buy' ? 'buy' : 'sell'}" id="go">${mode === 'limit' ? 'Place order' : (side === 'buy' ? 'Buy ' : 'Sell ') + esc(t.sym)}</button><div id="err" class="dn" style="margin-top:10px;font-size:13px"></div>`;
    }
    sh.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (a) { sh.querySelector('#amt').value = a.dataset.a; return; }
      const sd = e.target.closest('[data-sd]'); if (sd) { side = sd.dataset.sd; render(); return; }
      const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; render(); return; }
      const pp = e.target.closest('[data-p]'); if (pp) { sel = +pp.dataset.p; S.preset = sel; save(); render(); return; }
      const o = e.target.closest('[data-ot]'); if (o) { otype = o.dataset.ot; render(); return; }
      if (e.target.closest('#go')) {
        const v = parseFloat(sh.querySelector('#amt').value), err = sh.querySelector('#err');
        if (mode === 'limit') {
          const trig = parseFloat(sh.querySelector('#trig').value);
          if (!(trig > 0) || !(v > 0)) { err.textContent = 'Enter valid values'; return; }
          placeOrder(side === 'buy' ? { tokenId: t.id, sym: t.sym, type: 'buy', trigMc: trig, sol: v } : { tokenId: t.id, sym: t.sym, type: otype, trigMc: trig, pct: v });
          closeSheet(); return;
        }
        const run = () => { const r = side === 'buy' ? buy(t.id, v, sel) : sell(t.id, v, sel); if (!r.ok) { err.textContent = r.err; return; } closeSheet(); update(); };
        if (!(v > 0)) { err.textContent = 'Enter an amount'; return; }
        confirmTrade({ side, sym: esc(t.sym), amount: side === 'buy' ? v + ' SOL' : v + '%' }, run);
      }
    });
    render();
  }
  function alertSheet() {
    const rules = [['mc_up', 'Market cap rises to'], ['mc_down', 'Market cap falls to'], ['price_up', 'Price rises to'], ['price_down', 'Price falls to']];
    let rule = 'mc_up';
    const sh = openSheet(`<div class="sh-t">Price alert · ${esc(t.sym)}</div>${rules.map(([k, l]) => `<div class="opt ${k === rule ? 'on' : ''}" data-r="${k}"><span>${l}</span><i class="radio"></i></div>`).join('')}
      <div class="field"><input id="tv" type="number" value="${Math.round(t.mc * 1.5)}"><span id="tu">MC $</span></div><button class="btn w" id="go">Add alert</button>`);
    sh.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]');
      if (r) { rule = r.dataset.r; sh.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', x === r)); sh.querySelector('#tv').value = rule.startsWith('mc') ? Math.round(t.mc * (rule.endsWith('up') ? 1.5 : 0.7)) : +(price(t) * (rule.endsWith('up') ? 1.5 : 0.7)).toPrecision(3); sh.querySelector('#tu').textContent = rule.startsWith('mc') ? 'MC $' : 'Price $'; }
    });
    sh.querySelector('#go').onclick = () => { const v = parseFloat(sh.querySelector('#tv').value); if (v > 0) { addAlert({ tokenId: t.id, sym: t.sym, rule, target: v }); closeSheet(); } };
  }
  function infoSheet(tabK = 'data') {
    let tb = tabK, win = 1;
    const sh = openSheet('');
    const ch = (s) => tokenChange(t, Math.min(t.candles.length - 1, s));
    function render() {
      const tot = Math.max(1, t.buys + t.sells), bu = (t.vol * t.buys) / tot, se = t.vol - bu;
      const wins = [['1m', 60], ['5m', 300], ['1h', 3600], ['24h', 86400]];
      const head = `<div class="tabs sm line" style="padding:0;margin:0 -16px 6px;gap:0;justify-content:space-around">${[['token', 'Token'], ['social', 'Social Media'], ['data', 'Data']].map(([k, l]) => `<button data-tb="${k}" class="${tb === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      let body = '';
      if (tb === 'data') {
        body = `<div class="sec-t">Recent Transaction</div><div class="grid4 sel">${wins.map(([l, s], i) => { const v = ch(s); return `<div data-w="${i}" class="${i === win ? 'on' : ''}"><small>${l}</small><b class="${cls(v)}">${fmtPct(v)}</b></div>`; }).join('')}</div>
          <div class="grid4"><div><small>Vol</small><b>${fmtUsd(t.vol)}</b></div><div><small>Buy</small><b class="up">${t.buys}/${fmtUsd(bu)}</b></div><div><small>Sell</small><b class="dn">${t.sells}/${fmtUsd(se)}</b></div><div><small>Net Buy</small><b class="${cls(bu - se)}">${bu - se >= 0 ? '' : '-'}${fmtUsd(Math.abs(bu - se))}</b></div></div>
          <div class="sec-t">Basic Data</div><div class="grid4"><div><small>Total Fees</small><b>≡ ${(t.vol * 0.01 / SOL_USD()).toFixed(2)}</b></div><div><small>Liq</small><b>${fmtUsd(t.mc * 0.2)}</b></div><div><small>24h Volume</small><b>${fmtUsd(t.vol)}</b></div><div><small>Holders</small><b>${fmtNum(t.holders)}</b></div></div>
          <div class="sec-t">Token Audit</div><div class="warnb"><span>⚠</span><span>New tokens may not be accurately detected and could contain malicious methods. Trade cautiously.</span></div>
          <div class="grid4"><div><small>NoMint</small><b class="${t.noMint ? 'up' : 'dn'}">${t.noMint ? '✓ Yes' : '✕ No'}</b></div><div><small>Blacklist</small><b class="${t.blacklist ? 'dn' : 'up'}">${t.blacklist ? '✕ Yes' : '✓ No'}</b></div><div><small>Burnt</small><b class="${t.burnt ? 'up' : 'dn'}">${t.burnt ? '✓ Yes' : '✕ No'}</b></div><div><small>Top 10</small><b class="${t.top10 > 35 ? 'dn' : 'up'}">${t.top10 > 35 ? '✕' : '✓'} ${t.top10}%</b></div></div>`;
      } else if (tb === 'token') {
        const same = listTokens((x) => x.sym === t.sym || x.name.split(' ')[0] === t.name.split(' ')[0]).slice(0, 4);
        body = `<div class="sec-t">Creator rewards</div><div class="card" style="margin:0"><div class="kvr"><span>Creator fee on every trade</span><b>1%</b></div><div class="kvr"><span>Dev holding</span><b class="${t.devPct > 10 ? 'dn' : ''}">${t.devPct}%</b></div><div class="kvr"><span>Launchpad</span><b>${esc(t.launchpad)}</b></div><div class="kvr"><span>Created</span><b>${fmtTime(t.born)}</b></div></div>
          <div class="sec-t">Same Name Tokens</div><div class="card" style="margin:0">${same.map((x) => `<div class="pc" style="background:none;padding:8px 0" data-open="${x.id}">${avatar(x, 'xs')}<div class="a"><b>${esc(x.sym)}</b><span>${esc(x.name)}</span><div>Last TX <b class="up">${fmtTime(Date.now())}</b></div></div><div class="p" style="text-align:right">MC<b style="color:var(--blue)">${fmtUsd(x.mc)}</b></div></div>`).join('')}</div>`;
      } else {
        const r = mulberry32(t.seed + 8);
        body = `<div class="card" style="margin:12px 0"><div class="kvr"><span>Connection</span><b>${Math.floor(r() * 60)}</b></div><div class="kvr"><span>Del Tweet</span><b>${Math.floor(r() * 4)}</b></div><div class="kvr"><span>Rename</span><b>${Math.floor(r() * 8)}</b></div><button class="btn" data-na style="margin-top:8px">${I.x.replace('<svg', '<svg width="20" height="20"')} View on X</button></div>
          <button class="pill" data-na style="height:46px;padding:0 18px">${I.globe.replace('<svg', '<svg width="20" height="20"')} Website</button><div class="sec-t">Search on X</div><div style="display:flex;gap:10px"><button class="pill" data-na style="height:46px;padding:0 18px">${I.search.replace('<svg', '<svg width="20" height="20"')} Name</button><button class="pill" data-na style="height:46px;padding:0 18px">${I.search.replace('<svg', '<svg width="20" height="20"')} Contract</button></div>
          <div class="sec-t">Basic Information</div><button class="pill" data-na style="height:46px;padding:0 18px">${I.sol.replace('<svg', '<svg width="18" height="18"')} Explorer</button>`;
      }
      sh.innerHTML = `<div class="grab"></div>${head}${body}`;
    }
    sh.addEventListener('click', (e) => {
      const k = e.target.closest('[data-tb]'); if (k) { tb = k.dataset.tb; render(); return; }
      const w = e.target.closest('[data-w]'); if (w) { win = +w.dataset.w; render(); return; }
      if (e.target.closest('[data-na]')) { showToast('Not available in the simulation'); return; }
      const o = e.target.closest('[data-open]'); if (o) { closeSheet(); location.hash = '#/token/' + o.dataset.open; }
    });
    render();
  }
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-tf]'); if (f) { tf = +f.dataset.tf; btns(); update(); return; }
    if (e.target.closest('[data-more]')) return selectSheet('Timeframe', MORE.map((m) => m[1]), (MORE.find((m) => m[0] === tf) || [0, ''])[1], (v) => { tf = MORE.find((m) => m[1] === v)[0]; btns(); update(); });
    const i = e.target.closest('[data-ind]'); if (i) { ind[i.dataset.ind] = !ind[i.dataset.ind]; btns(); update(); return; }
    const tt = e.target.closest('[data-tt]'); if (tt) { tab = tt.dataset.tt; tabs(); content(); return; }
    if (e.target.closest('[data-foll]')) { follOnly = !follOnly; content(); return; }
    if (e.target.closest('[data-hold]')) { holdOnly = !holdOnly; content(); return; }
    if (e.target.closest('[data-buy]')) return tradeSheet('buy');
    if (e.target.closest('[data-sell]')) return tradeSheet('sell');
    if (e.target.closest('[data-ql]')) { confirmTrade({ side: 'buy', sym: esc(t.sym), amount: S.quick + ' SOL' }, () => { const r = buy(t.id, S.quick); if (!r.ok) showToast(r.err, 'err'); else update(); }); return; }
    if (e.target.closest('[data-info]')) return infoSheet('data');
    if (e.target.closest('[data-ph]')) return import('../sheets.js').then((m) => m.presetSheet());
    if (e.target.closest('[data-copy]')) { try { navigator.clipboard.writeText(t.ca); } catch (er) { /* abaikan */ } showToast('CA copied'); return; }
    if (e.target.closest('[data-shr]')) { try { navigator.clipboard.writeText(location.href); } catch (er) { /* abaikan */ } showToast('Link copied'); return; }
    if (e.target.closest('#star')) { toggleWatch(t.id); btns(); return; }
    if (e.target.closest('#al')) alertSheet();
  });
  btns(); tabs(); content(); update();
  const onResize = () => update(); window.addEventListener('resize', onResize);
  return { tick: update, state: () => { btns(); content(); }, destroy: () => { window.removeEventListener('resize', onResize); document.getElementById('view').classList.remove('nonav'); } };
}
