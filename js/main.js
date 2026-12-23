// Router + shell RIFT.
import * as E from './engine.js';
import { I, showToast, LOGO, emptyState, closeSheet } from './ui.js';
import { confirmTrade } from './tradeprefs.js';
import * as discover from './screens/discover.js';
import * as trenches from './screens/trenches.js';
import * as track from './screens/track.js';
import * as traders from './screens/traders.js';
import * as portfolio from './screens/portfolio.js';
import * as token from './screens/token.js';
import * as cooking from './screens/cooking.js';
import * as settings from './screens/settings.js';
import * as rewards from './screens/rewards.js';
import * as performance from './screens/performance.js';
import * as trader from './screens/trader.js';
import * as notify from './screens/notify.js';
import * as notifier from './notify.js';
import * as wallets from './screens/wallets.js';
import { loadSolPrice } from './price.js';
import { startTrending } from './trending.js';
import { CONFIG } from './config.js';
import * as profile from './screens/profile.js';
import * as login from './screens/login.js';
import * as cloud from './cloud.js';

const routes = { discover, trenches, track, traders, portfolio, token, cooking, settings, rewards, profile, performance, login, trader, notify, wallets, inbox: notify.inboxScreen };
const TABS = [['discover', 'Discover'], ['trenches', 'Trenches'], ['track', 'Track'], ['traders', 'Traders'], ['portfolio', 'Portfolio']];
const app = document.getElementById('app');
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const detailEl = document.getElementById('detail');
const DESK = window.matchMedia('(min-width: 1100px)'); // layout desktop: sidebar + daftar + panel detail (css/desktop.css)
const PH = '<div class="dph">' + emptyState('Select a token to open its chart and trade') + '</div>';
let cur = null, curName = '', det = null, base = 'trenches'; // cur = layar di kolom tengah, det = token di panel kanan, base = tab terakhir
const EXTRA = [['inbox', 'Notifications', I.bell], ['settings', 'Settings', I.gear], ['rewards', 'Rewards', I.gift]];

function buildNav(active) {
  const hide = ['token', 'cooking', 'settings', 'rewards', 'profile', 'performance', 'login', 'trader', 'notify', 'inbox', 'wallets'].includes(active);
  nav.classList.toggle('mhide', hide); // disembunyikan hanya di ponsel; di desktop sidebar selalu tampil
  view.classList.toggle('nonav', hide);
  nav.innerHTML = '<div class="brand"><img src="' + LOGO + '" alt="">RIFT</div>'
    + TABS.map(([k, l]) => `<a href="#/${k}" class="${k === (active === 'trader' ? 'traders' : active) ? 'on' : ''}">${I[k]}<span>${l}</span></a>`).join('')
    + '<span class="sp"></span>'
    + EXTRA.map(([k, l, ic]) => `<a href="#/${k}" class="dx ${k === active ? 'on' : ''}">${ic}<span>${l}</span></a>`).join('');
}
function route() {
  const [, name = 'trenches', ...rest] = (location.hash || '#/trenches').split('/');
  const key = routes[name] ? name : 'trenches';
  if (cloud.needsLogin() && key !== 'login') { location.hash = '#/login'; return; } // akun cloud wajib login (atau pilih main offline)
  if (DESK.matches && key === 'token') { // desktop: token di panel kanan, daftar di tengah tetap (scroll terjaga)
    if (!cur || curName === 'token' || curName === 'login') mountCenter(base);
    openDetail(rest[0]);
    return;
  }
  if (DESK.matches && det && key === curName) { closeDetail(); return; } // hanya menutup panel, daftar tidak dimuat ulang
  closeDetail();
  mountCenter(key, rest[0]);
}
function mountCenter(key, arg) {
  if (cur && cur.destroy) cur.destroy();
  view.innerHTML = ''; window.scrollTo(0, 0);
  const el = document.createElement('div'); // container baru per layar supaya listener lama ikut hilang
  view.appendChild(el);
  buildNav(key); curName = key;
  app.classList.toggle('is-login', key === 'login');
  if (key !== 'token' && key !== 'login') base = key;
  cur = routes[key].mount(el, { arg }) || {};
}
function openDetail(id) {
  if (det && det.destroy) det.destroy();
  detailEl.innerHTML = ''; detailEl.scrollTop = 0;
  const el = document.createElement('div');
  detailEl.appendChild(el);
  det = token.mount(el, { arg: id }) || {};
}
function closeDetail() {
  if (det && det.destroy) det.destroy();
  det = null;
  detailEl.innerHTML = DESK.matches ? PH : '';
}
window.addEventListener('hashchange', route);
DESK.addEventListener('change', route); // layar melewati breakpoint: susun ulang
document.addEventListener('keydown', (e) => { // Esc menutup panel detail (kecuali ada sheet terbuka)
  if (e.key === 'Escape' && det && DESK.matches && !document.getElementById('sheets').classList.contains('open')) location.hash = '#/' + base;
});

// Foto profil trader membuka profilnya. Fase capture supaya menang atas klik baris/kartu yang membungkusnya.
function openTrader(e) {
  const a = e.target.closest('[data-trader]');
  if (!a) return false;
  e.stopPropagation(); e.preventDefault();
  closeSheet();
  location.hash = '#/trader/' + a.dataset.trader;
  return true;
}
document.addEventListener('click', openTrader, true);
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-trader]')) openTrader(e); }, true);

// Delegasi klik global
document.addEventListener('click', (e) => {
  const q = e.target.closest('[data-quick]');
  if (q) { e.stopPropagation(); const id = q.dataset.quick, tk = E.tokens.get(id); confirmTrade({ side: 'buy', sym: tk ? tk.sym : '', amount: E.S.quick + ' SOL' }, () => { const r = E.buy(id, E.S.quick); if (!r.ok) showToast(r.err, 'err'); }); return; }
  const s = e.target.closest('[data-star]');
  if (s) { e.stopPropagation(); E.toggleWatch(s.dataset.star); const on = E.S.watch.includes(s.dataset.star); s.textContent = on ? '★' : '☆'; s.classList.toggle('on', on); return; }
  const o = e.target.closest('[data-open]');
  if (o && !e.target.closest('button')) { location.hash = '#/token/' + o.dataset.open; return; }
  const g = e.target.closest('[data-go]');
  if (g) { location.hash = g.dataset.go; return; }
  const b = e.target.closest('[data-back]');
  if (b) {
    if (det && b.closest('#detail')) { location.hash = '#/' + base; return; } // desktop: tombol kembali menutup panel
    history.length > 1 ? history.back() : (location.hash = '#/trenches');
  }
});

E.subscribe((type, data) => {
  if (type === 'toast' && notifier.popupAllowed(data.msg)) showToast(data.msg, data.kind);
  if (type === 'tick') { if (cur && cur.tick) cur.tick(); if (det && det.tick) det.tick(); }
  if (type === 'state') { if (cur && cur.state) cur.state(); if (det && det.state) det.state(); }
});

const px = await loadSolPrice(CONFIG.solUsd); // harga SOL asli, dipakai sepanjang sesi
E.setSolUsd(px.price, px.src);
await cloud.init(); // pulihkan sesi Supabase dan tarik saldo/posisi dari server (bila dikonfigurasi)
cloud.start();
E.start();
startTrending(); // isi Hot Searches dan Trending dari data asli CoinGecko (tidak menahan boot)
notifier.start();
route();
setTimeout(() => { const sp = document.getElementById('splash'); sp.style.opacity = 0; setTimeout(() => sp.remove(), 450); }, 700);
window.RIFT = { E, LOGO }; // untuk debugging di console
