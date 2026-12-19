// Utilitas umum RIFT: PRNG, format angka, helper DOM.
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rnd = (min, max) => min + Math.random() * (max - min);
export const rint = (min, max) => Math.floor(rnd(min, max + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function fmtUsd(n, d) {
  if (n == null || isNaN(n)) return '$0';
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(2) + 'K';
  return s + '$' + a.toFixed(d ?? 2);
}
export function fmtNum(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(2) + 'K';
  return Number.isInteger(n) ? String(n) : n.toFixed(a < 10 ? 2 : 0);
}
export function fmtSol(n, d = 4) {
  return String(parseFloat(Number(n).toFixed(d)));
}
// Saldo SOL; nilai sangat kecil memakai notasi subscript: 0.0000243 -> 0.0<sub>4</sub>243
export function fmtSolSub(n) {
  const v = Number(n);
  if (!v) return '0';
  if (v >= 0.001) return fmtSol(v, v >= 100 ? 2 : 4);
  const m = v.toFixed(12).match(/^0\.(0+)(\d{1,3})/);
  return m ? '0.0<sub>' + m[1].length + '</sub>' + m[2] : '0';
}
export function fmtPrice(p) {
  if (p === 0) return '$0';
  if (p >= 1) return '$' + p.toFixed(2);
  if (p >= 0.01) return '$' + p.toFixed(4);
  // 0.0000xxxx -> $0.0{4}xxxx
  const s = p.toFixed(12);
  const m = s.match(/^0\.(0+)(\d{1,4})/);
  if (m && m[1].length >= 3) return '$0.0<sub>' + m[1].length + '</sub>' + m[2];
  return '$' + p.toFixed(6);
}
export function fmtPct(p, plus = true) {
  const s = (p >= 0 && plus ? '+' : '') + p.toFixed(Math.abs(p) >= 100 ? 0 : 2) + '%';
  return s;
}
export function fmtAge(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  return Math.floor(s / 86400) + 'd';
}
export function fmtTime(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' }) + ' ' +
    d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
}
export const cls = (n) => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function shortAddr(seed) {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789';
  const r = mulberry32(seed);
  let s = '';
  for (let i = 0; i < 8; i++) s += a[Math.floor(r() * a.length)];
  return s.slice(0, 4) + '..' + s.slice(4);
}

export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
