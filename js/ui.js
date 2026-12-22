// Komponen UI bersama: ikon, avatar pixel, sheet, toast, kartu token.
import { S, tokenChange } from './engine.js';
import { fmtUsd, fmtPct, fmtAge, fmtNum, cls, esc, mulberry32, hashStr } from './util.js';
import { platformLogo } from './platforms.js';
export { hashStr };

const st = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const fl = (d) => `<svg viewBox="0 0 24 24" fill="currentColor">${d}</svg>`;
export const I = {
  discover: st('<path d="M4 20l4.5-12L20 4l-4.5 12z"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
  trenches: st('<path d="M12 3c-4 0-7 3-7 7v4l-1.5 3.5L6 17l1 3h10l1-3 2.5.5L19 14v-4c0-4-3-7-7-7z"/><path d="M9 11h6v3H9z"/>'),
  track: st('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  traders: st('<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4v2a3 3 0 003 3M16 6h4v2a3 3 0 01-3 3M12 13v4M8 20h8"/>'),
  portfolio: fl('<circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.8-4.2 4.2-6.5 8.5-6.5s7.700 2.300 8.500 6.500z"/>'),
  search: st('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  back: st('<path d="M15 5l-7 7 7 7"/>', 'stroke-width="2.2"'),
  star: st('<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900 6.800 19.700l1-5.900L3.500 9.700l5.900-.8z"/>'),
  bell: st('<path d="M6 17v-6a6 6 0 0112 0v6l1.500 2h-15z"/><path d="M10 21.500h4"/>'),
  bellOff: st('<path d="M6 17v-6a6 6 0 019-5.200M18 11v6l1.500 2h-15M10 21.500h4M3 3l18 18"/>'),
  share: st('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'),
  filter: st('<path d="M3 5h18l-7 8.500V20l-4-2v-4.500z"/>'),
  pause: fl('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'),
  list: st('<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="5" width="7" height="2" rx="1"/><rect x="13" y="9" width="5" height="2" rx="1"/><rect x="4" y="14" width="7" height="6" rx="1.500"/><rect x="13" y="15" width="7" height="2" rx="1"/>'),
  bolt: fl('<path d="M13.500 2L4.500 13.500H11L10 22l9-11.500h-6.500z"/>'),
  gear: st('<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
  hex: st('<path d="M12 3l7.500 4.300v8.400L12 20l-7.500-4.300V7.300z"/><circle cx="12" cy="11.500" r="2.200"/>'),
  chevR: st('<path d="M9 5l7 7-7 7"/>'),
  chevD: st('<path d="M5 9l7 7 7-7"/>', 'stroke-width="2.4"'),
  swap: st('<path d="M5 8h13l-3-3M19 16H6l3 3"/>'),
  copy: st('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>'),
  eye: st('<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  plus: st('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2"'),
  more: fl('<circle cx="6" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="18" cy="12" r="1.800"/>'),
  clock: st('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  gift: st('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2-4-6-4-6-1.500S10 8 12 8zM12 8c2-4 6-4 6-1.500S14 8 12 8z"/>'),
  wallet: st('<path d="M4 7a2 2 0 012-2h11v3"/><rect x="3" y="7" width="18" height="13" rx="2.500"/><circle cx="16.500" cy="13.500" r="1.200" fill="currentColor"/>'),
  shield: st('<path d="M12 3l8 3v6c0 4.500-3.500 8-8 9-4.500-1-8-4.500-8-9V6z"/><path d="M12 8v6M10 11h4"/>'),
  sliders: st('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  ban: st('<circle cx="12" cy="12" r="9"/><path d="M5.600 5.600l12.800 12.800"/>'),
  help: st('<path d="M5 9h2l2 2-2 2H5zM4 18a4 4 0 014-4"/><circle cx="16" cy="9" r="5"/>'),
  info: st('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>'),
  x: fl('<path d="M17.800 3h3l-6.600 7.600L22 21h-6.100l-4.800-6.200L5.600 21h-3l7.100-8.100L2 3h6.200l4.300 5.700zm-1.100 16.200h1.700L7.400 4.700H5.600z"/>'),
  globe: st('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  heart: st('<path d="M12 20s-7.500-4.600-7.500-10A4.500 4.500 0 0112 7.500 4.500 4.500 0 0119.500 10c0 5.400-7.500 10-7.500 10z"/>'),
  repeat: st('<path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4"/>'),
  users: st('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.7-3.500 3.200-5.500 6.500-5.500s5.800 2 6.500 5.500M17 5a3 3 0 010 6M18 14.500c2 .6 3.200 2.500 3.500 5.500"/>'),
  trophy: st('<path d="M8 4h8v5a4 4 0 01-8 0zM12 13v4M8 20h8"/>'),
  hour: st('<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>'),
  pen: st('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
  cal: st('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'),
  check: st('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 'stroke-width="2.4"'),
  link: st('<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>'),
  tg: fl('<path d="M21 4L3 11l5 2 2 6 3-4 5 4zM8 13l9-6"/>'),
  fire: fl('<path d="M12 2s5 4 5 9a5 5 0 01-10 0c0-2 1-3 1.500-4C9 8 10 9 10.500 9 10 6 12 2 12 2z"/>'),
  sol: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M6 16h13l-2 2.500H4zM6 5.500h13l-2 2.500H4zM6 10.700h13l-2 2.500H4z"/></svg>',
  cube: st('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M12 12l8-4.500M12 12L4 7.500M12 12v9"/>'),
  grid: st('<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>'),
  trend: st('<path d="M3 17l6-6 4 4 8-9"/>'),
  scan: st('<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M8 12h8"/>'),
  lock: st('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  trash: st('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  listfilter: st('<circle cx="12" cy="12" r="9"/><path d="M8 9.500h8M9.500 12.500h5M11 15.500h2"/>'),
};
export const LOGO = 'assets/logo.png';
// Avatar bawaan pemain (pixel-art) sebelum memilih foto sendiri
export const DEFAULT_PFP = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="1" height="1" fill="#f2b84b"/><rect x="6" y="2" width="1" height="1" fill="#f2b84b"/><rect x="8" y="2" width="1" height="1" fill="#f2b84b"/><rect x="10" y="2" width="1" height="1" fill="#f2b84b"/><rect x="4" y="3" width="1" height="1" fill="#f2b84b"/><rect x="5" y="3" width="1" height="1" fill="#f2b84b"/><rect x="6" y="3" width="1" height="1" fill="#f2b84b"/><rect x="7" y="3" width="1" height="1" fill="#f2b84b"/><rect x="8" y="3" width="1" height="1" fill="#f2b84b"/><rect x="9" y="3" width="1" height="1" fill="#f2b84b"/><rect x="10" y="3" width="1" height="1" fill="#f2b84b"/><rect x="3" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="4" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="5" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="6" width="1" height="1" fill="#fff"/><rect x="5" y="6" width="1" height="1" fill="#fff"/><rect x="6" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="6" width="1" height="1" fill="#fff"/><rect x="10" y="6" width="1" height="1" fill="#fff"/><rect x="11" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="6" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="7" width="1" height="1" fill="#fff"/><rect x="5" y="7" width="1" height="1" fill="#1a1030"/><rect x="6" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="7" width="1" height="1" fill="#fff"/><rect x="10" y="7" width="1" height="1" fill="#1a1030"/><rect x="11" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="7" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="8" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="9" width="1" height="1" fill="#5b32c4"/><rect x="5" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="9" width="1" height="1" fill="#5b32c4"/><rect x="11" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="9" width="1" height="1" fill="#8b5cf6"/><rect x="2" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="10" width="1" height="1" fill="#5b32c4"/><rect x="6" y="10" width="1" height="1" fill="#5b32c4"/><rect x="7" y="10" width="1" height="1" fill="#5b32c4"/><rect x="8" y="10" width="1" height="1" fill="#5b32c4"/><rect x="9" y="10" width="1" height="1" fill="#5b32c4"/><rect x="10" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="13" y="10" width="1" height="1" fill="#8b5cf6"/><rect x="3" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="6" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="7" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="8" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="9" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="12" y="11" width="1" height="1" fill="#8b5cf6"/><rect x="4" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="5" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="10" y="12" width="1" height="1" fill="#8b5cf6"/><rect x="11" y="12" width="1" height="1" fill="#8b5cf6"/></svg>';

// ---- avatar pixel-art deterministik ----
const avCache = new Map();
export function pixelSrc(seed, hue = 270) {
  const key = seed + ':' + hue;
  if (avCache.has(key)) return avCache.get(key);
  const r = mulberry32(seed | 0);
  const c = document.createElement('canvas'); c.width = c.height = 10;
  const g = c.getContext('2d');
  const bg = `hsl(${hue} 45% 14%)`, a = `hsl(${hue} 80% 60%)`, b = `hsl(${(hue + 45) % 360} 85% 68%)`, d = `hsl(${(hue + 180) % 360} 70% 80%)`;
  g.fillStyle = bg; g.fillRect(0, 0, 10, 10);
  for (let y = 1; y < 9; y++) for (let x = 1; x < 5; x++) {
    const v = r();
    if (v > 0.45) { g.fillStyle = v > 0.9 ? d : v > 0.7 ? b : a; g.fillRect(x, y, 1, 1); g.fillRect(9 - x, y, 1, 1); }
  }
  g.fillStyle = '#000'; g.fillRect(3, 3, 1, 2); g.fillRect(6, 3, 1, 2);
  g.fillStyle = '#fff'; g.fillRect(3, 3, 1, 1); g.fillRect(6, 3, 1, 1);
  const u = c.toDataURL(); avCache.set(key, u); return u;
}
export function avatar(t, size = '', extra = '') {
  const src = pixelSrc(t.seed ?? hashStr(t.sym || t.handle || 'x'), t.hue ?? 270);
  const k = t.rugged ? 'rug' : t.status === 'migrated' ? 'mig' : '';
  const logo = platformLogo(t.launchpad);
  const badge = logo ? `<span class="cb pf" title="${esc(t.launchpad)}"><img src="${logo}" alt=""></span>` : '<span class="cb"><i></i></span>';
  return `<div class="av ${size} ${k} ${extra}"><img src="${src}" alt="">${size.includes('xs') || size.includes('round') ? '' : badge}</div>`;
}
export function userAvatar(u, size = 'round s') {
  if (u.me && S.avatar) return `<div class="av ${size}" style="box-shadow:none;border-color:#2a2a2a"><img src="${S.avatar}" alt="" style="image-rendering:auto"></div>`;
  return `<div class="av ${size}" style="box-shadow:none;border-color:#2a2a2a"><img src="${pixelSrc(hashStr(u.handle || u.sym || 'u'), u.hue ?? 280)}" alt=""></div>`;
}

const SPARK = '<path d="M0-7c.6 4.200 2.800 6.400 7 7-4.200.6-6.400 2.800-7 7-.6-4.200-2.800-6.400-7-7 4.200-.6 6.400-2.800 7-7z"/>';
export function emptyIllo() {
  return `<svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true"><ellipse cx="60" cy="88" rx="34" ry="4" fill="#161616"/><circle cx="76" cy="26" r="15" fill="#8b5cf6"/>
    <path d="M60 30l7.500 15.200 16.800 2.400-12.100 11.800 2.900 16.700L60 67.200l-15.100 7.900 2.900-16.700-12.100-11.800 16.800-2.400z" fill="#2c2c2c" stroke="#3a3a3a"/><circle cx="60" cy="55" r="3.500" fill="#d9d9d9"/>
    <g fill="#5a5a5a" transform="translate(30 30) scale(.45)">${SPARK}</g><g fill="#6b6b6b" transform="translate(98 78) scale(.4)">${SPARK}</g></svg>`;
}
export function emptyChartIllo() {
  return `<svg viewBox="0 0 130 110" width="130" height="110" aria-hidden="true"><ellipse cx="62" cy="100" rx="44" ry="4" fill="#161616"/><circle cx="84" cy="22" r="14" fill="#8b5cf6"/>
    <rect x="28" y="22" width="72" height="72" rx="13" fill="#262626" stroke="#333"/>
    <g stroke-linecap="round"><path d="M46 42v34" stroke="#777" stroke-width="2.500"/><rect x="41.500" y="50" width="9" height="18" rx="3" fill="#8a8a8a"/>
    <path d="M64 36v46" stroke="#a78bfa" stroke-width="2.500"/><rect x="59.500" y="42" width="9" height="30" rx="3" fill="#a78bfa"/>
    <path d="M82 46v36" stroke="#cfcfcf" stroke-width="2.500"/><rect x="77.500" y="56" width="9" height="16" rx="3" fill="#e6e6e6"/></g>
    <g fill="#5a5a5a" transform="translate(21 28) scale(.45)">${SPARK}</g><g fill="#6b6b6b" transform="translate(108 86) scale(.4)">${SPARK}</g></svg>`;
}
export function emptyWalletIllo() {
  return `<svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true"><ellipse cx="60" cy="90" rx="30" ry="3.500" fill="#141414"/><circle cx="77" cy="27" r="14" fill="#84e32a"/>
    <rect x="30" y="32" width="58" height="26" rx="7" fill="#383838"/><rect x="26" y="38" width="68" height="46" rx="11" fill="#2c2c2c"/>
    <rect x="75" y="55" width="21" height="14" rx="7" fill="#dcdcdc"/><circle cx="83" cy="62" r="2.200" fill="#84e32a"/>
    <g fill="#d6efdc" transform="translate(22 24) scale(.5)">${SPARK}</g><g fill="none" stroke="#7a7a7a" stroke-width="1.500" transform="translate(100 78) scale(.42)">${SPARK}</g></svg>`;
}
export function emptyState(msg = 'No Data', art = emptyIllo) {
  return `<div class="empty">${art()}<div>${esc(msg)}</div></div>`;
}

// Grafik garis selebar layar dengan isian titik-titik. Hijau bila titik akhir >= 0, merah bila rugi.
export function areaChart(pts) {
  const W = 390, H = 150, lo = Math.min(...pts), hi = Math.max(...pts), flat = hi - lo < 1e-9;
  const color = pts[pts.length - 1] < -0.005 ? 'var(--dn)' : 'var(--up)', pid = pts[pts.length - 1] < -0.005 ? 'acdn' : 'acup';
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * (W - 14), flat ? H / 2 : H - 10 - ((v - lo) / (hi - lo)) * (H - 24)]);
  const line = xy.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('');
  const [ex, ey] = xy[xy.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="PnL chart"><defs><pattern id="${pid}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${color}" opacity=".38"/></pattern></defs>
    <path d="${line}L${ex.toFixed(1)} ${H}L0 ${H}Z" fill="url(#${pid})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="8" fill="${color}" opacity=".18"/><circle cx="${ex}" cy="${ey}" r="4.500" fill="${color}"/></svg>`;
}

// ---- sheet ----
const sheets = () => document.getElementById('sheets');
export function openSheet(html, onMount) {
  const el = sheets();
  el.innerHTML = '<div class="scrim" data-close></div><div class="sheet"><div class="grab"></div>' + html + '</div>';
  el.classList.remove('open'); void el.offsetWidth; el.classList.add('open');
  el.onclick = (e) => { if (e.target.closest('[data-close]')) closeSheet(); };
  const sh = el.querySelector('.sheet');
  enableSwipeClose(el, sh);
  if (onMount) onMount(sh);
  return sh;
}
// Seret sheet ke bawah untuk menutup (sentuh). Hanya aktif bila isi sheet ada di posisi paling atas,
// jadi menggulir isi yang panjang tetap normal. Lewat ~30% tinggi atau gerakan cepat = tutup, selain itu kembali.
function enableSwipeClose(el, sh) {
  const scrim = el.querySelector('.scrim');
  let y0 = 0, t0 = 0, dy = 0, armed = false, active = false;
  sh.addEventListener('touchstart', (e) => {
    armed = false; active = false;
    if (e.touches.length !== 1 || e.target.closest('input,textarea,select')) return;
    y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0;
    armed = sh.scrollTop <= 0 || !!e.target.closest('.grab');
  }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (!armed) return;
    const d = e.touches[0].clientY - y0;
    if (!active) { if (d > 8) active = true; else { if (d < -8) armed = false; return; } }
    e.preventDefault();
    dy = Math.max(0, d);
    sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`;
    scrim.style.transition = 'none'; scrim.style.opacity = String(Math.max(0, 1 - dy / sh.offsetHeight));
  }, { passive: false });
  const end = () => {
    if (!active) return;
    active = false; armed = false;
    const fast = dy / Math.max(1, Date.now() - t0) > 0.6 && dy > 40;
    sh.style.transition = ''; scrim.style.transition = '';
    sh.style.transform = ''; scrim.style.opacity = '';
    if (dy > sh.offsetHeight * 0.3 || fast) closeSheet();
  };
  sh.addEventListener('touchend', end);
  sh.addEventListener('touchcancel', end);
}
export function closeSheet() {
  const el = sheets(); el.classList.remove('open');
  setTimeout(() => { if (!el.classList.contains('open')) el.innerHTML = ''; }, 260);
}
export function selectSheet(title, options, current, onPick, sub) {
  const sh = openSheet(`<div class="sh-t">${esc(title)}</div>` + options.map((o, i) => `<div class="opt ${o === current ? 'on' : ''}" data-i="${i}"><span>${esc(o)}${sub && sub[i] ? `<small>${esc(sub[i])}</small>` : ''}</span><i class="radio"></i></div>`).join(''));
  sh.addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (d) { closeSheet(); onPick(options[+d.dataset.i]); } });
}
export function showToast(msg, kind) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
export const chainBadge = () => `<span class="cdot">${I.sol.replace('<svg', '<svg width="12" height="12"')}</span>`;

// ---- kartu token gaya Trenches ----
export function tokenCard(t) {
  const age = Date.now() - t.born;
  const ageC = age < 60e3 ? '' : age < 3600e3 ? 'o' : 'g';
  const buys = t.buys, tot = Math.max(1, t.buys + t.sells);
  const fees = (t.vol * 0.01 / 150).toFixed(t.vol > 1e4 ? 2 : 3);
  const sn = t.snipers, bp = Math.round(t.bundlers), ins = Math.round(t.risk * 12);
  const fresh = Math.round(8 + t.risk * 30);
  const social = (t.social.x ? I.x : '') + (t.social.web ? I.globe : '') + (t.social.tg ? I.tg : '') + I.search;
  const tag = t.rugged ? '<span class="tag rug">RUG</span>' : '';
  return `<div class="tk" data-open="${t.id}">
    ${avatar(t)}
    <div class="tkb">
      <div class="l1"><div class="nm">${esc(t.sym)}<small>${esc(t.name)}</small> ${tag}</div><div class="kv1">MC<b>${fmtUsd(t.mc)}</b></div></div>
      <div class="l2"><div><span class="age ${ageC}">${fmtAge(age)}</span><span class="ics">${social}</span></div><div class="kv1">V<b style="font-size:14px">${fmtUsd(t.vol)}</b></div></div>
      <div class="l3"><div class="g"><span>${I.users}${fmtNum(t.holders)}</span><span>${I.trophy}0</span><span>${I.hour}${sn}/${fmtNum(Math.max(10, Math.round(t.holders * 2.4)))}</span></div>
        <div class="g"><span>F≡${fees}</span><span class="txb" style="--bp:${(buys / tot) * 100}%">TX ${fmtNum(t.txs)}</span></div></div>
      <div class="l4"><div class="sts">
        <i class="up">${I.users.replace('<svg', '<svg style="width:12px;height:12px"')}${fresh}%</i>
        <i style="color:#5aa9ff">${I.cube}DS</i>
        <i class="${bp > 6 ? 'dn' : 'up'}">${I.bolt.replace('<svg', '<svg style="width:12px;height:12px"')}${Math.min(bp, 40)}%</i>
        <i class="${ins > 6 ? 'dn' : 'up'}">${I.grid.replace('<svg', '<svg style="width:12px;height:12px"')}${ins}%</i>
        <span class="sep">|</span><span class="tax">Tax ${t.tax ? t.tax + '%' : '1.25%'} ›</span></div>
        <button class="qb" data-quick="${t.id}">${I.bolt}${S.quick}</button></div>
    </div></div>`;
}
export function discoverRow(t, i) {
  const chg = tokenChange(t, 3600 > t.candles.length ? t.candles.length : 3600);
  const age = fmtAge(Date.now() - t.born);
  return `<div class="dr" data-open="${t.id}"><div class="c1">${avatar(t)}<div style="min-width:0"><div class="nmx">${esc(t.sym)}<span class="agep ${age.endsWith('d') ? '' : 'og'}">${age}</span></div><span class="hype">${I.fire.replace('<svg', '<svg width="12" height="12" style="display:inline;vertical-align:-1px"')} ${Math.max(1, Math.round(t.txs / 4 + t.holders / 3))}</span></div></div>
    <div class="c2"><b>${fmtUsd(t.vol)}</b><small>${fmtNum(t.txs)}</small></div>
    <div class="c3"><b>${fmtUsd(t.mc)}</b><small class="${cls(chg)}">${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%</small></div></div>`;
}
