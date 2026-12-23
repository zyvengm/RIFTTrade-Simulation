// S3 Track: Callouts, Friends Feed, Wallet Tracker (Activity / Signal).
import { S, callouts, tokens, listTokens, bots } from '../engine.js';
import { I, avatar, userAvatar, emptyState, selectSheet, hashStr, DEFAULT_PFP } from '../ui.js';
import { presetSheet, quickSheet } from '../sheets.js';
import { selectChainsSheet, allChainIds, chainFilterLabel } from '../chainfilter.js';
import { translate, showTranslated, translationSheet, TRANSLATE_ICON } from '../translate.js';
import { defaultFF, ffActive, friendsFilterSheet } from '../friendsfilter.js';
import { defaultCF, cfActive, calloutFilterSheet, passesCF } from '../calloutfilter.js';
import { fmtUsd, fmtAge, cls, esc } from '../util.js';

let tab = 'callouts', sub = 'activity', order = 'Latest', chains = allChainIds(), ff = defaultFF(), cf = defaultCF();
// Like hanya berlaku selama halaman terbuka: callout dibuat ulang (id baru) setiap aplikasi dimuat.
const liked = new Set();
// Callout yang tampilannya dibalik (terjemahan <-> asli) lewat tautan kecil di bawah teksnya.
const flipped = new Set();
const CALLBACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14a1 1 0 011 1v11a1 1 0 01-1 1h-4l-3 3-3-3H5a1 1 0 01-1-1V5a1 1 0 011-1z"/><path d="M11 8l-2.500 2.500L11 13M9 10.500h4.500a2 2 0 012 2"/></svg>';
const SPARK = '<path d="M0-7c.6 4.200 2.800 6.400 7 7-4.200.6-6.400 2.800-7 7-.6-4.200-2.800-6.400-7-7 4.200-.6 6.400-2.800 7-7z"/>';
// Ilustrasi kosong Friends Feed: siluet orang dengan tombol tambah.
const friendsIllo = () => `<svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true"><ellipse cx="60" cy="88" rx="34" ry="4" fill="#161616"/><circle cx="55" cy="34" r="14" fill="#2c2c2c" stroke="#3a3a3a"/><path d="M32 77c0-14 9-23 23-23s23 9 23 23z" fill="#2c2c2c" stroke="#3a3a3a"/><circle cx="78" cy="66" r="14" fill="#8b5cf6"/><path d="M78 59v14M71 66h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g fill="#5a5a5a" transform="translate(30 26) scale(.45)">${SPARK}</g><g fill="#6b6b6b" transform="translate(100 80) scale(.4)">${SPARK}</g></svg>`;
const likeInner = (on) => on
  ? `${I.heart.replace('fill="none"', 'fill="currentColor"')}<span>1</span><span class="co-me">${S.avatar ? `<img src="${S.avatar}" alt="">` : DEFAULT_PFP}</span>`
  : I.heart;
const TRL = 'background:none;border:0;padding:0;margin:-6px 0 10px;color:var(--mut,#9a9a9a);font:inherit;font-size:13px;cursor:pointer';
export function mount(root) {
  root.innerHTML = `<div class="hd"><div class="tabs" id="tt"><button data-t="callouts">Callouts</button><button data-t="friends">Friends Feed</button><button data-t="wallet">Wallet Tracker</button></div><button class="ib">${I.search}</button></div><div id="body"></div>`;
  const body = root.querySelector('#body');
  // Teks callout; bila ada terjemahan ke bahasa pemain, tampil sesuai pengaturan Translation Display.
  const bodyText = (c) => {
    const tr = translate(c.text);
    const tag = `<b class="pri">$${esc(c.sym)}</b>`;
    if (!tr) return `<p>${esc(c.text)} ${tag}</p>`;
    const shown = showTranslated() !== flipped.has(c.id);
    return `<p>${esc(shown ? tr : c.text)} ${tag}</p><button type="button" data-tr="${c.id}" style="${TRL}">${shown ? 'Translated \u00b7 See original' : 'Original \u00b7 See translation'}</button>`;
  };
  const post = (c, kind = 'callout') => {
    const t = tokens.get(c.tokenId); const mc = t ? t.mc : c.mc0; const g = mc / c.mc0 - 1;
    const pos = 100 + (hashStr(c.id) % 900); const bot = bots.find((b) => b.id === c.bot) || { handle: c.handle, hue: c.hue };
    const key = kind === 'trade' ? c.id + ':t' : c.id;
    const on = liked.has(key);
    const msg = kind === 'trade' ? `<p>Bought <b class="pri">$${esc(c.sym)}</b> at MC ${fmtUsd(c.mc0)}</p>` : bodyText(c);
    return `<div class="post co" ${t ? `data-open="${t.id}"` : ''}><span class="tp-link"${bot.id ? ` data-trader="${bot.id}" role="link" tabindex="0" aria-label="Open profile"` : ''}>${userAvatar(bot, 'round s')}</span><div class="bd"><div class="who"><div><b>${esc(c.handle)}</b><span>@${esc(c.handle.toLowerCase().replace(/\W/g, ''))}</span></div><span>${fmtAge(Date.now() - c.ts)}</span></div>
      ${msg}
      <div class="co-card">${t ? avatar(t) : ''}<div class="co-name"><div><b>${esc(c.sym)}</b><span>${t ? fmtAge(Date.now() - t.born) : ''}</span></div><div class="co-mc">MC <b>${fmtUsd(mc)}</b></div></div><div class="co-col">Position<b>${fmtUsd(pos)}</b></div><div class="co-col">PnL<b class="${cls(g)}">${g >= 0 ? '+' : '-'}${fmtUsd(Math.abs(pos * g))}</b></div></div>
      <div class="co-acts"><button type="button" class="co-like ${on ? 'on' : ''}" data-like="${key}" aria-label="Like" aria-pressed="${on}">${likeInner(on)}</button><span class="co-back">${CALLBACK}Callback</span></div></div></div>`;
  };
  // Hot = callout yang token-nya paling naik sejak di-call. Latest = urutan masuk (terbaru di atas).
  const gainOf = (c) => { const t = tokens.get(c.tokenId); return (t ? t.mc : c.mc0) / c.mc0 - 1; };
  // Friends Feed: callout dari trader yang di-follow / di-copy. Sebagian callout didahului trade beli yang sama.
  // Filter: Trades / Callout, jumlah posisi minimum, dan rentang MC token. Semua token RIFT adalah memecoin,
  // jadi "Show RWA token trades" belum menyaring apa pun.
  function friendItems() {
    const min = parseFloat(ff.min) || 0, lo = (parseFloat(ff.mcMin) || 0) * 1000, hi = (parseFloat(ff.mcMax) || 0) * 1000;
    const out = [];
    for (const c of callouts) {
      if (!(S.follow.includes(c.bot) || S.copy[c.bot])) continue;
      const t = tokens.get(c.tokenId), mc = t ? t.mc : c.mc0, pos = 100 + (hashStr(c.id) % 900);
      if (pos < min || mc < lo || (hi && mc > hi)) continue;
      if (ff.callout) out.push({ c, kind: 'callout' });
      if (ff.trades && hashStr(c.id) % 2 === 0) out.push({ c, kind: 'trade' });
    }
    return out;
  }
  function draw() {
    root.querySelectorAll('#tt button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    if (tab === 'callouts' || tab === 'friends') {
      const friends = tab === 'friends';
      let rows;
      if (friends) rows = friendItems();
      else {
        const cs = callouts.filter((c) => passesCF(cf, c));
        if (order === 'Hot') cs.sort((a, b) => gainOf(b) - gainOf(a));
        rows = cs.map((c) => ({ c, kind: 'callout' }));
      }
      if (!chains.includes('solana')) rows = []; // semua token simulasi ada di Solana
      const chev = I.chevD.replace('<svg', '<svg width="12" height="12"');
      const ordBtn = friends ? '' : `<button class="pill" data-ord>${order} ${chev}</button>`;
      const fOn = (friends ? ffActive(ff) : cfActive(cf)) ? ' style="box-shadow:inset 0 0 0 1px #a78bfa"' : '';
      const hint = friends && !rows.length && !S.follow.length && !Object.keys(S.copy).length ? '<p style="text-align:center;color:var(--mut,#9a9a9a);font-size:13px;margin:0 24px">Follow traders on the Traders tab to fill your feed</p>' : '';
      body.innerHTML = `<div class="tb"><button class="pill" data-chains>${I.globe.replace('<svg', '<svg width="18" height="18"')}${chainFilterLabel(chains)} ${chev}</button>${ordBtn}<span class="sp"></span><button class="pill sq" data-tl aria-label="Translation display">${TRANSLATE_ICON}</button><button class="pill sq"${friends ? ' data-ff' : ' data-cf'}${fOn} aria-label="Filter">${I.filter}</button></div>` +
        (rows.length ? rows.slice(0, 25).map(({ c, kind }) => post(c, kind)).join('') : emptyState('No Data', friends ? friendsIllo : undefined) + hint);
    } else {
      const ev = [];
      for (const t of listTokens()) for (const f of t.feed.slice(0, 5)) if (f.usd > (sub === 'signal' ? 900 : 350)) ev.push({ t, f });
      ev.sort((a, b) => b.f.ts - a.f.ts);
      body.innerHTML = `<div class="tabs sm" style="padding-top:0"><button class="on">Wallet Tracker</button><button>X Tracker</button><button>Signal</button></div>
        <div class="chips"><button class="chip ${sub === 'activity' ? 'on' : ''}" data-sub="activity">Activity</button><button class="chip ${sub === 'signal' ? 'on' : ''}" data-sub="signal">Signal</button></div>
        <div class="tb" style="padding-top:0"><div class="pill split" style="padding:0 6px"><button class="cdot" style="width:22px;height:22px;margin-right:4px">${I.sol.replace('<svg', '<svg width="12" height="12"')}</button><button>${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button></div><button class="pill" data-q style="box-shadow:inset 0 0 0 1px #fff">${I.bolt}${S.quick}<span class="cdot" style="width:18px;height:18px">${I.sol.replace('<svg', '<svg width="10" height="10"')}</span></button><div class="pill split"><button data-pp>P${S.preset + 1}</button><button data-pg>${I.hex.replace('<svg', '<svg width="18" height="18"')}</button></div><span class="sp"></span><button class="pill">All ${I.chevD.replace('<svg', '<svg width="12" height="12"')}</button><button class="pill sq">${I.filter}</button></div>` +
        (ev.length ? ev.slice(0, 40).map(({ t, f }) => `<div class="dr" data-open="${t.id}"><div class="c1">${avatar(t, 's')}<div><div class="nmx">${esc(t.sym)} <span class="${f.side === 'buy' ? 'up' : 'dn'}" style="font-size:13px">${f.side.toUpperCase()}</span></div><small>${f.who} \u00b7 ${fmtAge(Date.now() - f.ts)}</small></div></div><div class="c3" style="flex:1"><b>${fmtUsd(f.usd)}</b><small>MC ${fmtUsd(f.mc)}</small></div></div>`).join('') : emptyState('No Data'));
    }
  }
  root.addEventListener('click', (e) => {
    const like = e.target.closest('[data-like]');
    if (like) {
      const id = like.dataset.like, on = !liked.has(id);
      on ? liked.add(id) : liked.delete(id);
      like.classList.toggle('on', on); like.setAttribute('aria-pressed', on); like.innerHTML = likeInner(on);
      e.stopPropagation(); // jangan ikut membuka halaman token
      return;
    }
    const tr = e.target.closest('[data-tr]');
    if (tr) { const id = tr.dataset.tr; flipped.has(id) ? flipped.delete(id) : flipped.add(id); e.stopPropagation(); draw(); return; }
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; }
    const s = e.target.closest('[data-sub]'); if (s) { sub = s.dataset.sub; draw(); return; }
    if (e.target.closest('[data-chains]')) return selectChainsSheet(chains, (v) => { chains = v; draw(); });
    if (e.target.closest('[data-ord]')) return selectSheet('Sort by', ['Hot', 'Latest'], order, (v) => { order = v; draw(); });
    if (e.target.closest('[data-tl]')) return translationSheet(draw);
    if (e.target.closest('[data-ff]')) return friendsFilterSheet(ff, (v) => { ff = v; draw(); });
    if (e.target.closest('[data-cf]')) return calloutFilterSheet(cf, (v) => { cf = v; draw(); });
    if (e.target.closest('[data-q]')) return quickSheet(draw);
    if (e.target.closest('[data-pp]')) { S.preset = (S.preset + 1) % 3; draw(); return; }
    if (e.target.closest('[data-pg]')) presetSheet(draw);
  });
  draw();
  return { tick: () => { if (tab === 'wallet' ? Math.random() < 0.4 : Math.random() < 0.15) draw(); }, state: draw };
}
