// Baris token untuk layar Discover.
// Opsi (parameter ketiga): { liq, price, secs, edit }
//   liq   : tampilkan Liq di bawah nama (Watchlist), bukan hype
//   price : tampilkan harga, bukan market cap
//   secs  : jendela perubahan harga dalam detik (default 1 jam; sampai 24 jam lewat js/history.js)
//   edit  : tampilkan tombol hapus dari watchlist
import { price } from '../engine.js';
import { windowChange } from '../history.js';
import { I, avatar } from '../ui.js';
import { fmtUsd, fmtPrice, fmtAge, fmtNum, cls, esc } from '../util.js';

export function discoverRow(t, i, o = {}) {
  const chg = windowChange(t, o.secs || 3600);
  const age = fmtAge(Date.now() - t.born);
  // token dari data asli CoinGecko membawa likuiditas asli (t.liqUsd)
  const sub = o.liq
    ? `<span class="hype liq">Liq ${fmtUsd(t.liqUsd || t.mc * 0.2)}</span>`
    : `<span class="hype">${I.fire.replace('<svg', '<svg width="12" height="12" style="display:inline;vertical-align:-1px"')} ${Math.max(1, Math.round(t.txs / 4 + t.holders / 3))}</span>`;
  const rm = o.edit ? `<button class="dc-rm" data-unwatch="${t.id}" aria-label="Remove from watchlist">✕</button>` : '';
  return `<div class="dr" data-open="${t.id}"><div class="c1">${rm}${avatar(t)}<div style="min-width:0"><div class="nmx">${esc(t.sym)}<span class="agep ${age.endsWith('d') ? '' : 'og'}">${age}</span></div>${sub}</div></div>
    <div class="c2"><b>${fmtUsd(t.vol)}</b><small>${fmtNum(t.txs)}</small></div>
    <div class="c3"><b>${o.price ? fmtPrice(price(t)) : fmtUsd(t.mc)}</b><small class="${cls(chg)}">${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%</small></div></div>`;
}
