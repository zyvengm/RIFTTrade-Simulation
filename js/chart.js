// Chart candle Canvas 2D tanpa dependensi.
import { fmtUsd } from './util.js';

export function aggregate(candles, tf) {
  if (tf <= 1) return candles.slice();
  const out = []; let cur = null;
  for (const c of candles) {
    const b = Math.floor(c.t / (tf * 1000)) * tf * 1000;
    if (!cur || cur.t !== b) { cur = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }; out.push(cur); }
    else { cur.h = Math.max(cur.h, c.h); cur.l = Math.min(cur.l, c.l); cur.c = c.c; cur.v += c.v; }
  }
  return out;
}
const sma = (a, n) => a.map((_, i) => (i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((s, x) => s + x, 0) / n));
function ema(a, n) {
  const k = 2 / (n + 1); const out = []; let e = null;
  a.forEach((v, i) => { e = e == null ? v : v * k + e * (1 - k); out.push(i < n - 1 ? null : e); });
  return out;
}
function boll(a, n = 20, m = 2) {
  const mid = sma(a, n);
  return mid.map((mv, i) => {
    if (mv == null) return null;
    const sl = a.slice(i - n + 1, i + 1);
    const sd = Math.sqrt(sl.reduce((s, x) => s + (x - mv) ** 2, 0) / n);
    return [mv - m * sd, mv, mv + m * sd];
  });
}
function rsi(a, n = 14) {
  const out = a.map(() => null); let g = 0, l = 0;
  for (let i = 1; i < a.length; i++) {
    const d = a[i] - a[i - 1];
    if (i <= n) { g += Math.max(0, d); l += Math.max(0, -d); if (i === n) out[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
    else { g = (g * (n - 1) + Math.max(0, d)) / n; l = (l * (n - 1) + Math.max(0, -d)) / n; out[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
  }
  return out;
}

export function drawChart(canvas, token, opts) {
  const { tf = 5, ind = {}, avgBuyMc = null } = opts || {};
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const all = aggregate(token.candles, tf);
  const maxBars = Math.floor((w - 52) / 7);
  const data = all.slice(-maxBars);
  if (data.length < 1) return;
  const showRsi = !!ind.RSI;
  const rsiH = showRsi ? 56 : 0, volH = 44;
  const top = 8, axisW = 52, bottom = h - volH - rsiH - 4;
  const closes = all.map((c) => c.c);
  const off = all.length - data.length;
  const lines = [];
  if (ind.MA) lines.push({ c: '#f5d90a', v: sma(closes, 7).slice(off) }, { c: '#c4b5fd', v: sma(closes, 25).slice(off) });
  if (ind.EMA) lines.push({ c: '#38bdf8', v: ema(closes, 9).slice(off) }, { c: '#f472b6', v: ema(closes, 21).slice(off) });
  const bb = ind.BOLL ? boll(closes).slice(off) : null;
  let lo = Infinity, hi = -Infinity;
  data.forEach((c) => { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); });
  if (bb) bb.forEach((b) => { if (b) { lo = Math.min(lo, b[0]); hi = Math.max(hi, b[2]); } });
  const pad = (hi - lo) * 0.08 || hi * 0.01; lo -= pad; hi += pad;
  const step = Math.min(10, (w - axisW - 4) / data.length);
  const X = (i) => w - axisW - (data.length - i - 0.5) * step;
  const Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (bottom - top);
  const bw = Math.max(2, step * 0.7);
  // grid + y axis
  g.font = '10px system-ui, sans-serif'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(167,139,250,.10)'; g.fillStyle = '#8a7fa8';
  for (let k = 0; k <= 4; k++) {
    const v = lo + ((hi - lo) * k) / 4, y = Y(v);
    g.beginPath(); g.moveTo(0, y); g.lineTo(w - axisW, y); g.stroke();
    g.fillText(fmtUsd(v, 0), w - axisW + 4, y);
  }
  // watermark
  g.save(); g.globalAlpha = 0.06; g.fillStyle = '#a78bfa'; g.font = 'bold 54px system-ui'; g.textAlign = 'center';
  g.fillText('RIFT', (w - axisW) / 2, (top + bottom) / 2); g.restore();
  // bollinger
  if (bb) {
    ['#8b5cf6', '#f5d90a', '#8b5cf6'].forEach((col, j) => {
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); let s = false;
      bb.forEach((b, i) => { if (!b) return; const y = Y(b[j]); s ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (s = true)); });
      g.stroke();
    });
  }
  // volume
  const vmax = Math.max(...data.map((c) => c.v), 1);
  data.forEach((c, i) => {
    const up = c.c >= c.o; g.fillStyle = up ? 'rgba(52,211,153,.35)' : 'rgba(244,63,94,.35)';
    const vh = (c.v / vmax) * (volH - 6);
    g.fillRect(X(i) - bw / 2, bottom + 4 + (volH - 6) - vh, bw, vh);
  });
  // candles
  data.forEach((c, i) => {
    const up = c.c >= c.o; g.strokeStyle = g.fillStyle = up ? '#34d399' : '#f43f5e';
    g.lineWidth = 1; g.beginPath(); g.moveTo(X(i), Y(c.h)); g.lineTo(X(i), Y(c.l)); g.stroke();
    const y1 = Y(c.o), y2 = Y(c.c);
    g.fillRect(X(i) - bw / 2, Math.min(y1, y2), bw, Math.max(1, Math.abs(y2 - y1)));
  });
  lines.forEach((ln) => {
    g.strokeStyle = ln.c; g.lineWidth = 1.2; g.beginPath(); let s = false;
    ln.v.forEach((v, i) => { if (v == null) return; const y = Y(v); s ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (s = true)); });
    g.stroke();
  });
  // harga terakhir
  const last = data[data.length - 1], ly = Y(last.c);
  g.setLineDash([3, 3]); g.strokeStyle = '#a78bfa'; g.beginPath(); g.moveTo(0, ly); g.lineTo(w - axisW, ly); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#6d28d9'; g.fillRect(w - axisW, ly - 8, axisW, 16);
  g.fillStyle = '#fff'; g.fillText(fmtUsd(last.c, 0), w - axisW + 4, ly);
  if (avgBuyMc && avgBuyMc > lo && avgBuyMc < hi) {
    const y = Y(avgBuyMc); g.strokeStyle = '#facc15'; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(0, y); g.lineTo(w - axisW, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#facc15'; g.fillText('Avg Buy', 6, y - 7);
  }
  if (showRsi) {
    const r = rsi(closes).slice(off); const y0 = h - rsiH + 4, hh = rsiH - 10;
    g.strokeStyle = 'rgba(167,139,250,.2)';
    [30, 70].forEach((lv) => { const y = y0 + (1 - lv / 100) * hh; g.beginPath(); g.moveTo(0, y); g.lineTo(w - axisW, y); g.stroke(); });
    g.strokeStyle = '#a78bfa'; g.lineWidth = 1.2; g.beginPath(); let s = false;
    r.forEach((v, i) => { if (v == null) return; const y = y0 + (1 - v / 100) * hh; s ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (s = true)); });
    g.stroke(); g.fillStyle = '#8a7fa8'; g.fillText('RSI 14', 4, y0 + 6);
  }
}
