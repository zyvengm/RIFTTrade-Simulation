// Kartu token khusus tab New di Trenches.
import { I, avatar } from '../ui.js';
import { S, SOL_USD } from '../engine.js';
import { CONFIG } from '../config.js';
import { fmtUsd, fmtNum, fmtAge, fmtSolSub, esc } from '../util.js';
import { floating } from '../tradeprefs.js';

const ico = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const DEV = ico('<circle cx="10" cy="8" r="4"/><path d="M2 21c0-5 4-7 8-7 2 0 3 .3 4 1l-2 6z"/><path d="M18 13l1.3 2.8 3 .4-2.2 2 .6 3L18 19.700l-2.700 1.500.6-3-2.200-2 3-.4z"/>');
const CHEF = ico('<path d="M7 15a5 5 0 1 1 1-9.900 4.500 4.500 0 0 1 8 0A5 5 0 1 1 17 15zM7 17h10v4H7z"/>');
const RAT = ico('<path d="M3 17c0-6 4-10 9-10 1-3 6-3 6 1l4 6-4 1c-1 3-4 4-8 4H4z"/>');
const STACK = ico('<path d="M12 3l10 5-10 5L2 8zM4 12l8 4 8-4 2 1.500-10 5-10-5zM4 16.500l8 4 8-4 2 1.500-10 5-10-5z"/>');
const CROWN = ico('<path d="M3 7l5 4 4-7 4 7 5-4-2 12H5z"/>');

// angka audit: hijau bila aman, merah bila melewati batas
const stat = (icon, val, max, label) => `<i class="${val > max ? 'dn' : 'up'}" title="${label}">${icon}${Math.round(val)}%</i>`;

export function newCard(t) {
  const tot = Math.max(1, t.buys + t.sells);
  const social = (t.social.x ? I.x : '') + (t.social.web ? I.globe : '') + (t.social.tg ? I.tg : '') + I.search;
  const bond = Math.min(100, (t.mc / CONFIG.bondMc) * 100).toFixed(0);
  return `<div class="tk nw" data-open="${t.id}">
    <div class="ring" style="--p:${bond}%" title="Bonding ${bond}%">${avatar(t)}</div>
    <div class="tkb">
      <div class="l1"><div class="nm">${esc(t.sym)}<small>${esc(t.name)}</small></div><div class="kv1">MC<b>${fmtUsd(t.mc)}</b></div></div>
      <div class="l2"><div><span class="age">${fmtAge(Date.now() - t.born)}</span><span class="ics">${social}</span></div><div class="kv1">V<b>${fmtUsd(t.vol)}</b></div></div>
      <div class="l3"><div class="g"><span title="Holders">${I.users}${fmtNum(t.holders)}</span><span>${I.trophy}0</span><span class="crown" title="Snipers">${CROWN}${t.snipers}/${fmtNum(Math.max(10, Math.round(t.holders * 2.4)))}</span></div>
        <div class="g"><span title="Fees">F ≡ ${fmtSolSub((t.vol * 0.01) / SOL_USD())}</span><span class="txb" style="--bp:${(t.buys / tot) * 100}%">TX ${fmtNum(t.txs)}</span></div></div>
    </div>
    <div class="l4"><div class="sts">
      ${stat(DEV, t.top10, 30, 'Top 10 holders')}${stat(CHEF, t.devPct, 10, 'Dev holding')}${stat(RAT, t.risk * 12, 6, 'Insiders')}${stat(STACK, t.bundlers, 6, 'Bundlers')}
      <span class="sep">|</span><span class="tax">Tax ${t.tax ? t.tax + '%' : '1.25%'} ›</span></div>
      ${floating() ? `<button class="qb" data-quick="${t.id}">${I.bolt}${S.quick}</button>` : ''}</div>
  </div>`;
}
