// Riwayat nilai akun (Total Assets) + grafik area bertitik untuk kartu aset di Portfolio.
// Titik dicatat selama app terbuka, disimpan per akun di localStorage, dan makin lama makin dijarangkan.
import { S, portfolio, subscribe } from './engine.js';
import * as cloud from './cloud.js';

export const RANGES = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, All: Infinity };
const SAMPLE_MS = 15000, SAVE_MS = 60000, MAX_PTS = 6000;
// [umur maksimum, jarak minimum antar titik]. Titik tiap 15 dtk untuk 1 jam terakhir, lalu 1 mnt, 10 mnt, 1 jam, 6 jam.
export const TIERS = [[36e5, 0], [864e5, 6e4], [7 * 864e5, 6e5], [30 * 864e5, 36e5], [Infinity, 216e5]];

// Riwayat dipisah per akun dan per wallet aktif, karena total aset tiap wallet berbeda.
// Titik: { t: waktu (ms), v: total aset (SOL), k: modal bersih (SOL) }. PnL = v - k, jadi kirim dana tidak dihitung rugi.
let cur = { key: '', arr: [] }, lastT = 0, lastSave = 0, dirty = false;
const keyNow = () => { const u = cloud.getUser(); return 'rift.eqh.v1.' + (u ? u.id : 'local') + '.' + (S.wallet || 0); };

export function compact(arr, now) {
  const out = [];
  let last = -Infinity;
  for (const p of arr) {
    const age = now - p.t, gap = TIERS.find(([m]) => age <= m)[1];
    if (p.t - last >= gap) { out.push(p); last = p.t; }
  }
  return out.length > MAX_PTS ? out.slice(-MAX_PTS) : out;
}

function flush() {
  if (!dirty || !cur.key) return;
  dirty = false;
  try { localStorage.setItem(cur.key, JSON.stringify(cur.arr.map((p) => [p.t, p.v, p.k]))); } catch (e) { /* penyimpanan penuh atau diblokir */ }
}
function ensure() {
  const k = keyNow();
  if (cur.key === k) return;
  flush(); // simpan akun sebelumnya sebelum pindah
  let arr = [];
  try {
    const o = JSON.parse(localStorage.getItem(k) || '[]');
    if (Array.isArray(o)) arr = o.filter((r) => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1])).map((r) => ({ t: r[0], v: r[1], k: Number.isFinite(r[2]) ? r[2] : S.startBalance }));
  } catch (e) { /* data rusak: mulai baru */ }
  arr.sort((a, b) => a.t - b.t);
  cur = { key: k, arr }; dirty = false;
}

function sample() {
  const now = Date.now();
  if (now - lastT < SAMPLE_MS) return;
  lastT = now;
  ensure();
  const total = portfolio().total;
  if (!Number.isFinite(total)) return;
  const a = cur.arr;
  if (a.length && now <= a[a.length - 1].t) return; // jam mundur: lewati
  a.push({ t: now, v: +total.toFixed(6), k: +S.startBalance.toFixed(6) });
  dirty = true;
  if (now - lastSave > SAVE_MS) { cur.arr = compact(a, now); lastSave = now; flush(); }
}

subscribe((type) => { if (type === 'tick') sample(); });
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
}

// Deret untuk satu rentang. `live` = titik terkini (nilai di layar), selalu jadi titik terakhir.
export function series(range, live) {
  ensure();
  const span = RANGES[range], since = span === Infinity ? -Infinity : live.t - span;
  const a = cur.arr;
  let i = 0;
  while (i < a.length && a[i].t < since) i++;
  const out = [];
  if (i > 0) out.push({ ...a[i - 1], t: since }); // titik sebelum jendela jadi garis dasar PnL
  for (; i < a.length; i++) if (a[i].t < live.t) out.push(a[i]);
  out.push(live);
  return out;
}

// ---------- Format tanggal saat menggeser grafik ----------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtScrub(range, ts) {
  const d = new Date(ts), md = MON[d.getMonth()] + ' ' + d.getDate();
  if (range === 'All') return md + ', ' + d.getFullYear();
  if (range === '30d') return md;
  const h = d.getHours() % 12 || 12, ap = d.getHours() < 12 ? 'AM' : 'PM';
  return range === '7d' ? `${md} ${h} ${ap}` : `${md} ${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
}

// Indeks titik terdekat dengan posisi x (xs urut naik).
export function nearest(xs, x) {
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m; else hi = m; }
  return xs.length && Math.abs(xs[lo] - x) <= Math.abs(xs[hi] - x) ? lo : hi;
}

// ---------- Gambar ----------
function curve(c, xy, smooth) {
  c.moveTo(xy[0][0], xy[0][1]);
  if (!smooth) { for (let i = 1; i < xy.length; i++) c.lineTo(xy[i][0], xy[i][1]); return; }
  // kubik monoton: halus tanpa melampaui nilai tertinggi/terendah
  const n = xy.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = xy[i + 1][0] - xy[i][0]; m[i] = dx[i] ? (xy[i + 1][1] - xy[i][1]) / dx[i] : 0; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!m[i]) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  for (let i = 0; i < n - 1; i++) {
    if (!dx[i]) { c.lineTo(xy[i + 1][0], xy[i + 1][1]); continue; }
    const h = dx[i] / 3;
    c.bezierCurveTo(xy[i][0] + h, xy[i][1] + t[i] * h, xy[i + 1][0] - h, xy[i + 1][1] - t[i + 1] * h, xy[i + 1][0], xy[i + 1][1]);
  }
}

// o: { up: naik?, idx: indeks yang sedang digeser (-1 = tidak ada) }. Mengembalikan posisi x tiap titik (px CSS).
export function drawEquity(cv, pts, o = {}) {
  // Ukuran dikunci lewat style inline + diberi batas atas. Tanpa ini, bila CSS belum terpakai, ukuran bitmap
  // (cv.width) ikut menjadi ukuran tampilan, lalu dibaca lagi di gambar berikutnya dan membesar terus.
  if (!cv.style.width) { cv.style.display = 'block'; cv.style.width = '100%'; cv.style.height = '150px'; }
  const dpr = Math.min(window.devicePixelRatio || 1, 3), W = Math.min(cv.clientWidth, 2400), H = Math.min(cv.clientHeight, 600);
  if (!W || !H) return [];
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const cs = getComputedStyle(cv), flat = pts.length < 2;
  const col = flat ? '#6b6b6b' : (o.up ? (cs.getPropertyValue('--up').trim() || '#2fbf71') : (cs.getPropertyValue('--dn').trim() || '#ff6b81'));
  const padX = 6, padT = 16, padB = 12, w = W - padX * 2, h = H - padT - padB;
  let xy;
  if (flat) xy = [[padX, padT + h * 0.55], [W - padX, padT + h * 0.55]];
  else {
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; }
    if (hi - lo < Math.abs(hi) * 1e-4 + 1e-9) { const m = (Math.abs(hi) || 1) * 0.005; lo -= m; hi += m; }
    const t0 = pts[0].t, dt = pts[pts.length - 1].t - t0;
    xy = pts.map((p, i) => [padX + (dt > 0 ? (p.t - t0) / dt : i / (pts.length - 1)) * w, padT + (1 - (p.v - lo) / (hi - lo)) * h]);
  }
  const cx = !flat && o.idx >= 0 && xy[o.idx] ? xy[o.idx][0] : Infinity;
  // titik-titik di bawah garis (yang setelah kursor dipudarkan)
  let seg = 0;
  const yAt = (x) => {
    while (seg < xy.length - 2 && xy[seg + 1][0] < x) seg++;
    const [x0, y0] = xy[seg], [x1, y1] = xy[seg + 1];
    return x1 === x0 ? y1 : y0 + (y1 - y0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  };
  const gap = 9;
  c.fillStyle = '#fff';
  for (let x = padX + 2; x <= W - padX; x += gap) {
    c.globalAlpha = x > cx ? 0.07 : 0.2;
    for (let y = Math.ceil((yAt(x) + 6) / gap) * gap; y < H - 2; y += gap) c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
  // garis
  c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col;
  const smooth = xy.length >= 3 && xy.length <= 120;
  const stroke = (alpha, clipX) => {
    c.save();
    if (clipX != null) { c.beginPath(); c.rect(0, 0, clipX, H); c.clip(); }
    c.globalAlpha = alpha; c.beginPath(); curve(c, xy, smooth); c.stroke();
    c.restore();
  };
  if (flat) { c.setLineDash([2, 6]); stroke(0.7); c.setLineDash([]); return []; }
  const dot = (p, halo) => {
    c.fillStyle = col;
    if (halo) { c.globalAlpha = 0.18; c.beginPath(); c.arc(p[0], p[1], 9, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.beginPath(); c.arc(p[0], p[1], 4.5, 0, 7); c.fill();
  };
  if (cx === Infinity) { stroke(1); dot(xy[xy.length - 1], true); }
  else {
    stroke(0.25); stroke(1, cx);
    c.globalAlpha = 0.55; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, H); c.stroke();
    dot(xy[o.idx], false);
  }
  c.globalAlpha = 1;
  return xy.map((p) => p[0]);
}

// Geser jari (atau arahkan mouse) di atas grafik. onMove(idx) dipanggil tiap pindah titik, onEnd() saat dilepas.
export function attachScrub(cv, { xs, onMove, onEnd }) {
  let drag = false;
  const at = (e) => { const x = xs(); if (x.length < 2) return; onMove(nearest(x, e.clientX - cv.getBoundingClientRect().left)); };
  const end = () => { if (drag || hover) { drag = false; hover = false; onEnd(); } };
  let hover = false;
  cv.addEventListener('pointerdown', (e) => { if (xs().length < 2) return; drag = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ } at(e); });
  cv.addEventListener('pointermove', (e) => { if (drag) at(e); else if (e.pointerType === 'mouse') { hover = true; at(e); } });
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') end(); });
  return { active: () => drag || hover };
}
