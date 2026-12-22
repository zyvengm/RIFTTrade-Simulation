// Tab Order dan Callouts di Portfolio.
import { S, tokens, cancelOrder } from '../engine.js';
import { I, DEFAULT_PFP, avatar, emptyState, openSheet, closeSheet, hashStr } from '../ui.js';
import { fmtUsd, fmtAge, esc } from '../util.js';

let kind = 'limit', period = 'Weekly';
const liked = new Set();
const DAYS = { Weekly: 7, Monthly: 30 };
const TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';

export const TABS_CSS = `<style>
.od-bar{display:flex;align-items:center;gap:10px;padding:12px 16px}
.od-all{margin-left:auto;display:inline-flex;align-items:center;gap:6px;background:none;border:0;color:var(--mut);font:inherit;cursor:pointer}
.od-all:disabled{opacity:.5}
.cl-card{margin:12px 16px 4px;padding:16px;border-radius:14px;background:linear-gradient(135deg,#2a0a2e,#160a22 60%,#08122a);color:#fff}
.cl-top,.cl-bot{display:flex;justify-content:space-between;align-items:center}
.cl-bot{align-items:flex-end;margin-top:18px}
.cl-seg{display:inline-flex;padding:3px;border-radius:20px;background:rgba(255,255,255,.08)}
.cl-seg button{border:0;border-radius:17px;padding:7px 16px;background:none;color:#aaa;font:inherit;font-size:13px;cursor:pointer}
.cl-seg button.on{background:#000;color:#fff}
.cl-k{color:#999;font-size:13px}
.cl-x{font-size:34px;font-weight:800;margin-top:4px}
.cl-st{display:flex;gap:26px;text-align:right}
.cl-st b{display:block;font-size:16px}
.cl-me{width:40px;height:40px;flex:none;border-radius:50%;overflow:hidden}
.cl-me img,.cl-me svg{width:100%;height:100%;object-fit:cover}
.cl-tag{margin-left:8px;padding:2px 8px;border-radius:5px;background:#222;color:#bbb;font-size:12px}
</style>`;

const openOrders = () => S.orders.filter((o) => o.status === 'open' && (kind === 'limit' ? o.type === 'buy' : o.type !== 'buy'));
export function orderBar() {
  const chip = (k, label) => `<button class="chip ${kind === k ? 'on' : ''}" data-ok="${k}">${label}</button>`;
  return `<div class="od-bar">${chip('limit', 'Limit')}${chip('adv', 'Advanced')}<button class="od-all" data-cancelall ${openOrders().length ? '' : 'disabled'}>${TRASH}Cancel All</button></div>`;
}
// Limit = order beli. Advanced = take profit, stop loss, dan price alert.
export function orderList() {
  const rows = openOrders().map((o) => `<div class="pos-row"><div class="m"><b>${esc(o.sym)} <span class="tag">${o.type === 'buy' ? 'Buy dip' : o.type === 'tp' ? 'Take profit' : 'Stop loss'}</span></b><div>Trigger MC ${fmtUsd(o.trigMc)} · ${o.type === 'buy' ? o.sol + ' SOL' : o.pct + '%'}</div></div><button class="btn sm" data-cancel="${o.id}">Cancel</button></div>`).join('');
  const alerts = kind === 'adv' ? S.alerts.map((a) => `<div class="pos-row"><div class="m"><b>${esc(a.sym)} <span class="tag">${a.rule.replace('_', ' ')}</span></b><div>Target ${a.rule.startsWith('mc') ? fmtUsd(a.target) : '$' + a.target} ${a.fired ? '· fired' : ''}</div></div></div>`).join('') : '';
  return rows + alerts || emptyState();
}

// Call = pembelian pertama tiap token. Multiple = MC sekarang dibanding MC saat dibeli.
function calls() {
  const first = new Map();
  for (let i = S.trades.length - 1; i >= 0; i--) {
    const t = S.trades[i];
    if (t.side === 'buy' && !first.has(t.tokenId)) first.set(t.tokenId, t);
  }
  return [...first.values()].reverse();
}
export function calloutsView() {
  const all = calls(), since = Date.now() - DAYS[period] * 864e5;
  const recent = all.filter((c) => c.ts >= since);
  const xs = recent.filter((c) => tokens.get(c.tokenId) && c.mc > 0).map((c) => tokens.get(c.tokenId).mc / c.mc);
  const fx = (v) => (v ? v.toFixed(v >= 10 ? 0 : 1) : '0') + 'x';
  const best = xs.length ? Math.max(...xs) : 0, avg = xs.length ? xs.reduce((a, v) => a + v, 0) / xs.length : 0;
  const hit = xs.length ? Math.round((xs.filter((v) => v >= 2).length / xs.length) * 100) : 0;
  const me = S.avatar ? `<img src="${S.avatar}" alt="">` : DEFAULT_PFP;
  const card = `<div class="cl-card"><div class="cl-top"><div class="cl-seg">${Object.keys(DAYS).map((k) => `<button class="${k === period ? 'on' : ''}" data-per="${k}">${k}</button>`).join('')}</div><span>${recent.length} Calls</span></div>
    <div class="cl-bot"><div><div class="cl-k">BEST MULTIPLE</div><div class="cl-x">${fx(best)}</div></div><div class="cl-st"><div><b>${fx(avg)}</b><span class="cl-k">Avg</span></div><div><b>${hit}%</b><span class="cl-k">Hit 2x+</span></div></div></div></div>`;
  return card + (all.length ? all.slice(0, 30).map((c) => {
    const t = tokens.get(c.tokenId), p = S.positions[c.tokenId], on = liked.has(c.tokenId);
    return `<div class="post co" ${t ? `data-open="${c.tokenId}"` : ''}><span class="cl-me">${me}</span><div class="bd"><div class="who"><div><b>${esc(S.displayName || S.handle)}</b><span>@${esc(S.handle)}</span><span class="cl-tag">${p && p.qty > 0 ? 'Holding' : 'Sell All'}</span></div><span>${fmtAge(Date.now() - c.ts)}</span></div>
      <div class="co-card" style="margin-top:10px">${avatar({ ...c, seed: t ? t.seed : hashStr(c.sym) })}<div class="co-name"><div><b>${esc(c.sym)}</b><span>${fmtAge(Date.now() - (t ? t.born : c.ts))}</span></div><div class="co-mc">MC <b>${fmtUsd(t ? t.mc : c.mc)}</b></div></div></div>
      <div class="co-acts"><button type="button" class="co-like ${on ? 'on' : ''}" data-like="${c.tokenId}" aria-label="Like" aria-pressed="${on}">${on ? `${I.heart.replace('fill="none"', 'fill="currentColor"')}<span>1</span><span class="co-me">${me}</span>` : I.heart}</button><span class="co-back">${I.repeat}Callback</span></div></div></div>`;
  }).join('') : emptyState());
}

// Mengembalikan true bila klik sudah ditangani di sini.
export function tabsClick(e, redraw) {
  const like = e.target.closest('[data-like]');
  if (like) { const id = like.dataset.like; liked.has(id) ? liked.delete(id) : liked.add(id); e.stopPropagation(); redraw(); return true; }
  const k = e.target.closest('[data-ok]'); if (k) { kind = k.dataset.ok; redraw(); return true; }
  const p = e.target.closest('[data-per]'); if (p) { period = p.dataset.per; redraw(); return true; }
  const c = e.target.closest('[data-cancel]'); if (c) { cancelOrder(c.dataset.cancel); redraw(); return true; }
  if (e.target.closest('[data-cancelall]')) {
    const list = openOrders();
    if (list.length) openSheet(`<div class="sh-t">Cancel ${list.length} order(s)?</div><div class="row2"><button class="btn w" id="ca">Cancel All</button></div>`, (sh) => {
      sh.querySelector('#ca').onclick = () => { list.forEach((o) => cancelOrder(o.id)); closeSheet(); redraw(); };
    });
    return true;
  }
  return false;
}
