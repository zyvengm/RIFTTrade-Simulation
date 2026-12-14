// S6 Token detail + S7 trade sheet + S8 price alert.
import { S, tokens, price, buy, sell, posValue, placeOrder, addAlert, toggleWatch, tokenChange, save, SOL_USD } from '../engine.js';
import { I, avatar, openSheet, closeSheet, emptyState } from '../ui.js';
import { drawChart } from '../chart.js';
import { fmtUsd, fmtPrice, fmtPct, fmtSol, fmtNum, fmtAge, cls, esc } from '../util.js';

const TFS = [[1, '1s'], [5, '5s'], [15, '15s'], [30, '30s'], [60, '1m']];
let tf = 5; const ind = { MA: true, EMA: false, BOLL: false, RSI: false };

export function mount(root, { arg }) {
  const t = tokens.get(arg);
  if (!t) { root.innerHTML = `<div class="top"><button class="ico" data-back>${I.back}</button><h1>Token</h1></div>` + emptyState('This token is no longer listed'); return {}; }
  if (t.candles.length < 60) tf = 1;
  root.innerHTML = `
    <div class="top"><button class="ico" data-back>${I.back}</button>${avatar(t, 'sm')}
      <div class="grow"><div class="nm">${esc(t.sym)} <small>${esc(t.name)}</small></div><div class="sub" style="margin:0">${esc(t.launchpad)}.fun · ${t.creator === 'you' ? 'Created by you' : 'by ' + 'dev'}</div></div>
      <button class="ico" id="star"></button><button class="ico" id="al">${I.bell}</button></div>
    <div class="hdr" style="padding-bottom:0"><div><div class="sub" style="margin:0">MC</div><div class="big" id="mc" style="padding:0"></div></div>
      <div class="right grow"><div class="sub" style="justify-content:flex-end;margin:0">ATH <b id="ath"></b></div><div id="chg" class="mcv"></div></div></div>
    <div class="stats" id="st"></div>
    <div class="tf" id="tf">${TFS.map(([s, l]) => `<button data-tf="${s}">${l}</button>`).join('')}<span style="flex:1"></span>${Object.keys(ind).map((k) => `<button data-ind="${k}">${k}</button>`).join('')}</div>
    <canvas class="cv" id="cv"></canvas>
    <div id="pos"></div>
    <div class="sec"><h4>Token Audit</h4><div id="audit"></div></div>
    <div class="sec"><h4>Recent Transactions</h4><div id="feed"></div></div>
    <div class="disc">RIFT is a simulation game. All balances are virtual and prices are generated.</div>
    <div style="height:70px"></div>
    <div class="tradebar"><button class="btn buy" data-buy>Buy</button><button class="btn sell" data-sell>Sell</button></div>`;
  const $ = (s) => root.querySelector(s);
  function btns() {
    root.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('on', +b.dataset.tf === tf));
    root.querySelectorAll('[data-ind]').forEach((b) => b.classList.toggle('on', !!ind[b.dataset.ind]));
    const on = S.watch.includes(t.id); $('#star').textContent = on ? '★' : '☆'; $('#star').style.color = on ? 'var(--warn)' : '';
  }
  function audit() {
    const row = (k, v, bad) => `<div class="kv"><span>${k}</span><span class="${bad ? 'dn' : 'up'}">${v}</span></div>`;
    $('#audit').innerHTML = row('Mint renounced', t.noMint ? 'Yes' : 'No', !t.noMint) + row('Blacklist', t.blacklist ? 'Yes' : 'No', t.blacklist) + row('LP burnt', t.burnt ? 'Yes' : 'No', !t.burnt) +
      row('Dev holding', t.devPct + '%', t.devPct > 10) + row('Top 10 holders', t.top10 + '%', t.top10 > 35) + row('Bundlers', t.bundlers + '%', t.bundlers > 8) + row('Snipers', t.snipers, t.snipers > 6) + row('Buy / Sell tax', t.tax + '%', t.tax > 0);
  }
  function update() {
    const chg = tokenChange(t, 60);
    $('#mc').innerHTML = fmtUsd(t.mc); $('#ath').textContent = fmtUsd(t.ath);
    $('#chg').className = 'mcv ' + cls(chg); $('#chg').textContent = fmtPct(chg) + ' (1m)';
    $('#st').innerHTML = [['Price', fmtPrice(price(t))], ['Vol', fmtUsd(t.vol)], ['Holders', fmtNum(t.holders)], ['Txs', fmtNum(t.txs)]].map(([a, b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('');
    const p = S.positions[t.id];
    if (p && p.qty > 0) {
      const v = posValue(t.id), pnl = v - p.costSol;
      $('#pos').innerHTML = `<div class="card"><div class="kv"><span>Your position</span><b>${fmtNum(p.qty)} ${esc(t.sym)}</b></div><div class="kv"><span>Value</span><span>${fmtSol(v, 4)} SOL</span></div>
        <div class="kv"><span>Unrealized PnL</span><b class="${cls(pnl)}">${pnl >= 0 ? '+' : ''}${fmtSol(pnl, 4)} SOL (${fmtPct((pnl / p.costSol) * 100)})</b></div></div>`;
    } else $('#pos').innerHTML = '';
    const avg = p && p.qty > 0 ? (p.costSol * SOL_USD() / p.qty) * t.supply : null;
    drawChart($('#cv'), t, { tf, ind, avgBuyMc: avg });
    $('#feed').innerHTML = t.feed.slice(0, 14).map((f) => `<div class="kv"><span>${fmtAge(Date.now() - f.ts)} · ${f.who}</span><span class="${f.side === 'buy' ? 'up' : 'dn'}">${f.side === 'buy' ? 'Buy' : 'Sell'} ${fmtUsd(f.usd)}</span></div>`).join('');
  }
  function presetChips(sel) {
    return `<div class="qa" id="pr">${S.presets.map((p, i) => `<button data-p="${i}" class="${i === sel ? 'on' : ''}">P${i + 1}<br><small class="mut">${p.slip}% · ${p.tip}</small></button>`).join('')}</div>`;
  }
  function tradeSheet(side) {
    let mode = 'market', sel = S.preset;
    const pos = S.positions[t.id];
    const sh = openSheet('');
    function render() {
      const p = S.presets[sel];
      sh.innerHTML = `<div class="grab"></div><div class="tabs" style="padding:0 0 4px"><button data-m="market" class="${mode === 'market' ? 'on' : ''}">${side === 'buy' ? 'Buy' : 'Sell'} Market</button><button data-m="limit" class="${mode === 'limit' ? 'on' : ''}">Limit</button></div>
        <div class="sub">Balance ${fmtSol(S.balance, 4)} SOL${pos && pos.qty > 0 ? ' · Holding ' + fmtNum(pos.qty) + ' ' + esc(t.sym) : ''}</div>
        ${side === 'buy' ? `<div class="qa">${S.quickBuy.map((v) => `<button data-a="${v}">${v}</button>`).join('')}</div><div class="field"><input id="amt" type="number" step="0.01" min="0" placeholder="Amount" value="${S.quick}"><span>SOL</span></div>`
          : `<div class="qa">${[25, 50, 75, 100].map((v) => `<button data-a="${v}">${v}%</button>`).join('')}</div><div class="field"><input id="amt" type="number" min="1" max="100" value="100"><span>%</span></div>`}
        ${mode === 'limit' ? `<div class="lbl">${side === 'buy' ? 'Buy when MC falls to ($)' : 'Trigger MC ($) — take profit above / stop loss below'}</div><div class="field"><input id="trig" type="number" value="${Math.round(t.mc * (side === 'buy' ? 0.8 : 1.5))}"><span>MC</span></div>
          ${side === 'sell' ? `<div class="qa"><button data-ot="tp" class="on">Take profit</button><button data-ot="sl">Stop loss</button></div>` : ''}` : ''}
        ${presetChips(sel)}<div class="sub">Slippage ${p.slip}% · Priority ${p.fee} · Tip ${p.tip} SOL · Anti-MEV ${p.mev}</div>
        <button class="btn ${side === 'buy' ? 'buy' : 'sell'} block" id="go" style="margin-top:12px">${mode === 'limit' ? 'Place order' : side === 'buy' ? 'Buy ' + esc(t.sym) : 'Sell ' + esc(t.sym)}</button><div id="err" class="dn" style="margin-top:8px;font-size:12px"></div>`;
      sh.querySelector('#go').onclick = go;
    }
    let otype = 'tp';
    function go() {
      const v = parseFloat(sh.querySelector('#amt').value);
      const err = sh.querySelector('#err');
      if (mode === 'limit') {
        const trig = parseFloat(sh.querySelector('#trig').value);
        if (!(trig > 0) || !(v > 0)) { err.textContent = 'Enter valid values'; return; }
        placeOrder(side === 'buy' ? { tokenId: t.id, sym: t.sym, type: 'buy', trigMc: trig, sol: v } : { tokenId: t.id, sym: t.sym, type: otype, trigMc: trig, pct: v });
        closeSheet(); return;
      }
      const r = side === 'buy' ? buy(t.id, v, sel) : sell(t.id, v, sel);
      if (!r.ok) { err.textContent = r.err; return; }
      closeSheet(); update();
    }
    sh.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (a) { sh.querySelector('#amt').value = a.dataset.a; return; }
      const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; render(); return; }
      const p = e.target.closest('[data-p]'); if (p) { sel = +p.dataset.p; S.preset = sel; save(); render(); return; }
      const o = e.target.closest('[data-ot]'); if (o) { otype = o.dataset.ot; sh.querySelectorAll('[data-ot]').forEach((b) => b.classList.toggle('on', b === o)); }
    });
    render();
  }
  function alertSheet() {
    const rules = [['mc_up', 'Market cap rises to'], ['mc_down', 'Market cap falls to'], ['price_up', 'Price increased to'], ['price_down', 'Price dropped to']];
    let rule = 'mc_up';
    const sh = openSheet(`<h3>Price alert · ${esc(t.sym)}</h3>${rules.map(([k, l]) => `<div class="opt ${k === rule ? 'on' : ''}" data-r="${k}"><span>${l}</span><i class="radio"></i></div>`).join('')}
      <div class="field"><input id="tv" type="number" value="${Math.round(t.mc * 1.5)}"><span id="tu">$ MC</span></div><button class="btn pri block" id="go">Add alert</button>`);
    sh.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]');
      if (r) { rule = r.dataset.r; sh.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', x === r)); sh.querySelector('#tv').value = rule.startsWith('mc') ? Math.round(t.mc * (rule.endsWith('up') ? 1.5 : 0.7)) : +(price(t) * (rule.endsWith('up') ? 1.5 : 0.7)).toPrecision(3); sh.querySelector('#tu').textContent = rule.startsWith('mc') ? '$ MC' : '$ price'; }
    });
    sh.querySelector('#go').onclick = () => { const v = parseFloat(sh.querySelector('#tv').value); if (v > 0) { addAlert({ tokenId: t.id, sym: t.sym, rule, target: v }); closeSheet(); } };
  }
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-tf]'); if (f) { tf = +f.dataset.tf; btns(); update(); return; }
    const i = e.target.closest('[data-ind]'); if (i) { ind[i.dataset.ind] = !ind[i.dataset.ind]; btns(); update(); return; }
    if (e.target.closest('[data-buy]')) return tradeSheet('buy');
    if (e.target.closest('[data-sell]')) return tradeSheet('sell');
    if (e.target.closest('#star')) { toggleWatch(t.id); btns(); return; }
    if (e.target.closest('#al')) alertSheet();
  });
  btns(); audit(); update();
  const onResize = () => update(); window.addEventListener('resize', onResize);
  return { tick: update, state: btns, destroy: () => window.removeEventListener('resize', onResize) };
}
