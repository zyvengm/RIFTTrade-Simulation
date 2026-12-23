// Chart candle Canvas 2D: panel utama + VOL / MACD / KDJ / RSI / StochRSI, legenda indikator seperti referensi.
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
function rsi(a, n) {
  const out = a.map(() => null); let g = 0, l = 0;
  for (let i = 1; i < a.length; i++) {
    const d = a[i] - a[i - 1];
    if (i <= n) { g += Math.max(0, d); l += Math.max(0, -d); if (i === n) out[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
    else { g = (g * (n - 1) + Math.max(0, d)) / n; l = (l * (n - 1) + Math.max(0, -d)) / n; out[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
  }
  return out;
}
// Parabolic SAR: tiap titik { v, up } (up = tren naik).
function sar(c, step = 0.02, max = 0.2) {
  const out = c.map(() => null);
  if (c.length < 3) return out;
  let up = c[1].c >= c[0].c, af = step, ep = up ? c[0].h : c[0].l, s = up ? c[0].l : c[0].h;
  for (let i = 1; i < c.length; i++) {
    s += af * (ep - s);
    if (up) {
      s = Math.min(s, c[i - 1].l, i > 1 ? c[i - 2].l : c[i - 1].l);
      if (c[i].l < s) { up = false; s = ep; ep = c[i].l; af = step; } else if (c[i].h > ep) { ep = c[i].h; af = Math.min(max, af + step); }
    } else {
      s = Math.max(s, c[i - 1].h, i > 1 ? c[i - 2].h : c[i - 1].h);
      if (c[i].h > s) { up = true; s = ep; ep = c[i].h; af = step; } else if (c[i].l < ep) { ep = c[i].l; af = Math.min(max, af + step); }
    }
    out[i] = { v: s, up };
  }
  return out;
}
// KDJ (9,3,3)
function kdj(c, n = 9) {
  let k = 50, d = 50; const K = [], D = [], J = [];
  c.forEach((x, i) => {
    let hh = -Infinity, ll = Infinity;
    for (let j = Math.max(0, i - n + 1); j <= i; j++) { if (c[j].h > hh) hh = c[j].h; if (c[j].l < ll) ll = c[j].l; }
    const rsv = hh === ll ? 50 : ((x.c - ll) / (hh - ll)) * 100;
    k = (2 / 3) * k + rsv / 3; d = (2 / 3) * d + k / 3;
    K.push(k); D.push(d); J.push(3 * k - 2 * d);
  });
  return { K, D, J };
}
// Stochastic RSI (14, 14, 3, 3)
function stochRsi(closes, n = 14, ks = 3, ds = 3) {
  const r = rsi(closes, n);
  const st = r.map((v, i) => {
    if (v == null) return null;
    const w = r.slice(Math.max(0, i - n + 1), i + 1).filter((x) => x != null);
    if (w.length < n) return null;
    const lo = Math.min(...w), hi = Math.max(...w);
    return hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100;
  });
  const smooth = (a, m) => a.map((_, i) => { const w = a.slice(Math.max(0, i - m + 1), i + 1); return w.length < m || w.some((x) => x == null) ? null : w.reduce((s, x) => s + x, 0) / m; });
  const K = smooth(st, ks);
  return { K, D: smooth(K, ds) };
}
const f2 = (v) => (v == null ? '--' : v >= 1000 ? (v / 1000).toFixed(2) + 'K' : v.toFixed(2));
const p2 = (n) => String(n).padStart(2, '0');
const fmtT = (ts) => { const d = new Date(ts); return `${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const SUBS = ['VOL', 'MACD', 'KDJ', 'RSI', 'STOCH'];
// compact = true saat panel trade terbuka: grafik sedikit lebih pendek supaya tidak tertutup panel.
export function chartHeight(ind, compact = false) { return (compact ? 275 : 300) + 84 * SUBS.filter((k) => ind[k]).length; }

export function drawChart(canvas, token, opts) {
  const { tf = 5, ind = {}, avgBuyMc = null, line = false, mig = null, compact = false } = opts || {};
  const dpr = window.devicePixelRatio || 1;
  const H = chartHeight(ind, compact); canvas.style.height = H + 'px';
  const w = canvas.clientWidth, h = H;
  if (!w) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const all = aggregate(token.candles, tf);
  const axisW = 58, plotW = w - axisW;
  const maxBars = Math.floor(plotW / 8);
  const data = all.slice(-maxBars);
  if (data.length < 1) return;
  const off = all.length - data.length;
  const step = Math.min(11, plotW / data.length);
  const X = (i) => plotW - (data.length - i - 0.5) * step;
  const bw = Math.max(2, step * 0.72);
  const closes = all.map((c) => c.c);
  g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
  const subs = SUBS.filter((k) => ind[k]);
  const subH = 84, mainH = h - subs.length * subH;
  // ---- panel utama ----
  const lines = [], legend = [];
  if (ind.MA) { [[7, '#f5d90a'], [25, '#c4b5fd']].forEach(([n, c]) => { const v = sma(closes, n); lines.push({ c, v: v.slice(off) }); legend.push([`MA${n}:${f2(v[v.length - 1])}`, c]); }); }
  if (ind.EMA) { [[5, '#f5a524'], [10, '#38bdf8'], [20, '#c084fc']].forEach(([n, c]) => { const v = ema(closes, n); lines.push({ c, v: v.slice(off) }); legend.push([`EMA${n}:${f2(v[v.length - 1])}`, c]); }); }
  const bb = ind.BOLL ? boll(closes).slice(off) : null;
  if (bb) { const l = bb[bb.length - 1]; if (l) legend.push([`BOLL:${f2(l[1])} UP:${f2(l[2])} LB:${f2(l[0])}`, '#f5d90a']); }
  const sr = ind.SAR ? sar(all).slice(off) : null;
  if (sr) { const l = sr[sr.length - 1]; if (l) legend.push([`SAR:${f2(l.v)}`, '#f5d90a']); }
  const top = 30, bot = mainH - 28;
  let lo = Infinity, hi = -Infinity;
  data.forEach((c) => { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); });
  if (bb) bb.forEach((b) => { if (b) { lo = Math.min(lo, b[0]); hi = Math.max(hi, b[2]); } });
  if (mig) { lo = Math.min(lo, mig); hi = Math.max(hi, mig); }
  const pad = (hi - lo) * 0.1 || hi * 0.01; lo -= pad; hi += pad;
  const Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (bot - top);
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.fillStyle = '#8a8a8a';
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5, y = Y(v); g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke(); g.fillText(f2(v), plotW + 6, y); }
  // garis vertikal + label waktu di bawah panel utama
  g.textAlign = 'center';
  for (let x = 34; x < plotW - 30; x += 78) {
    const i = Math.round(data.length - 0.5 - (plotW - x) / step);
    if (i < 0 || i >= data.length) continue;
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
    g.fillStyle = '#8a8a8a'; g.fillText(fmtT(data[i].t), x, mainH - 10);
  }
  g.textAlign = 'left';
  g.save(); g.globalAlpha = 0.07; g.fillStyle = '#a78bfa'; g.font = 'bold 60px system-ui'; g.textAlign = 'center'; g.fillText('RIFT', plotW / 2, (top + bot) / 2); g.restore();
  g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
  let lx = 4, ly = 12;
  legend.forEach(([t, c]) => { const tw = g.measureText(t).width + 10; if (lx + tw > plotW) { lx = 4; ly += 14; } g.fillStyle = c; g.fillText(t, lx, ly); lx += tw; });
  if (bb) ['#8b5cf6', '#f5d90a', '#8b5cf6'].forEach((col, j) => { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); let s = false; bb.forEach((b, i) => { if (!b) return; const y = Y(b[j]); s ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (s = true)); }); g.stroke(); });
  if (line) {
    g.strokeStyle = '#a78bfa'; g.lineWidth = 2; g.beginPath(); data.forEach((c, i) => (i ? g.lineTo(X(i), Y(c.c)) : g.moveTo(X(i), Y(c.c)))); g.stroke();
    g.lineTo(X(data.length - 1), bot); g.lineTo(X(0), bot); g.closePath(); const gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, 'rgba(167,139,250,.28)'); gr.addColorStop(1, 'rgba(167,139,250,0)'); g.fillStyle = gr; g.fill();
  } else data.forEach((c, i) => {
    const up = c.c >= c.o; g.strokeStyle = g.fillStyle = up ? '#3ddc84' : '#ff6b8a'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(X(i), Y(c.h)); g.lineTo(X(i), Y(c.l)); g.stroke();
    const y1 = Y(c.o), y2 = Y(c.c); g.fillRect(X(i) - bw / 2, Math.min(y1, y2), bw, Math.max(1, Math.abs(y2 - y1)));
  });
  lines.forEach((ln) => { g.strokeStyle = ln.c; g.lineWidth = 1.2; g.beginPath(); let s = false; ln.v.forEach((v, i) => { if (v == null) return; const y = Y(v); s ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (s = true)); }); g.stroke(); });
  if (sr) sr.forEach((s, i) => { if (!s || s.v < lo || s.v > hi) return; g.fillStyle = s.up ? '#3ddc84' : '#ff6b8a'; g.beginPath(); g.arc(X(i), Y(s.v), 1.8, 0, 7); g.fill(); });
  // penanda harga tertinggi / terendah pada jendela yang terlihat
  if (!line && data.length > 4) {
    let hiI = 0, loI = 0;
    data.forEach((c, i) => { if (c.h > data[hiI].h) hiI = i; if (c.l < data[loI].l) loI = i; });
    if (data[hiI].h > data[loI].l) {
      g.font = '12px system-ui, sans-serif';
      const mark = (i, v, side) => { // side -1: label di kiri titik, 1: di kanan
        const x = X(i), y = Y(v);
        g.strokeStyle = '#9a9a9a'; g.lineWidth = 1; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(x + side * 4, y); g.lineTo(x + side * 30, y); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#d4d4d4'; g.textAlign = side < 0 ? 'right' : 'left'; g.fillText(f2(v), x + side * 34, y); g.textAlign = 'left';
      };
      mark(hiI, data[hiI].h, X(hiI) > 90 ? -1 : 1);
      mark(loI, data[loI].l, X(loI) < plotW - 90 ? 1 : -1);
      g.font = '11px system-ui, sans-serif';
    }
  }
  const last = data[data.length - 1], lyy = Y(last.c);
  g.setLineDash([3, 3]); g.strokeStyle = '#bbb'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, lyy); g.lineTo(plotW, lyy); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#fff'; g.fillRect(plotW, lyy - 9, axisW, 18); g.fillStyle = '#000'; g.fillText(f2(last.c), plotW + 6, lyy);
  if (mig) { // garis Migration MC (batas migrasi bonding curve)
    const y = Y(mig), tx = 'Migration MC', lw = g.measureText(tx).width + 14, vt = (mig / 1000).toFixed(3) + 'K';
    g.strokeStyle = '#3b82f6'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke();
    g.fillStyle = '#000'; g.fillRect(4, y - 10, lw, 20); g.strokeRect(4.5, y - 9.5, lw, 19);
    g.fillRect(plotW + 2, y - 10, axisW - 4, 20); g.strokeRect(plotW + 2.5, y - 9.5, axisW - 5, 19); g.setLineDash([]);
    g.fillStyle = '#3b82f6'; g.fillText(tx, 11, y); g.fillText(vt, plotW + 6, y);
  }
  if (avgBuyMc && avgBuyMc > lo && avgBuyMc < hi) {
    const y = Y(avgBuyMc); g.strokeStyle = '#facc15'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#facc15'; g.fillText('Avg Buy', 6, y - 8);
  }
  // ---- sub panel ----
  let y0 = mainH;
  subs.forEach((k) => {
    g.strokeStyle = '#1a1a1a'; g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0); g.stroke();
    const t0 = y0 + 20, b0 = y0 + subH - 8;
    // gambar satu set garis pada panel dengan rentang [mn, mx]
    const plotLines = (sets, mn, mx) => sets.forEach(([c, v]) => { g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); let st = false; v.forEach((x, i) => { if (x == null) return; const y = t0 + (1 - (x - mn) / (mx - mn || 1)) * (b0 - t0); st ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (st = true)); }); g.stroke(); });
    const legendRow = (parts) => { let tx = 4; parts.forEach(([t, c]) => { g.fillStyle = c; g.fillText(t, tx, y0 + 10); tx += g.measureText(t).width + 10; }); };
    const lastOf = (a) => (a.length ? a[a.length - 1] : null);
    if (k === 'VOL') {
      const vmax = Math.max(...data.map((c) => c.v), 1); const lastV = data[data.length - 1].v;
      g.fillStyle = '#8a8a8a'; g.fillText('VOL:' + lastV.toFixed(2), 4, y0 + 10);
      data.forEach((c, i) => { g.fillStyle = c.c >= c.o ? 'rgba(61,220,132,.75)' : 'rgba(255,107,138,.75)'; const vh = (c.v / vmax) * (b0 - t0); g.fillRect(X(i) - bw / 2, b0 - vh, bw, vh); });
      g.fillStyle = '#8a8a8a'; g.fillText(vmax.toFixed(0), plotW + 6, t0 + 4); g.fillText('0', plotW + 6, b0);
    } else if (k === 'RSI') {
      const defs = [[6, '#f5d90a'], [12, '#c084fc'], [24, '#38bdf8']]; let tx = 4;
      const sets = defs.map(([n, c]) => ({ n, c, v: rsi(closes, n).slice(off) }));
      sets.forEach((s) => { const lv = s.v[s.v.length - 1]; const t = `RSI${s.n}:${lv == null ? '--' : lv.toFixed(2)}`; g.fillStyle = s.c; g.fillText(t, tx, y0 + 10); tx += g.measureText(t).width + 10; });
      [30, 70].forEach((lv) => { const y = t0 + (1 - lv / 100) * (b0 - t0); g.strokeStyle = 'rgba(255,255,255,.12)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke(); g.setLineDash([]); g.fillStyle = '#8a8a8a'; g.fillText(String(lv), plotW + 6, y); });
      sets.forEach((s) => { g.strokeStyle = s.c; g.lineWidth = 1.1; g.beginPath(); let st = false; s.v.forEach((v, i) => { if (v == null) return; const y = t0 + (1 - v / 100) * (b0 - t0); st ? g.lineTo(X(i), y) : (g.moveTo(X(i), y), (st = true)); }); g.stroke(); });
    } else if (k === 'KDJ') {
      const r = kdj(all), K = r.K.slice(off), D = r.D.slice(off), J = r.J.slice(off);
      const vals = [...K, ...D, ...J]; const mn = Math.min(0, ...vals), mx = Math.max(100, ...vals);
      legendRow([['KDJ(9,3,3)', '#8a8a8a'], [`K:${f2(lastOf(K))}`, '#f5d90a'], [`D:${f2(lastOf(D))}`, '#c084fc'], [`J:${f2(lastOf(J))}`, '#38bdf8']]);
      g.fillStyle = '#8a8a8a'; g.fillText(f2(mx), plotW + 6, t0 + 4); g.fillText(f2(mn), plotW + 6, b0);
      plotLines([['#f5d90a', K], ['#c084fc', D], ['#38bdf8', J]], mn, mx);
    } else if (k === 'STOCH') {
      const r = stochRsi(closes), K = r.K.slice(off), D = r.D.slice(off);
      legendRow([['StochRSI(14,14,3,3)', '#8a8a8a'], [`K:${f2(lastOf(K))}`, '#f5d90a'], [`D:${f2(lastOf(D))}`, '#c084fc']]);
      [20, 80].forEach((lv) => { const y = t0 + (1 - lv / 100) * (b0 - t0); g.strokeStyle = 'rgba(255,255,255,.12)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke(); g.setLineDash([]); g.fillStyle = '#8a8a8a'; g.fillText(String(lv), plotW + 6, y); });
      plotLines([['#f5d90a', K], ['#c084fc', D]], 0, 100);
    } else if (k === 'MACD') {
      const e12 = ema(closes, 12), e26 = ema(closes, 26);
      const dif = closes.map((_, i) => (e12[i] != null && e26[i] != null ? e12[i] - e26[i] : null));
      const dv = dif.map((v) => v ?? 0); const dea = ema(dv, 9).map((v, i) => (dif[i] == null ? null : v));
      const dd = dif.slice(off), de = dea.slice(off);
      const hist = dd.map((v, i) => (v != null && de[i] != null ? (v - de[i]) * 2 : null));
      const vals = [...dd, ...de, ...hist].filter((v) => v != null); const mx = Math.max(...vals.map(Math.abs), 1e-9);
      const ym = (t0 + b0) / 2; const YM = (v) => ym - (v / mx) * ((b0 - t0) / 2);
      g.fillStyle = '#8a8a8a'; g.fillText(`MACD  DIF:${f2(dd[dd.length - 1])}  DEA:${f2(de[de.length - 1])}`, 4, y0 + 10);
      hist.forEach((v, i) => { if (v == null) return; g.fillStyle = v >= 0 ? 'rgba(61,220,132,.8)' : 'rgba(255,107,138,.8)'; g.fillRect(X(i) - bw / 2, Math.min(YM(0), YM(v)), bw, Math.max(1, Math.abs(YM(v) - YM(0)))); });
      [['#f5d90a', dd], ['#38bdf8', de]].forEach(([c, v]) => { g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); let st = false; v.forEach((x, i) => { if (x == null) return; st ? g.lineTo(X(i), YM(x)) : (g.moveTo(X(i), YM(x)), (st = true)); }); g.stroke(); });
    }
    y0 += subH;
  });
}
