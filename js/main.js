// Router + shell RIFT.
import * as E from './engine.js';
import { I, showToast, LOGO } from './ui.js';
import * as discover from './screens/discover.js';
import * as trenches from './screens/trenches.js';
import * as track from './screens/track.js';
import * as traders from './screens/traders.js';
import * as portfolio from './screens/portfolio.js';
import * as token from './screens/token.js';
import * as cooking from './screens/cooking.js';
import * as settings from './screens/settings.js';
import * as rewards from './screens/rewards.js';
import * as bank from './screens/bank.js';
import * as performance from './screens/performance.js';
import * as admin from './screens/admin.js';
import { loadSolPrice } from './price.js';
import { CONFIG } from './config.js';
import * as profile from './screens/profile.js';
import * as login from './screens/login.js';
import * as cloud from './cloud.js';

const routes = { discover, trenches, track, traders, portfolio, token, cooking, settings, rewards, bank, profile, performance, admin, login };
const TABS = [['discover', 'Discover'], ['trenches', 'Trenches'], ['track', 'Track'], ['traders', 'Traders'], ['portfolio', 'Portfolio']];
const view = document.getElementById('view');
const nav = document.getElementById('nav');
let cur = null, curName = '';

function buildNav(active) {
  const hide = ['token', 'cooking', 'settings', 'rewards', 'bank', 'profile', 'performance', 'admin', 'login'].includes(active);
  nav.style.display = hide ? 'none' : 'flex';
  document.getElementById('view').classList.toggle('nonav', hide);
  nav.innerHTML = TABS.map(([k, l]) => `<a href="#/${k}" class="${k === active ? 'on' : ''}">${I[k]}<span>${l}</span></a>`).join('');
}
function route() {
  const [, name = 'trenches', ...rest] = (location.hash || '#/trenches').split('/');
  const key = routes[name] ? name : 'trenches';
  if (cloud.needsLogin() && key !== 'login') { location.hash = '#/login'; return; } // akun cloud wajib login (atau pilih main offline)
  if (cur && cur.destroy) cur.destroy();
  view.innerHTML = ''; window.scrollTo(0, 0);
  const el = document.createElement('div'); // container baru per layar supaya listener lama ikut hilang
  view.appendChild(el);
  buildNav(key); curName = key;
  cur = routes[key].mount(el, { arg: rest[0] }) || {};
}
window.addEventListener('hashchange', route);

// Delegasi klik global
document.addEventListener('click', (e) => {
  const q = e.target.closest('[data-quick]');
  if (q) { e.stopPropagation(); const r = E.buy(q.dataset.quick, E.S.quick); if (!r.ok) showToast(r.err, 'err'); return; }
  const s = e.target.closest('[data-star]');
  if (s) { e.stopPropagation(); E.toggleWatch(s.dataset.star); const on = E.S.watch.includes(s.dataset.star); s.textContent = on ? '★' : '☆'; s.classList.toggle('on', on); return; }
  const o = e.target.closest('[data-open]');
  if (o && !e.target.closest('button')) { location.hash = '#/token/' + o.dataset.open; return; }
  const g = e.target.closest('[data-go]');
  if (g) { location.hash = g.dataset.go; return; }
  const b = e.target.closest('[data-back]');
  if (b) { history.length > 1 ? history.back() : (location.hash = '#/trenches'); }
});

E.subscribe((type, data) => {
  if (type === 'toast') showToast(data.msg, data.kind);
  if (type === 'tick' && cur && cur.tick) cur.tick();
  if (type === 'state' && cur && cur.state) cur.state();
});

const px = await loadSolPrice(CONFIG.solUsd); // harga SOL asli, dipakai sepanjang sesi
E.setSolUsd(px.price, px.src);
await cloud.init(); // pulihkan sesi Supabase dan tarik saldo/posisi dari server (bila dikonfigurasi)
cloud.start();
E.start();
route();
setTimeout(() => { const sp = document.getElementById('splash'); sp.style.opacity = 0; setTimeout(() => sp.remove(), 450); }, 700);
window.RIFT = { E, LOGO }; // untuk debugging di console
