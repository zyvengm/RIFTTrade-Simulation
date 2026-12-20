// Admin (mode lokal): statistik, pemain, parameter game, buku besar bank, log aktivitas.
// PENTING: game ini tanpa server, jadi panel ini hanya melihat/mengatur data di perangkat ini.
// Untuk admin lintas pemain diperlukan backend (lihat replica/schema.sql + Supabase).
import { S, bots, tokens, resetAccount, save, SOL_USD, solSource, portfolio, myStats } from '../engine.js';
import { CONFIG, ADMIN_CFG_KEY, LIMITS } from '../config.js';
import { makeSecret, verifySecret, hasCrypto, EMAIL_RE } from '../auth.js';
import { I, openSheet, closeSheet, showToast } from '../ui.js';
import { esc } from '../util.js';

const KEY = 'rift.admin';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
const store = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* abaikan */ } };
let ok = false; try { ok = sessionStorage.getItem('rift.admin.ok') === '1'; } catch (e) { /* abaikan */ }
const setOk = (v) => { ok = v; try { v ? sessionStorage.setItem('rift.admin.ok', '1') : sessionStorage.removeItem('rift.admin.ok'); } catch (e) { /* abaikan */ } };
const logit = (msg) => { const a = load(); if (!a) return; a.log = [{ ts: Date.now(), msg }, ...(a.log || [])].slice(0, 100); store(a); };
const usd = (n) => '$' + (+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sol = (n) => (+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const when = (ts) => new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const field = (id, ph, type = 'text', extra = '') => `<div class="field"><input id="${id}" type="${type}" placeholder="${ph}" ${extra}></div>`;
let tab = 'overview';

export function mount(root) {
  const head = (right = '<span style="width:34px"></span>') => `<div class="hd c"><button class="ib" data-back aria-label="Back">${I.back}</button><div class="ttl">Admin</div>${right}</div>`;

  function drawSetup() {
    root.innerHTML = `${head()}<form class="bk-form" id="f" novalidate><div class="bk-hero"><h2>Create admin account</h2><p>Local admin for this device. Choose a strong password; it is stored only as a salted hash.</p></div>
      <label>Name</label>${field('nm', 'Admin name')}<label>Email</label>${field('em', 'admin@example.com', 'email')}<label>Password</label>${field('p1', 'At least 10 characters', 'password', 'autocomplete="new-password"')}<label>Confirm password</label>${field('p2', 'Repeat password', 'password', 'autocomplete="new-password"')}
      <div class="bk-er" id="er" role="alert"></div><button class="btn w" id="go" type="submit">Create admin</button></form>`;
    root.querySelector('#f').onsubmit = async (e) => {
      e.preventDefault(); const v = (i) => root.querySelector('#' + i).value, er = root.querySelector('#er');
      const err = !hasCrypto() ? 'Secure hashing is unavailable. Open the site over HTTPS.' : v('nm').trim().length < 2 ? 'Enter a name' : !EMAIL_RE.test(v('em').trim()) ? 'Enter a valid email' : v('p1').length < 10 ? 'Password must be at least 10 characters' : !/[A-Za-z]/.test(v('p1')) || !/\d/.test(v('p1')) ? 'Password needs letters and numbers' : v('p1') !== v('p2') ? 'Passwords do not match' : '';
      if (err) { er.textContent = err; return; }
      root.querySelector('#go').disabled = true;
      store({ name: v('nm').trim().slice(0, 40), email: v('em').trim().toLowerCase(), pw: await makeSecret(v('p1')), createdAt: Date.now(), fails: 0, lockUntil: 0, log: [] });
      setOk(true); logit('Admin account created'); draw();
    };
  }
  function drawLogin() {
    const a = load();
    root.innerHTML = `${head()}<form class="bk-form" id="f" novalidate><div class="bk-hero"><div class="bk-ava">${esc(a.name[0] || 'A').toUpperCase()}</div><h2>Admin sign in</h2><p>${esc(a.name)}</p></div>
      <label>Password</label>${field('p1', 'Admin password', 'password', 'autocomplete="current-password"')}<div class="bk-er" id="er" role="alert"></div><button class="btn w" id="go" type="submit">Sign in</button></form>`;
    root.querySelector('#f').onsubmit = async (e) => {
      e.preventDefault(); const er = root.querySelector('#er'), now = Date.now(), cur = load();
      if ((cur.lockUntil || 0) > now) { er.textContent = `Too many attempts. Try again in ${Math.ceil((cur.lockUntil - now) / 1000)}s`; return; }
      root.querySelector('#go').disabled = true;
      if (await verifySecret(root.querySelector('#p1').value, cur.pw)) { cur.fails = 0; store(cur); setOk(true); logit('Signed in'); return draw(); }
      cur.fails = (cur.fails || 0) + 1; if (cur.fails >= 3) { cur.fails = 0; cur.lockUntil = now + 60000; } store(cur);
      er.textContent = cur.lockUntil > now ? 'Wrong password. Locked for 60s' : `Wrong password. ${3 - cur.fails} attempt(s) left`; root.querySelector('#go').disabled = false;
    };
  }

  function sections() {
    const p = portfolio(), ms = myStats(), px = SOL_USD();
    if (tab === 'overview') {
      const vol = S.trades.reduce((x, t) => x + t.sol, 0) * px;
      const cards = [['Players (this device)', 1], ['Simulated traders', bots.length], ['Live tokens', tokens.size], ['Trades', S.trades.length], ['Volume', usd(vol)], ['Bank balance', usd(S.bank.usd)], ['SOL price', usd(px) + ' · ' + solSource()], ['Account status', S.banned ? 'Suspended' : 'Active']];
      return `<div class="ad-grid">${cards.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <p class="pm-note">Admin only sees this browser's data. A shared player list needs a server (Supabase).</p>`;
    }
    if (tab === 'players') {
      const top = [...bots].sort((a, b) => b.followers - a.followers).slice(0, 30);
      return `<div class="ad-sec">Player on this device</div><div class="ad-row"><div><b>${esc(S.handle)}</b>${S.banned ? ' <span class="tag rug">SUSPENDED</span>' : ''}<small>${ms.trades} trades · win ${ms.winRate.toFixed(0)}% · assets ${usd(p.total * px)} (${sol(p.total)} SOL)</small></div>
        <div class="ad-act"><button class="btn sm" data-reset>Reset</button><button class="btn sm" data-ban>${S.banned ? 'Unban' : 'Ban'}</button></div></div>
        <div class="ad-sec">Simulated traders (${bots.length})</div>${top.map((b) => `<div class="ad-row"><div><b>${esc(b.handle)}</b><small>${b.followers.toLocaleString('en-US')} followers · win ${(b.win * 100).toFixed(0)}%</small></div></div>`).join('')}`;
    }
    if (tab === 'params') {
      const f = (k, label, step, note) => `<label>${label}</label><div class="field"><input id="c_${k}" type="number" step="${step}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" value="${CONFIG[k]}"></div><small class="ad-n">${note} (${LIMITS[k][0]} to ${LIMITS[k][1]})</small>`;
      return `<form class="bk-form" id="pf" novalidate>${f('startBalance', 'Starting capital (SOL)', '0.1', 'Applies to new or reset accounts')}${f('solUsd', 'Backup SOL price (USD)', '1', 'Used only when the live price is unavailable')}${f('maxTokens', 'Max tokens in market', '1', 'Applies after reload')}${f('tickMs', 'Simulation tick (ms)', '50', 'Applies after reload')}
        <div class="bk-er" id="er" role="alert"></div><button class="btn w" type="submit">Save parameters</button><button class="btn w" type="button" data-defaults style="margin-top:10px;background:#1c1c1c;color:#fff">Restore defaults</button></form>`;
    }
    if (tab === 'bank') {
      const rows = S.bank.txs;
      return `<div class="ad-bar"><span class="mut">${rows.length} transactions · bank ${usd(S.bank.usd)}${S.bank.profile ? ' · ' + esc(S.bank.profile.name) : ' · no bank account'}</span><button class="btn sm" data-csv ${rows.length ? '' : 'disabled'}>Export CSV</button></div>
        ${rows.length ? rows.map((t) => `<div class="ad-row"><div><b>${t.type}${t.to ? ' → @' + esc(t.to) : ''}</b><small>${when(t.ts)}${t.note ? ' · ' + esc(t.note) : ''}</small></div><div class="ad-amt ${t.usd > 0 ? 'up' : ''}">${t.usd > 0 ? '+' : '-'}${usd(Math.abs(t.usd))}<small>bal ${usd(t.bal)}</small></div></div>`).join('') : '<div class="bk-empty"><b>No bank transactions</b></div>'}`;
    }
    const a = load() || { log: [] };
    return (a.log || []).length ? a.log.map((l) => `<div class="ad-row"><div><b>${esc(l.msg)}</b><small>${when(l.ts)}</small></div></div>`).join('') : '<div class="bk-empty"><b>No activity yet</b></div>';
  }

  function drawMain() {
    const a = load();
    root.innerHTML = `${head(`<button class="bk-lockb" data-out>${I.back.replace('<svg', '<svg style="transform:rotate(180deg)"')}Sign out</button>`)}
      <div class="ad-who">Signed in as <b>${esc(a.name)}</b></div>
      <div class="ad-tabs" role="tablist">${[['overview', 'Overview'], ['players', 'Players'], ['params', 'Parameters'], ['bank', 'Bank'], ['log', 'Log']].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="ad-body">${sections()}</div>`;
    const pf = root.querySelector('#pf');
    if (pf) pf.onsubmit = (e) => {
      e.preventDefault(); const o = {}; let err = '';
      Object.keys(LIMITS).forEach((k) => { const v = parseFloat(root.querySelector('#c_' + k).value); if (!Number.isFinite(v) || v < LIMITS[k][0] || v > LIMITS[k][1]) err = `${k} must be between ${LIMITS[k][0]} and ${LIMITS[k][1]}`; o[k] = v; });
      if (err) { root.querySelector('#er').textContent = err; return; }
      try { localStorage.setItem(ADMIN_CFG_KEY, JSON.stringify(o)); } catch (x) { /* abaikan */ }
      Object.assign(CONFIG, o); logit('Parameters updated: ' + JSON.stringify(o)); showToast('Parameters saved', 'ok');
    };
  }
  function confirmSheet(title, text, cta, run) {
    const sh = openSheet(`<div class="sh-t">${title}</div><p class="mut" style="line-height:1.5">${text}</p><button class="btn w" id="y">${cta}</button><button class="btn w" id="n" style="margin-top:10px;background:#1c1c1c;color:#fff">Cancel</button>`);
    sh.querySelector('#n').onclick = closeSheet; sh.querySelector('#y').onclick = () => { closeSheet(); run(); };
  }
  function draw() { if (!load()) return drawSetup(); if (!ok) return drawLogin(); drawMain(); }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; return drawMain(); }
    if (e.target.closest('[data-out]')) { logit('Signed out'); setOk(false); return draw(); }
    if (e.target.closest('[data-ban]')) { const to = !S.banned; return confirmSheet(to ? 'Ban player?' : 'Unban player?', to ? `Suspend ${esc(S.handle)}: trading and bank moves will be blocked.` : `Restore access for ${esc(S.handle)}.`, to ? 'Ban' : 'Unban', () => { S.banned = to; save(); logit((to ? 'Banned ' : 'Unbanned ') + S.handle); drawMain(); }); }
    if (e.target.closest('[data-reset]')) return confirmSheet('Reset player?', `This erases ${esc(S.handle)}'s positions, trades and bank account, and restores the starting capital.`, 'Reset', () => { const h = S.handle; resetAccount(); logit('Reset player ' + h); showToast('Player reset', 'ok'); drawMain(); });
    if (e.target.closest('[data-defaults]')) { try { localStorage.removeItem(ADMIN_CFG_KEY); } catch (x) { /* abaikan */ } logit('Parameters restored to defaults'); showToast('Defaults restored. Reload to apply', 'ok'); return; }
    if (e.target.closest('[data-csv]')) {
      const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"', rows = [['time', 'type', 'usd', 'balance', 'to', 'note'], ...S.bank.txs.map((t) => [new Date(t.ts).toISOString(), t.type, t.usd, t.bal, t.to || '', t.note || ''])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'rift-bank-transactions.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); logit('Exported bank CSV');
    }
  });
  draw();
  return { state: () => { if (ok && load() && !root.querySelector('#pf')) drawMain(); }, destroy: () => document.getElementById('view').classList.remove('nonav') };
}
