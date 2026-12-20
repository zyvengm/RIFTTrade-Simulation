// Layar masuk / daftar akun cloud (Supabase Auth). Bisa dilewati untuk bermain offline di perangkat ini.
import * as cloud from '../cloud.js';
import { showToast } from '../ui.js';
import { esc } from '../util.js';
import { EMAIL_RE } from '../auth.js';

let mode = 'in';
export function mount(root) {
  if (!cloud.enabled()) { location.hash = '#/trenches'; return {}; }
  const field = (id, ph, type = 'text', extra = '') => `<div class="field"><input id="${id}" type="${type}" placeholder="${ph}" ${extra}></div>`;
  const draw = (msg = '') => {
    const up = mode === 'up';
    root.innerHTML = `<div class="hd c"><span style="width:34px"></span><div class="ttl">RIFT</div><span style="width:34px"></span></div>
      <form class="bk-form" id="f" novalidate>
        <div class="bk-hero"><h2>${up ? 'Create account' : 'Sign in'}</h2><p>${up ? 'Your balance, positions and trades are saved to your account.' : 'Sign in to load your saved balance and positions.'}</p></div>
        ${up ? `<label>Username</label>${field('un', '3-24 letters, numbers or _', 'text', 'autocomplete="username" maxlength="24"')}` : ''}
        <label>Email</label>${field('em', 'you@example.com', 'email', 'autocomplete="email"')}
        <label>Password</label>${field('pw', 'At least 8 characters', 'password', `autocomplete="${up ? 'new-password' : 'current-password'}"`)}
        <div class="bk-er" id="er" role="alert">${esc(msg)}</div>
        <button class="btn w" id="go" type="submit">${up ? 'Create account' : 'Sign in'}</button>
        <button class="btn w" type="button" data-mode style="margin-top:10px;background:#1c1c1c;color:#fff">${up ? 'I already have an account' : 'Create a new account'}</button>
        <button class="btn w" type="button" data-offline style="margin-top:10px;background:transparent;color:var(--mut)">Play offline (saved on this device only)</button>
      </form>`;
  };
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
    if (e.target.closest('[data-mode]')) { mode = mode === 'up' ? 'in' : 'up'; draw(); return; }
    if (e.target.closest('[data-offline]')) { cloud.goOffline(); location.hash = '#/trenches'; }
  });
  draw();
  return {};
}
