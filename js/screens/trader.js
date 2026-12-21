// Profil publik trader simulasi (#/trader/<id>): dibuka dengan mengetuk foto profil trader.
import { S, SOL_USD, callouts, tokens, toggleFollow, toggleCopy } from '../engine.js';
import { I, pixelSrc, avatar, openSheet, closeSheet, selectSheet, showToast, emptyState } from '../ui.js';
import { CLANS, RANGES, board } from '../leaders.js';
import { profileData, series } from '../traderdata.js';
import { esc, hashStr, fmtNum, fmtUsd, fmtAge, fmtTime } from '../util.js';

let lastId = '';
let tab = 'positions', side = 'open', metric = 'unrealized', range = '24h';
const sorts = { open: 'Value', closed: 'Return' };

const money = (v, sign = false) => (v <= -0.005 ? '-' : sign && v >= 0.005 ? '+' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctTxt = (p) => (p >= 0.005 ? '+' : '') + p.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%';
const sgn = (v) => (v >= 0.005 ? 'up' : v <= -0.005 ? 'dn' : 'mut');
const hold = (ms) => { const m = Math.round(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
const icon = (svg, s) => svg.replace('<svg', `<svg width="${s}" height="${s}"`);

// Warna lencana launchpad (simbol buatan sendiri).
const PAD = {
  Pump: ['#7ef0a8', '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)" fill="#7ef0a8"/><path d="M14.800 3.600a4 4 0 015.600 5.600L16 13.700 10.300 8z" fill="#e8e8e8"/>'],
  Moonshot: ['#e4ff3b', '<path d="M21 3L3 11l8 2 2 8z" fill="#e4ff3b"/>'],
  Bonk: ['#ff8a3d', '<path d="M5 19L17 5M10 21L21 9M3 13l8-9" stroke="#ff8a3d" stroke-width="2.600" stroke-linecap="round"/>'],
  Boop: ['#ff7ac8', '<circle cx="12" cy="12" r="6" fill="#ff7ac8"/>'],
  Believe: ['#5ee6c4', '<path d="M12 3l9 9-9 9-9-9z" fill="#5ee6c4"/>'],
  Mayhem: ['#ff5d5d', '<path d="M13 2L5 14h6l-1 8 9-13h-6z" fill="#ff5d5d"/>'],
  Bags: ['#8ee04a', '<path d="M6 9h12l1.500 11h-15zM9 9V7a3 3 0 016 0v2" fill="#8ee04a"/>'],
  Studio: ['#4d8dff', '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z" fill="none" stroke="#4d8dff" stroke-width="2.400"/>'],
};
function tokIcon(t) {
  const [c, g] = PAD[t.pad] || PAD.Studio;
  return `<span class="tp-ti"><img class="tp-px" src="${pixelSrc(t.seed, t.hue)}" alt=""><span class="tp-bd" style="--c:${c}" title="Solana · ${esc(t.pad || '')}"><img src="assets/chains/solana.png" alt=""><svg viewBox="0 0 24 24" aria-hidden="true">${g}</svg></span></span>`;
}

const DECO = '<svg class="tp-deco" viewBox="0 0 200 90" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-dasharray="0 8" aria-hidden="true"><path d="M2 88V66H18V52H46V66H62V8H90V2H118V20H134V30H150V2H180V14H196V70"/></svg>';
const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.500M8 7.200l4-3.700 4 3.700"/><path d="M5 12v6.500A2.500 2.500 0 007.500 21h9a2.500 2.500 0 002.500-2.500V12"/></svg>';
const SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4L3 11.500l5.500 2L11 20l3-4.500 4.500 3z"/><path d="M8.500 13.500L17 8"/></svg>';
const CHEV_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';

// Grafik garis selebar layar dengan isian titik-titik.
function chart(pts) {
  const W = 390, H = 150, lo = Math.min(...pts), hi = Math.max(...pts), k = hi - lo || 1;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * (W - 14), H - 10 - ((v - lo) / k) * (H - 24)]);
  const line = xy.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('');
  const [ex, ey] = xy[xy.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="PnL chart"><defs><pattern id="tpdot" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="var(--up)" opacity=".38"/></pattern></defs>
    <path d="${line}L${ex.toFixed(1)} ${H}L0 ${H}Z" fill="url(#tpdot)"/><path d="${line}" fill="none" stroke="var(--up)" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="8" fill="var(--up)" opacity=".18"/><circle cx="${ex}" cy="${ey}" r="4.500" fill="var(--up)"/></svg>`;
}

export function mount(root, { arg } = {}) {
  let d = arg && profileData(arg);
  if (!d) { location.replace('#/traders'); return {}; }
  const id = arg, p = d.p;
  if (id !== lastId) { lastId = id; tab = 'positions'; side = 'open'; metric = 'unrealized'; range = '24h'; sorts.open = 'Value'; }
  const src = pixelSrc(hashStr(p.name), p.hue), cl = p.clan >= 0 ? CLANS[p.clan] : null;

  root.innerHTML = `<div class="tp">
    <div class="tp-glow">${DECO}</div>
    <header class="tp-bar"><button class="tp-rb" data-back aria-label="Back">${I.back}</button>
      <div class="tp-mini"><img src="${src}" alt=""><b>${esc(p.name)}</b></div>
      <button class="tp-rb" data-share aria-label="Share profile">${UP}</button><button class="tp-rb" data-more aria-label="More">${I.more}</button></header>
    <section class="tp-head">
      <div class="tp-r1"><img class="tp-av" src="${src}" alt="${esc(p.name)}"><button class="tp-msg" data-msg aria-label="Message">${SEND}</button><button class="tp-fol" data-fol></button></div>
      <h2>${esc(p.name)}${p.mark ? ' ' + p.mark : ''}</h2>
      <div class="tp-tag">${esc(p.tag)}${cl ? ` · ${esc(cl.name)}` : ''}</div>
      <div class="tp-f"><span><b>${fmtNum(d.following)}</b> Following</span><span><b id="fc"></b> Followers</span><span class="x">${icon(I.x, 17)}<b>${fmtNum(d.xFollowers)}</b></span></div>
      <div class="tp-m"><span>${I.clock}${hold(d.avgHold)} avg.hold</span><span>${I.hex}${p.n.All.toLocaleString('en-US')} trades</span><span>${I.cal}joined ${d.joined}</span></div>
    </section>
    <section class="tp-pa">
      <button class="tp-k" data-assets>Public Assets ${icon(I.chevR, 16)}</button>
      <div class="tp-v"><b id="tot"></b><div class="tp-rg" role="tablist" aria-label="Period">${RANGES.map(([k]) => `<button role="tab" data-r="${k}">${k}</button>`).join('')}</div><button class="tp-cal" data-cal aria-label="PnL calendar">${I.cal}</button></div>
      <div id="dl" class="tp-dl"></div>
    </section>
    <div id="chart" class="tp-ch"></div>
    <div class="tp-bp"><span>Buying Power</span><b id="bp"></b></div>
    <div class="tp-tabs" role="tablist"><button role="tab" data-tab="positions">Positions</button><button role="tab" data-tab="callouts">Callouts</button></div>
    <div id="body" class="tp-body"></div>
    <button class="tp-top" data-top aria-label="Scroll to top" hidden>${CHEV_UP}</button>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const bar = $('.tp-bar'), head = $('.tp-head'), top = $('.tp-top'), body = $('#body');

  function follow() {
    const on = S.follow.includes(id), b = $('[data-fol]');
    b.textContent = on ? 'Following' : 'Follow';
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    $('#fc').textContent = fmtNum(p.bot.followers + (on ? 1 : 0));
  }
  function amounts() {
    $('#tot').textContent = money(d.assets);
    $('#bp').textContent = money(d.buying);
    const v = p.p[range];
    $('#dl').textContent = money(v, true); $('#dl').className = 'tp-dl ' + sgn(v);
  }
  function graph() {
    root.querySelectorAll('[data-r]').forEach((b) => { const on = b.dataset.r === range; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('#chart').innerHTML = chart(series(d, range));
  }

  function openRows() {
    const m = metric === 'total', v = (o) => (m ? o.total : o.pnl);
    const rows = d.open.slice().sort((a, b) => (sorts.open === 'Value' ? b.value - a.value : sorts.open === 'Return' ? v(b) - v(a) : b.at - a.at));
    return rows.map((o) => `<div class="tp-row" data-open="${o.id}">${tokIcon(o)}<div class="tp-ln"><div class="tp-l"><b>${esc(o.sym)}</b><span>${fmtNum(o.qty)} ${esc(o.sym)}</span></div>
      <div class="tp-rt"><b>${money(o.value)}</b><span class="${sgn(v(o))}">${money(v(o), true)} <i>(${pctTxt(m ? o.totalPct : o.pct)})</i></span></div></div></div>`).join('') || emptyState('No open positions');
  }
  function closedRows() {
    const by = { Return: (a, b) => b.pnl - a.pnl, Recent: (a, b) => b.ts - a.ts, Value: (a, b) => b.pnl / (b.pct || 1) - a.pnl / (a.pct || 1) };
    return d.closed.slice().sort(by[sorts.closed]).map((c) => `<div class="tp-row">${tokIcon(c)}<div class="tp-ln"><div class="tp-l"><b>${esc(c.sym)}</b><span>${fmtTime(c.ts).replace(',', '')}</span></div>
      <div class="tp-rt"><b class="${sgn(c.pnl)}">${money(c.pnl, true)}</b><span class="${sgn(c.pnl)}">${pctTxt(c.pct)}</span></div></div></div>`).join('');
  }
  function calloutRows() {
    const list = callouts.filter((c) => c.bot === id);
    return list.slice(0, 20).map((c) => {
      const t = tokens.get(c.tokenId), mc = t ? t.mc : c.mc0, g = mc / c.mc0 - 1;
      return `<div class="tp-co" ${t ? `data-open="${t.id}"` : ''}><p>${esc(c.text)} <b class="pri">$${esc(c.sym)}</b><span>${fmtAge(Date.now() - c.ts)}</span></p>
        <div class="tp-cc">${t ? avatar(t, 's') : ''}<div><b>${esc(c.sym)}</b><span>MC ${fmtUsd(mc)}</span></div><em class="${sgn(g)}">${pctTxt(g * 100)}</em></div></div>`;
    }).join('') || emptyState('No callouts yet');
  }
  function list() {
    root.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (tab === 'callouts') { body.innerHTML = calloutRows(); return; }
    body.innerHTML = `<div class="tp-chips"><button class="${side === 'open' ? 'on' : ''}" data-side="open">Open</button><button class="${side === 'closed' ? 'on' : ''}" data-side="closed">Closed</button><i></i>
      ${side === 'open' ? `<button class="on" data-metric>${metric === 'total' ? 'Total Return' : 'Unrealized'} ${icon(I.swap, 15)}</button>` : ''}<button data-sort>${sorts[side]} <u class="tri"></u></button></div>
      <div>${side === 'open' ? openRows() : closedRows()}</div>`;
  }

  // ---- sheet ----
  function copySheet() {
    const sh = openSheet(`<div class="sh-t">Copy @${esc(p.name)}</div>
      <p class="tr-p">When this trader calls a token, RIFT buys a fixed amount for you automatically, using virtual SOL.</p>
      <div class="lbl">Buy amount per call (SOL)</div><div class="field"><input id="cv" type="number" inputmode="decimal" step="0.01" min="0.001" value="0.05"><span>SOL</span></div>
      <div class="tr-er" id="ce" role="alert"></div><button class="btn w" id="go">Start copying</button>`);
    sh.querySelector('#go').onclick = () => {
      const v = parseFloat(sh.querySelector('#cv').value);
      if (!(v >= 0.001 && v <= 100)) { sh.querySelector('#ce').textContent = 'Enter an amount between 0.001 and 100 SOL'; return; }
      toggleCopy(id, v); closeSheet(); showToast('Copying @' + p.name);
    };
  }
  function moreSheet() {
    const cp = S.copy[id], b = p.bot;
    const sh = openSheet(`<div class="sh-t">@${esc(p.name)}</div>
      <div class="tr-st"><div><small>Win rate</small><b>${Math.round(p.w.All * 100)}%</b></div><div><small>Avg multiple</small><b>${b.avgX.toFixed(2)}x</b></div><div><small>Hit 2x+</small><b>${b.hit}%</b></div></div>
      <button class="btn ${cp ? '' : 'pri'}" data-act="cp">${cp ? `Stop copying · ${cp.sol} SOL per call` : 'Copy trade'}</button>`);
    sh.querySelector('[data-act="cp"]').onclick = () => { if (S.copy[id]) { toggleCopy(id); closeSheet(); showToast('Stopped copying @' + p.name); } else copySheet(); };
  }
  function assetSheet() {
    const open = d.open.reduce((a, o) => a + o.value, 0);
    openSheet(`<div class="sh-t">Public Assets</div><div class="tp-as"><div><span>Buying Power</span><b>${money(d.buying)}</b></div><div><span>Open positions (${d.open.length})</span><b>${money(open)}</b></div><div><span>Total</span><b>${money(d.assets)}</b></div></div>
      <p class="tr-p">Simulated balances. About ${(d.assets / SOL_USD()).toLocaleString('en-US', { maximumFractionDigits: 2 })} SOL in total.</p>`);
  }
  // Kalender PnL realized harian dari posisi yang ditutup.
  function calSheet() {
    let off = 0;
    const sh = openSheet('<div id="pc"></div>');
    const paint = () => {
      const now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + off, 1), days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      const sum = new Array(days + 1).fill(null);
      d.closed.forEach((c) => { const t = new Date(c.ts); if (t.getFullYear() === m.getFullYear() && t.getMonth() === m.getMonth()) sum[t.getDate()] = (sum[t.getDate()] || 0) + c.pnl; });
      const total = sum.reduce((a, v) => a + (v || 0), 0);
      const short = (v) => (v < 0 ? '-' : '+') + fmtUsd(Math.abs(v)).replace('$', '');
      sh.querySelector('#pc').innerHTML = `<div class="tp-ch1"><button data-mv="-1" aria-label="Previous month" ${off <= -5 ? 'disabled' : ''}>‹</button><b>${m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b><button data-mv="1" aria-label="Next month" ${off >= 0 ? 'disabled' : ''}>›</button></div>
        <div class="tp-ct ${sgn(total)}">${money(total, true)}</div>
        <div class="tp-grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<small>${x}</small>`).join('')}${'<span class="e"></span>'.repeat(m.getDay())}${Array.from({ length: days }, (_, i) => { const v = sum[i + 1]; return `<span class="${v == null ? '' : v >= 0 ? 'g' : 'r'}">${i + 1}${v == null ? '' : `<em>${short(v)}</em>`}</span>`; }).join('')}</div>`;
    };
    sh.addEventListener('click', (e) => { const b = e.target.closest('[data-mv]'); if (b) { off += +b.dataset.mv; paint(); } });
    paint();
  }
  function share() {
    const row = board(range).find((x) => x.id === id);
    const txt = `RIFT Trade Simulation: ${p.name} is #${row.rank} on the ${range} leaderboard (${money(row.pnl, true)} realized PnL).`;
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else { try { navigator.clipboard.writeText(txt); } catch (err) { /* abaikan */ } showToast('Profile summary copied'); }
  }

  root.addEventListener('click', (e) => {
    const hit = (s) => e.target.closest(s);
    let t;
    if ((t = hit('[data-r]'))) { range = t.dataset.r; amounts(); graph(); return; }
    if ((t = hit('[data-tab]'))) { tab = t.dataset.tab; list(); return; }
    if ((t = hit('[data-side]'))) { side = t.dataset.side; list(); return; }
    if (hit('[data-metric]')) { metric = metric === 'total' ? 'unrealized' : 'total'; list(); return; }
    if (hit('[data-sort]')) return selectSheet('Sort by', ['Value', 'Return', 'Recent'], sorts[side], (v) => { sorts[side] = v; list(); });
    if (hit('[data-fol]')) { toggleFollow(id); follow(); return; }
    if (hit('[data-msg]')) return showToast('Messaging is not part of the simulation');
    if (hit('[data-share]')) return share();
    if (hit('[data-more]')) return moreSheet();
    if (hit('[data-cal]')) return calSheet();
    if (hit('[data-assets]')) return assetSheet();
    if (hit('[data-top]')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  const onScroll = () => {
    const y = window.scrollY;
    bar.classList.toggle('stuck', y > 8);
    bar.classList.toggle('named', head.querySelector('h2').getBoundingClientRect().bottom < 60);
    top.hidden = y < 500;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  const app = document.getElementById('app');
  app.classList.add('x-clip'); // supaya header benar-benar menempel

  follow(); amounts(); graph(); list();
  let n = 0;
  return {
    tick: () => { // nilai posisi terbuka ikut harga token
      if (++n % 2) return;
      d = profileData(id);
      amounts();
      if (tab === 'positions' && side === 'open') list();
    },
    state: follow,
    destroy: () => { window.removeEventListener('scroll', onScroll); app.classList.remove('x-clip'); },
  };
}
