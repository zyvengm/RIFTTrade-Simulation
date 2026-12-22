// Performance: ringkasan hasil trading (24h/7d/30d/All) + kalender PnL harian. Ketuk hari untuk melihat trade-nya.
import { S, tokens, portfolio, SOL_USD, walletCount } from '../engine.js';
import { walletsSheet } from '../walletsheet.js';
import { I, DEFAULT_PFP, avatar, openSheet, selectSheet, hashStr, showToast } from '../ui.js';
import { esc } from '../util.js';
import { assetsSheet, chainBadge } from '../sheets.js';

const RANGES = [['24h', 864e5], ['7d', 7 * 864e5], ['30d', 30 * 864e5], ['All', Infinity]];
const TRI = '<i class="tri"></i>';
let range = 'All', net = 'Solana';
const LABEL = { Total: 'All networks', Public: 'Public wallets' };
const empty = () => !['Solana', 'Total', 'Public'].includes(net); // jaringan lain tidak disimulasikan

const sgn = (v) => (v > 0.004 ? 'up' : v < -0.004 ? 'dn' : '');
const money = (v, plus = false) => { const a = Math.abs(v), s = a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (v < -0.004 ? '-' : plus && v > 0.004 ? '+' : '') + '$' + s; };
// Volume di kartu dibuat ringkas supaya tidak keluar dari kartu: $251K, $1.2M.
const shortMoney = (v) => (v < 1e3 ? money(v) : '$' + new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: v >= 1e4 && v < 1e6 ? 0 : 1 }).format(v));
// Kompak untuk sel kalender yang sempit.
const cell = (v) => { const a = Math.abs(v), sg = v < -0.004 ? '-' : v > 0.004 ? '+' : ''; if (a < 0.005) return '0'; if (a >= 1e6) return sg + (a / 1e6).toFixed(1) + 'M'; if (a >= 1e4) return sg + (a / 1e3).toFixed(1) + 'K'; if (a >= 1e3) return sg + (a / 1e3).toFixed(2) + 'K'; return sg + (a >= 100 ? a.toFixed(0) : a.toFixed(2)); };
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function mount(root) {
  const now = new Date();
  const m = new Date(now.getFullYear(), now.getMonth(), 1);
  const first = () => { const c = new Date(S.createdAt); return new Date(c.getFullYear(), c.getMonth(), 1); };

  function stats() {
    if (empty()) return { realized: 0, unreal: 0, total: 0, win: null, vol: 0, n: 0 };
    const px = SOL_USD(), since = Date.now() - RANGES.find((r) => r[0] === range)[1];
    const tr = S.trades.filter((t) => t.ts >= since);
    const sells = tr.filter((t) => t.side === 'sell' && t.pnl != null);
    const realized = sells.reduce((a, t) => a + t.pnl, 0) * px, unreal = portfolio().unrealized * px;
    const wins = sells.filter((t) => t.pnl > 0).length;
    return { realized, unreal, total: realized + unreal, win: sells.length ? (wins / sells.length) * 100 : null, vol: tr.reduce((a, t) => a + t.sol, 0) * px, n: tr.length };
  }
  // Hasil realized per hari (USD) dan jumlah trade per hari, untuk bulan yang ditampilkan.
  function days() {
    const px = SOL_USD(), by = {};
    if (empty()) return by;
    S.trades.forEach((t) => {
      const d = new Date(t.ts); if (d.getFullYear() !== m.getFullYear() || d.getMonth() !== m.getMonth()) return;
      const o = by[d.getDate()] || (by[d.getDate()] = { pnl: 0, n: 0 }); o.n++; if (t.side === 'sell' && t.pnl != null) o.pnl += t.pnl * px;
    });
    return by;
  }

  function draw() {
    const st = stats(), by = days(), px = SOL_USD();
    const lead = (new Date(m.getFullYear(), m.getMonth(), 1).getDay() + 6) % 7; // Senin dulu
    const total = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const todayK = dayKey(now), monthly = Object.values(by).reduce((a, o) => a + o.pnl, 0);
    let cells = '<i></i>'.repeat(lead);
    for (let d = 1; d <= total; d++) {
      const date = new Date(m.getFullYear(), m.getMonth(), d), o = by[d], future = date > now && dayKey(date) !== todayK;
      const cls = future ? 'fut' : o ? (sgn(o.pnl) || 'flat') : 'none';
      cells += `<button class="pc ${cls} ${dayKey(date) === todayK ? 'today' : ''}" ${future ? 'disabled' : `data-day="${d}"`} aria-label="${date.toDateString()}"><b>${d}</b><span>${future ? '' : o ? cell(o.pnl) : '--'}</span></button>`;
    }
    const atEnd = m.getFullYear() === now.getFullYear() && m.getMonth() === now.getMonth();
    const atStart = m <= first();
    root.innerHTML = `<div class="hd c"><button class="ib" data-back aria-label="Back">${I.back}</button><div class="ttl">Performance</div><button class="ib" data-shr aria-label="Share">${I.share}</button></div>
      <div class="pm-top"><div class="pm-sel"><button data-net aria-haspopup="dialog">${LABEL[net] ? I.wallet : chainBadge(net, 22)}${LABEL[net] || net}${TRI}</button><button data-wal>${I.wallet}<span>${net === 'Solana' || LABEL[net] ? '1/' + walletCount() : '1'}</span>${TRI}</button></div>
        <div class="rng pm-rng" role="tablist">${RANGES.map(([k]) => `<button role="tab" aria-selected="${k === range}" data-r="${k}" class="${k === range ? 'on' : ''}">${k}</button>`).join('')}</div></div>
      <div class="pm-card"><div class="pm-who"><span class="pm-av">${S.avatar ? `<img src="${S.avatar}" alt="">` : DEFAULT_PFP}</span><b>${esc(S.displayName || S.handle)}</b></div>
        <div class="pm-l">Total Return</div><div class="pm-big ${sgn(st.total)}">${money(st.total)}</div>
        <div class="pm-grid"><div><small>Unrealized Return</small><b class="${sgn(st.unreal)}">${money(st.unreal)}</b></div><div><small>Realized Return</small><b class="${sgn(st.realized)}">${money(st.realized)}</b></div>
          <div><small>Win Rate</small><b>${st.win == null ? '--' : st.win.toFixed(1) + '%'}</b></div><div><small>Volume</small><b>${shortMoney(st.vol)}</b></div></div></div>
      <div class="pm-mh"><div><h3>${m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3><div class="pm-mr">Monthly Return <b class="${sgn(monthly)}">${money(monthly)}</b></div></div>
        <div class="pm-nav"><button data-m="-1" aria-label="Previous month" ${atStart ? 'disabled' : ''}>${I.back}</button><button data-m="1" aria-label="Next month" ${atEnd ? 'disabled' : ''} style="transform:scaleX(-1)">${I.back}</button></div></div>
      <div class="pm-w">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="pm-g">${cells}</div>
      ${empty() ? `<p class="pm-note">RIFT simulates Solana only, so ${esc(net)} has no activity. Switch back to Solana to see your results.</p>` : ''}
      <p class="pm-note">Daily figures are realized PnL from positions you sold that day. <b>--</b> means no trades, <b>0</b> means trades with no realized result yet. Values use SOL at $${px.toFixed(2)}.</p>`;
  }

  function daySheet(d) {
    const px = SOL_USD(), date = new Date(m.getFullYear(), m.getMonth(), d);
    const tr = S.trades.filter((t) => dayKey(new Date(t.ts)) === dayKey(date)).sort((a, b) => b.ts - a.ts);
    const pnl = tr.reduce((a, t) => a + (t.side === 'sell' && t.pnl != null ? t.pnl : 0), 0) * px, vol = tr.reduce((a, t) => a + t.sol, 0) * px;
    const wins = tr.filter((t) => t.side === 'sell' && t.pnl > 0).length, sells = tr.filter((t) => t.side === 'sell').length;
    openSheet(`<div class="sh-t">${date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
      ${tr.length ? `<div class="pm-ds"><div><small>Realized</small><b class="${sgn(pnl)}">${money(pnl, true)}</b></div><div><small>Trades</small><b>${tr.length}</b></div><div><small>Win rate</small><b>${sells ? ((wins / sells) * 100).toFixed(0) + '%' : '--'}</b></div><div><small>Volume</small><b>${shortMoney(vol)}</b></div></div>
      <div class="pm-dl">${tr.map((t) => `<div class="pos-row" ${tokens.get(t.tokenId) ? `data-open="${t.tokenId}"` : ''}>${avatar({ ...t, seed: hashStr(t.sym) }, 's')}<div class="m"><b>${esc(t.sym)} <span class="${t.side === 'buy' ? 'up' : 'dn'}" style="font-size:13px">${t.side.toUpperCase()}</span></b><div>${new Date(t.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</div></div>
        <div class="r"><b>${money(t.sol * px)}</b>${t.pnl != null && t.side === 'sell' ? `<span class="${sgn(t.pnl)}" style="font-size:13px">${money(t.pnl * px, true)}</span>` : ''}</div></div>`).join('')}</div>`
        : '<p class="mut" style="text-align:center;padding:26px 0 18px">No trades on this day.</p>'}`);
  }

  root.addEventListener('click', (e) => {
    const r = e.target.closest('[data-r]'); if (r) { range = r.dataset.r; return draw(); }
    const mm = e.target.closest('[data-m]'); if (mm && !mm.disabled) { m.setMonth(m.getMonth() + Number(mm.dataset.m)); return draw(); }
    const dd = e.target.closest('[data-day]'); if (dd) return daySheet(+dd.dataset.day);
    if (e.target.closest('[data-net]')) return assetsSheet({ current: net, usd: portfolio().total * SOL_USD(), onPick: (v) => { net = v; draw(); } });
    if (e.target.closest('[data-wal]')) return walletsSheet({ chainId: net === 'Solana' || LABEL[net] ? 'solana' : net.toLowerCase().replace(/\s+/g, ''), onChange: draw });
    if (e.target.closest('[data-shr]')) {
      const st = stats(), txt = `RIFT Trade Simulation - ${S.handle} (${range}): total return ${money(st.total, true)}, realized ${money(st.realized, true)}, win rate ${st.win == null ? '--' : st.win.toFixed(1) + '%'}, volume ${money(st.vol)}`;
      if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else { try { navigator.clipboard.writeText(txt); } catch (err) { /* abaikan */ } showToast('Summary copied'); }
    }
  });
  draw();
  return { state: draw, destroy: () => document.getElementById('view').classList.remove('nonav') };
}
