// Layar masuk / daftar akun cloud (Supabase Auth). Bisa dilewati untuk bermain offline di perangkat ini.
import * as cloud from '../cloud.js';
import { showToast } from '../ui.js';
import { esc } from '../util.js';
import { EMAIL_RE } from '../auth.js';

let mode = 'in';

// CSS tema login dimuat hanya saat layar ini dibuka; art dipilih menurut lebar layar.
const MQ = matchMedia('(min-width: 900px)');
function link(id, href) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('link'); el.id = id; el.rel = 'stylesheet'; document.head.appendChild(el); }
  if (el.getAttribute('href') !== href) el.setAttribute('href', href);
  return new Promise((res) => { if (el.sheet) return res(); el.addEventListener('load', res, { once: true }); el.addEventListener('error', res, { once: true }); setTimeout(res, 2500); });
}
const loadCss = () => Promise.all([link('lg-css', 'css/login.css'), link('lg-art', MQ.matches ? 'css/login-art-d.css' : 'css/login-art-m.css')]);

const I = {
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/></svg>',
  pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11.5" r=".6"/><circle cx="18" cy="13.5" r=".6"/></svg>',
};

export function mount(root) {
  if (!cloud.enabled()) { location.hash = '#/trenches'; return {}; }
  const field = (id, ph, type, icon, extra = '', tail = '') => `<div class="lg-f">${icon}<input id="${id}" type="${type}" placeholder="${ph}" ${extra}>${tail}</div>`;
  const draw = (msg = '') => {
    const up = mode === 'up';
    root.innerHTML = `<div class="lg"><div class="lg-in">
      <div class="lg-hero"><div class="lg-art" role="img" aria-label="Welcome to RIFT"></div>
        <p class="lg-sub">${up ? 'Your balance, positions and trades are saved to your account.' : 'Sign in to load your saved balance and positions.'}</p></div>
      <form class="lg-card" id="f" novalidate>
        <h2 class="lg-h">${up ? 'Create account' : 'Sign in'}</h2>
        <div class="lg-tabs" role="tablist">
          <button type="button" data-tab="in" class="${up ? '' : 'on'}">${I.spark}Sign In</button>
          <button type="button" data-tab="up" class="${up ? 'on' : ''}">${I.user}Create Account</button>
        </div>
        ${up ? field('un', 'Username (3-24 letters, numbers or _)', 'text', I.user, 'autocomplete="username" maxlength="24"') : ''}
        ${field('em', 'Email', 'email', I.mail, 'autocomplete="email"')}
        ${field('pw', 'Password (at least 8 characters)', 'password', I.lock, `autocomplete="${up ? 'new-password' : 'current-password'}"`, `<button type="button" class="lg-eye" data-eye aria-label="Show password">${I.eye}</button>`)}
        <div class="lg-er" id="er" role="alert">${esc(msg)}</div>
        <button class="lg-btn lg-go" id="go" type="submit">${up ? 'Create account' : 'Sign in'} <span aria-hidden="true">&rarr;</span></button>
        <button class="lg-btn lg-alt" type="button" data-mode>${up ? 'I already have an account' : 'Create a new account'}</button>
        <div class="lg-or">or</div>
        <button class="lg-btn lg-off" type="button" data-offline>${I.pad}Play offline (saved on this device only)</button>
      </form>
      <div class="lg-foot">RIFT &bull; EXPLORE &bull; TRADE &bull; GROW</div>
    </div></div>`;
  };
  // Saat lebar layar melewati 900px, ganti file art yang sesuai.
  const onMq = () => loadCss();
  MQ.addEventListener('change', onMq);
  const stop = new MutationObserver(() => { if (!root.isConnected || !root.querySelector('.lg')) { MQ.removeEventListener('change', onMq); stop.disconnect(); } });
  stop.observe(root, { childList: true });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (id) => { const el = root.querySelector('#' + id); return el ? el.value : ''; };
    const up = mode === 'up', email = v('em').trim(), pw = v('pw'), un = v('un').trim();
    const er = root.querySelector('#er'), go = root.querySelector('#go');
    const err = up && !/^[A-Za-z0-9_]{3,24}$/.test(un) ? 'Username: 3-24 letters, numbers or _'
      : !EMAIL_RE.test(email) ? 'Enter a valid email address'
      : pw.length < 8 ? 'Password must be at least 8 characters' : '';
    if (err) { er.textContent = err; return; }
    go.disabled = true; er.textContent = '';
    const r = up ? await cloud.signUp(email, pw, un) : await cloud.signIn(email, pw);
    if (!r.ok) { er.textContent = r.err; go.disabled = false; return; }
    if (r.confirm) { mode = 'in'; draw('Account created. Check your email to confirm it, then sign in.'); return; }
    showToast('Signed in', 'ok');
    location.hash = '#/trenches';
  });
  root.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { const m = tab.dataset.tab; if (m !== mode) { mode = m; draw(); } return; }
    if (e.target.closest('[data-eye]')) {
      const pw = root.querySelector('#pw'); if (pw) pw.type = pw.type === 'password' ? 'text' : 'password'; return;
    }
    if (e.target.closest('[data-mode]')) { mode = mode === 'up' ? 'in' : 'up'; draw(); return; }
    if (e.target.closest('[data-offline]')) { cloud.goOffline(); location.hash = '#/trenches'; }
  });
  loadCss().then(() => draw());
  return {};
}
