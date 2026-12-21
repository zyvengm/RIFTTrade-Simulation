// Traders: papan peringkat PnL (24h / 7d / 30d / All) dan tab Clans.
// Ketuk trader untuk melihat statistiknya, lalu Follow atau Copy trade (menggantikan sub-tab Track / CopyTrade lama).
import { S, save, toggleFollow, toggleCopy } from '../engine.js';
import { DEFAULT_PFP, pixelSrc, openSheet, closeSheet, selectSheet, showToast, emptyState } from '../ui.js';
import { esc, hashStr } from '../util.js';
import { RANGES, TOP, CLANS, board, clanBoard, mine } from '../leaders.js';

let tab = 'traders', range = '24h', filter = 'Everyone';
const FILTERS = ['Everyone', 'Following', 'Copying'];
const X_RE = /^[A-Za-z0-9_]{1,15}$/;

const money = (v, plus = true) => {
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (v <= -0.005 ? '-' : plus && v >= 0.005 ? '+' : '') + '$' + s;
};
const sgn = (v) => (v >= 0.005 ? 'up' : v <= -0.005 ? 'dn' : 'mut');

// ---- lambang clan: perisai dua warna + simbol ----
const GLYPH = [
  '<path d="M12 7.200l4.200 4.800-4.200 4.800-4.200-4.800z"/>',
  '<path d="M13.200 6l-4.700 6.600h3.200l-.9 5.400 4.700-6.600h-3.200z"/>',
  '<path d="M12 6.500l1.600 3.300 3.600.5-2.600 2.500.6 3.600-3.200-1.700-3.200 1.700.6-3.600-2.600-2.500 3.600-.5z"/>',
  '<path d="M8.200 9.200l1-1 2.800 2.800 2.800-2.800 1 1-2.800 2.800 2.800 2.800-1 1-2.800-2.800-2.800 2.800-1-1 2.800-2.800z"/>',
  '<path transform="translate(6.200 6.700) scale(.5)" d="M12 3a6 6 0 009 9 9 9 0 11-9-9z"/>',
  '<path d="M7 16.200l-.8-6 3.300 2.300L12 8l2.500 4.500 3.300-2.300-.8 6z"/>',
];
const emblem = (c, px = 18) => `<svg class="tr-em" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500L4 5.200v6.300c0 4.600 3.200 8.300 8 10z" fill="hsl(${c.hue} 72% 56%)"/><path d="M12 2.500l8 2.700v6.300c0 4.600-3.200 8.300-8 10z" fill="hsl(${c.hue} 70% 38%)"/><g fill="rgba(255,255,255,.93)">${GLYPH[c.glyph]}</g></svg>`;

// Hiasan kepala: tangga titik-titik naik ke kanan (grafik "naik terus").
const DECO = '<svg class="tr-deco" viewBox="0 0 200 80" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-dasharray="0 8" aria-hidden="true"><path d="M2 76H30V60H58V44H88V30H118V18H150V6H198"/><path opacity=".4" d="M34 78H62V66H92V50H122V36H152V24H184V12H198"/></svg>';
const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.500M8 7.200l4-3.700 4 3.700"/><path d="M5 12v6.500A2.500 2.500 0 007.500 21h9a2.500 2.500 0 002.500-2.500V12"/></svg>';

const avatarOf = (r, k = '') => `<span class="tr-av ${k}"${r.me ? '' : ` data-trader="${r.id}" role="link" tabindex="0" aria-label="Open ${esc(r.name)}'s profile"`}>${r.me ? (S.avatar ? `<img src="${esc(S.avatar)}" alt="">` : DEFAULT_PFP) : `<img class="px" src="${pixelSrc(hashStr(r.name), r.hue)}" alt="">`}</span>`;

function stack(r) {
  const shown = r.fav.slice(0, Math.min(3, r.toks)), more = Math.min(100, r.toks - shown.length);
  if (!shown.length) return '';
  return `<div class="tr-tk ${more > 0 ? 'pl' : ''}">${shown.map((t) => `<img src="${pixelSrc(t.seed, t.hue)}" alt="">`).join('')}${more > 0 ? `<em>+${more}</em>` : ''}</div>`;
}

function row(r) {
  const cl = r.clan >= 0 ? CLANS[r.clan] : null;
  return `<div class="tr-row ${r.me ? 'me' : ''}" data-id="${r.id}" role="button" tabindex="0">
    <span class="tr-rk${r.rank <= 3 ? ' r' + r.rank : r.rank >= 100 ? ' w3' : ''}">${r.rank}</span>${avatarOf(r)}
    <div class="tr-nm"><div class="tr-n1"><b>${esc(r.name)}${r.mark ? ' ' + r.mark : ''}</b>${cl ? `<i class="tr-bd" title="${esc(cl.name)}">${emblem(cl, 17)}</i>` : ''}${r.me ? '<span class="tr-you">You</span>' : ''}</div><span>${esc(r.tag)}</span></div>
    <div class="tr-rt"><b class="${sgn(r.pnl)}">${money(r.pnl)}</b>${stack(r)}</div></div>`;
}

function clanRow(c) {
  const more = c.members.length - 3;
  return `<div class="tr-row" data-clan="${c.idx}" role="button" tabindex="0">
    <span class="tr-rk${c.rank <= 3 ? ' r' + c.rank : ''}">${c.rank}</span><span class="tr-av em" style="--h:${c.hue}">${emblem(c, 30)}</span>
    <div class="tr-nm"><div class="tr-n1"><b>${esc(c.name)}</b></div><span>${c.members.length} member${c.members.length === 1 ? '' : 's'}</span></div>
    <div class="tr-rt"><b class="${sgn(c.pnl)}">${money(c.pnl)}</b><div class="tr-tk ${more > 0 ? 'pl' : ''}">${c.members.slice(0, 3).map((m) => `<img src="${pixelSrc(hashStr(m.name), m.hue)}" alt="">`).join('')}${more > 0 ? `<em>+${more}</em>` : ''}</div></div></div>`;
}

const meCard = (you, total) => `<div class="tr-me">${avatarOf(you, 'md')}
  <div class="tr-mm"><span class="tr-k">Your rank</span><div>${you.rank ? `<b>#${you.rank.toLocaleString('en-US')}</b><span class="tr-of">/${total}</span>` : '<b>Unranked</b>'}<button class="tr-x" data-x>${S.xHandle ? '@' + esc(S.xHandle) : 'Link X'}</button></div></div>
  <div class="tr-mr"><b class="${sgn(you.pnl)}">${money(you.pnl)}</b><button class="tr-sh" data-share aria-label="Share my rank">${UP}</button></div></div>`;

export function mount(root) {
  root.innerHTML = `<div class="tr">
    <div class="tr-top">${DECO}<div class="tr-ti" role="tablist" aria-label="Leaderboard"><button role="tab" data-v="traders">Traders</button><button role="tab" data-v="clans">Clans</button></div></div>
    <i class="tr-sent" id="sent"></i>
    <div class="tr-bar" id="bar"><div class="tr-rg" role="tablist" aria-label="Period">${RANGES.map(([k]) => `<button role="tab" data-r="${k}">${k}</button>`).join('')}</div><button class="tr-fl" id="fl" aria-haspopup="dialog"></button></div>
    <div id="me"></div><div id="list" class="tr-list"></div></div>`;
  const $ = (s) => root.querySelector(s);
  const meBox = $('#me'), list = $('#list'), fl = $('#fl'), bar = $('#bar');

  function draw() {
    root.querySelectorAll('[data-v]').forEach((b) => { const on = b.dataset.v === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    root.querySelectorAll('[data-r]').forEach((b) => { const on = b.dataset.r === range; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    fl.hidden = tab !== 'traders';
    fl.innerHTML = `${filter}<i class="tri"></i>`;
    if (tab === 'clans') {
      meBox.innerHTML = '';
      list.innerHTML = clanBoard(range).map(clanRow).join('') || emptyState('No clans yet');
      return;
    }
    const all = board(range), you = all.find((r) => r.me) || mine(range);
    meBox.innerHTML = meCard(you, all.length);
    const rows = filter === 'Following' ? all.filter((r) => S.follow.includes(r.id)) : filter === 'Copying' ? all.filter((r) => S.copy[r.id]) : all.slice(0, TOP);
    const foot = filter === 'Everyone' && all.length > TOP ? `<p class="tr-foot">Showing the top ${TOP} traders</p>` : '';
    list.innerHTML = rows.length ? rows.map(row).join('') + foot
      : emptyState(filter === 'Following' ? 'You are not following anyone yet. Tap a trader and press Follow.' : 'You are not copying anyone yet. Tap a trader and press Copy trade.');
  }

  // ---- sheet: detail trader ----
  function traderSheet(id) {
    const r = board(range).find((x) => x.id === id);
    if (!r) return;
    if (r.me) { location.hash = '#/performance'; return; }
    const b = r.bot, cl = r.clan >= 0 ? CLANS[r.clan] : null, fol = S.follow.includes(id), cp = S.copy[id];
    const sh = openSheet(`<div class="tr-sh-hd">${avatarOf(r, 'lg')}<div class="nn"><b>${esc(r.name)}${r.mark ? ' ' + r.mark : ''}</b><span>${esc(r.tag)}</span>${cl ? `<span class="tr-cl">${emblem(cl, 14)}${esc(cl.name)}</span>` : ''}</div>
        <button class="btn sm ${fol ? '' : 'w'}" data-act="fol">${fol ? 'Following' : 'Follow'}</button></div>
      <div class="tr-st"><div class="tr-big"><small>Realized PnL · ${range}</small><b class="${sgn(r.pnl)}">${money(r.pnl)}</b></div>
        <div><small>Win rate</small><b>${Math.round(r.win * 100)}%</b></div><div><small>Trades</small><b>${r.trades.toLocaleString('en-US')}</b></div><div><small>Tokens</small><b>${r.toks.toLocaleString('en-US')}</b></div>
        <div><small>Avg multiple</small><b>${b.avgX.toFixed(2)}x</b></div><div><small>Hit 2x+</small><b>${b.hit}%</b></div><div><small>Followers</small><b>${(b.followers + (fol ? 1 : 0)).toLocaleString('en-US')}</b></div></div>
      <div class="tr-sec">Best tokens</div>
      <div class="tr-tl">${r.fav.slice(0, 4).map((t) => `<div><img src="${pixelSrc(t.seed, t.hue)}" alt=""><b>${esc(t.sym)}</b><span>${esc(t.name)}</span><em class="up">${t.x}x</em></div>`).join('')}</div>
      <button class="btn ${cp ? '' : 'pri'}" data-act="cp">${cp ? `Stop copying · ${cp.sol} SOL per call` : 'Copy trade'}</button>`);
    sh.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'fol') { const on = toggleFollow(id); a.textContent = on ? 'Following' : 'Follow'; a.classList.toggle('w', !on); return; }
      if (S.copy[id]) { toggleCopy(id); a.textContent = 'Copy trade'; a.classList.add('pri'); return; }
      copySheet(id, r.name);
    });
  }

  function copySheet(id, name) {
    const sh = openSheet(`<div class="sh-t">Copy @${esc(name)}</div>
      <p class="tr-p">When this trader calls a token, RIFT buys a fixed amount for you automatically, using virtual SOL.</p>
      <div class="lbl">Buy amount per call (SOL)</div><div class="field"><input id="cv" type="number" inputmode="decimal" step="0.01" min="0.001" value="0.05"><span>SOL</span></div>
      <div class="tr-er" id="ce" role="alert"></div><button class="btn w" id="go">Start copying</button>`);
    sh.querySelector('#go').onclick = () => {
      const v = parseFloat(sh.querySelector('#cv').value);
      if (!(v >= 0.001 && v <= 100)) { sh.querySelector('#ce').textContent = 'Enter an amount between 0.001 and 100 SOL'; return; }
      toggleCopy(id, v); closeSheet(); showToast('Copying @' + name);
    };
  }

  // ---- sheet: detail clan ----
  function clanSheet(idx) {
    const c = clanBoard(range).find((x) => x.idx === idx);
    if (!c) return;
    const sh = openSheet(`<div class="tr-sh-hd"><span class="tr-av em lg" style="--h:${c.hue}">${emblem(c, 42)}</span><div class="nn"><b>${esc(c.name)}</b><span>${c.members.length} members · ${range}</span></div><b class="tr-cp ${sgn(c.pnl)}">${money(c.pnl)}</b></div>
      <div class="tr-ml">${c.members.map((m, i) => `<div class="tr-row sm" data-id="${m.id}" role="button" tabindex="0"><span class="tr-rk">${i + 1}</span>${avatarOf(m)}<div class="tr-nm"><div class="tr-n1"><b>${esc(m.name)}</b></div><span>${esc(m.tag)}</span></div><div class="tr-rt"><b class="${sgn(m.pnl)}">${money(m.pnl)}</b></div></div>`).join('')}</div>`);
    sh.addEventListener('click', (e) => { const m = e.target.closest('[data-id]'); if (m) traderSheet(m.dataset.id); });
    sh.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.tr-row')) { e.preventDefault(); e.target.click(); } });
  }

  // ---- sheet: Link X (hanya label tampilan, tidak terhubung ke X) ----
  function xSheet() {
    const sh = openSheet(`<div class="sh-t">${S.xHandle ? 'Your X username' : 'Link X'}</div>
      <p class="tr-p">Show your X username under your name on the leaderboard. RIFT does not connect to X or verify the account.</p>
      <div class="lbl">X username</div><div class="field"><span>@</span><input id="xh" maxlength="15" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.xHandle || '')}"></div>
      <div class="tr-er" id="xe" role="alert"></div><button class="btn w" id="xs">${S.xHandle ? 'Save' : 'Link'}</button>${S.xHandle ? '<button class="btn" id="xr" style="margin-top:10px">Remove</button>' : ''}`);
    const done = () => { closeSheet(); draw(); };
    sh.querySelector('#xs').onclick = () => {
      const v = sh.querySelector('#xh').value.trim().replace(/^@/, '');
      if (!X_RE.test(v)) { sh.querySelector('#xe').textContent = 'Use 1-15 letters, numbers or _'; return; }
      S.xHandle = v; save(); done(); showToast('X username saved');
    };
    const rm = sh.querySelector('#xr');
    if (rm) rm.onclick = () => { delete S.xHandle; save(); done(); };
  }

  function share() {
    const all = board(range), you = all.find((r) => r.me) || mine(range);
    const place = you.rank ? `is #${you.rank} of ${all.length} on` : 'is not yet ranked on';
    const txt = `RIFT Trade Simulation: ${you.name} ${place} the ${range} leaderboard (${money(you.pnl)} realized PnL).`;
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else { try { navigator.clipboard.writeText(txt); } catch (err) { /* abaikan */ } showToast('Rank copied'); }
  }

  root.addEventListener('click', (e) => {
    const v = e.target.closest('[data-v]'); if (v) { tab = v.dataset.v; draw(); return; }
    const r = e.target.closest('[data-r]'); if (r) { range = r.dataset.r; draw(); return; }
    if (e.target.closest('#fl')) {
      const n = Math.min(board(range).length, TOP);
      selectSheet('Show', FILTERS, filter, (f) => { filter = f; draw(); }, [`Top ${n} traders`, `${S.follow.length} followed`, `${Object.keys(S.copy).length} copied`]);
      return;
    }
    if (e.target.closest('[data-x]')) return xSheet();
    if (e.target.closest('[data-share]')) return share();
    const t = e.target.closest('[data-id]'); if (t) return traderSheet(t.dataset.id);
    const c = e.target.closest('[data-clan]'); if (c) clanSheet(+c.dataset.clan);
  });
  root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.tr-row')) { e.preventDefault(); e.target.click(); } });

  // Baris periode menempel di atas saat daftar digulir; latar gelap baru muncul setelah menempel.
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => bar.classList.toggle('stuck', !en.isIntersecting)) : null;
  if (io) io.observe($('#sent'));
  const app = document.getElementById('app');
  app.classList.add('x-clip'); // supaya baris periode benar-benar menempel (lihat styles.css)

  draw();
  return { state: draw, destroy: () => { if (io) io.disconnect(); app.classList.remove('x-clip'); } };
}
