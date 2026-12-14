// Komponen UI bersama: ikon, avatar, sheet, toast, baris token.
import { S, tokens, tokenChange, toggleWatch } from './engine.js';
import { fmtUsd, fmtPct, fmtAge, cls, esc, fmtNum } from './util.js';

export const I = {
  discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.4 5.6L20 9.5l-4.2 3.9L17 19l-5-3-5 3 1.2-5.6L4 9.5l5.6-.9z"/></svg>',
  trenches: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3 3 4 6 4 9l2 3-3 1-1 3h-4l-1-3-3-1 2-3c0-3 1-6 4-9z"/><circle cx="12" cy="10" r="1.4"/></svg>',
  track: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  traders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4v2a3 3 0 003 3M16 6h4v2a3 3 0 01-3 3M12 13v4M8 20h8"/></svg>',
  portfolio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  bell: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17V11a6 6 0 0112 0v6l2 2H4z"/><path d="M10 21h4"/></svg>',
  gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.4-2.7a7 7 0 002-1.2l2.4 1 2-3.4-2-1.5c.1-.4.2-.8.2-1.2z"/></svg>',
  bolt: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>',
  share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>',
  filter: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h16l-6 8v6l-4-2v-4z"/></svg>',
};
export const LOGO = 'assets/logo.png';

export function avatar(t, size = '') {
  const h = t.hue ?? 270;
  return `<div class="av ${size}" style="background:linear-gradient(135deg,hsl(${h} 70% 55%),hsl(${(h + 50) % 360} 70% 30%))">${esc((t.sym || '?').slice(0, 2))}</div>`;
}
export function emptyState(msg = 'No Data') {
  return `<div class="empty"><img src="${LOGO}" alt=""><div style="margin-top:10px">${esc(msg)}</div></div>`;
}

// ---- sheet ----
const sheets = () => document.getElementById('sheets');
export function openSheet(html, onMount) {
  const el = sheets();
  el.innerHTML = '<div class="scrim" data-close></div><div class="sheet"><div class="grab"></div>' + html + '</div>';
  el.classList.remove('open'); void el.offsetWidth; el.classList.add('open');
  el.onclick = (e) => { if (e.target.hasAttribute('data-close') || e.target.closest('[data-close]')) closeSheet(); };
  if (onMount) onMount(el.querySelector('.sheet'));
  return el.querySelector('.sheet');
}
export function closeSheet() {
  const el = sheets(); el.classList.remove('open');
  setTimeout(() => { if (!el.classList.contains('open')) el.innerHTML = ''; }, 250);
}
export function selectSheet(title, options, current, onPick) {
  const sh = openSheet(`<h3>${esc(title)}</h3>` + options.map((o, i) => `<div class="opt ${o === current ? 'on' : ''}" data-i="${i}"><span>${esc(o)}</span><i class="radio"></i></div>`).join(''));
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (d) { closeSheet(); onPick(options[+d.dataset.i]); } });
}

export function showToast(msg, kind) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---- baris token ----
export function tokenRow(t, opts = {}) {
  const chg = tokenChange(t, 60);
  const age = fmtAge(Date.now() - t.born);
  const wl = S.watch.includes(t.id);
  const tag = t.rugged ? '<span class="tag rug">RUG</span>' : t.status === 'migrated' ? '<span class="tag mig">DEX</span>' : t.status === 'almost' ? '<span class="tag">Almost</span>' : '';
  const bond = Math.min(100, (t.mc / 69000) * 100);
  return `<div class="row" data-open="${t.id}">
    ${avatar(t)}
    <div class="grow">
      <div class="nm">${esc(t.sym)} <small>${esc(t.name)}</small> ${tag}</div>
      <div class="sub"><span>${age}</span><span>👥 ${fmtNum(t.holders)}</span><span>TX ${fmtNum(t.txs)}</span><span class="${cls(chg)}">${fmtPct(chg)}</span></div>
      ${opts.bond ? `<div class="bar" style="margin-top:6px"><i style="width:${bond}%"></i></div>` : ''}
    </div>
    <div class="right">
      <div class="sub" style="justify-content:flex-end;margin:0">MC <span class="mcv" style="color:var(--txt)">${fmtUsd(t.mc)}</span></div>
      <div class="sub" style="justify-content:flex-end;margin:0">V ${fmtUsd(t.vol)}</div>
      ${opts.quick ? `<button class="qb" data-quick="${t.id}">${I.bolt} ${S.quick}</button>` : ''}
      ${opts.star ? `<div class="star ${wl ? 'on' : ''}" data-star="${t.id}">${wl ? '★' : '☆'}</div>` : ''}
    </div>
  </div>`;
}
export { toggleWatch, tokens };
