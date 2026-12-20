// Bank: akun virtual (USD). Registrasi 2 langkah, login, kartu, deposit, pindah ke Buying Power, withdraw, kirim, riwayat.
import { S, bots, SOL_USD, portfolio, bankDeposit, bankFund, bankWithdraw, bankSend, bankAuthorize, BANK_LIMIT } from '../engine.js';
import { isRegistered, isUnlocked, register, login, lock, checkPin, changePin, validate } from '../auth.js';
import { I, LOGO, openSheet, closeSheet, showToast, avatar } from '../ui.js';
import { esc } from '../util.js';

const fmtUsd = (n) => '$' + (+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ic = (d, w = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const B = {
  down: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'), up: ic('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  send: ic('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'), eye: ic('<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: ic('<path d="M3 3l18 18M10.600 6.100A9.900 9.900 0 0112 5c6.500 0 10 7 10 7a17 17 0 01-3.200 4.100M6.600 6.600A17 17 0 002 12s3.500 7 10 7c1.700 0 3.200-.4 4.500-1M9.900 9.900a3 3 0 004.200 4.200"/>'),
  lock: ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'), shield: ic('<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  key: ic('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'), wave: ic('<path d="M8.500 8.500a5 5 0 010 7M12 6a9 9 0 010 12M15.500 3.500a13 13 0 010 17"/>', 1.6),
};
const hideKey = 'rift.bank.hide';
let hidden = false; try { hidden = localStorage.getItem(hideKey) === '1'; } catch (e) { /* abaikan */ }
const dayLabel = (ts) => {
  const d = new Date(ts), t = new Date(), k = (x) => x.toDateString();
  if (k(d) === k(t)) return 'Today'; if (k(d) === k(new Date(t - 864e5))) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== t.getFullYear() ? 'numeric' : undefined });
};
const hm = (ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
const maskEmail = (m) => m.replace(/^(.).*(@.*)$/, (_, a, d) => a + '•••' + d);
const TX = {
  deposit: { t: () => 'Deposit', s: (t) => esc(t.method || 'Virtual card'), ic: B.down, k: 'in' },
  withdraw: { t: () => 'Withdraw', s: () => 'From Buying Power', ic: B.down, k: 'in' },
  fund: { t: () => 'To Buying Power', s: (t) => (t.sol ? '≈ ' + t.sol.toFixed(3) + ' SOL' : 'Converted to SOL'), ic: I.swap, k: 'mv' },
  send: { t: (t) => 'Sent to @' + esc(t.to), s: (t) => (t.note ? esc(t.note) : 'Transfer'), ic: B.send, k: 'out' },
};

// ---- komponen kecil ----
const pinBox = (id, label) => `<div class="pinf">${label ? `<label>${label}</label>` : ''}<div class="pinb" data-pin><input id="${id}" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]*" autocomplete="off" aria-label="${label || 'PIN'}">${'<span></span>'.repeat(6)}</div></div>`;
const pwField = (id, ph, ac) => `<div class="field pwf"><input id="${id}" type="password" placeholder="${ph}" autocomplete="${ac}"><button type="button" class="eye" data-eye aria-label="Show password">${B.eye}</button></div>`;
function wire(scope) {
  scope.querySelectorAll('[data-pin]').forEach((b) => {
    const inp = b.querySelector('input'), dots = b.querySelectorAll('span');
    const paint = () => { const n = inp.value.length; dots.forEach((d, i) => { d.className = i < n ? 'f' : (i === n && document.activeElement === inp ? 'a' : ''); }); };
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); paint(); });
    inp.addEventListener('focus', paint); inp.addEventListener('blur', paint); paint();
  });
  scope.querySelectorAll('[data-eye]').forEach((btn) => btn.addEventListener('click', () => {
    const i = btn.parentElement.querySelector('input'), show = i.type === 'password';
    i.type = show ? 'text' : 'password'; btn.innerHTML = show ? B.eyeOff : B.eye;
  }));
}
function strength(p) {
  let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  if (p.length < 8) s = Math.min(s, 1); if (!p) s = 0;
  return [s, ['', 'Weak', 'Okay', 'Good', 'Strong'][s]];
}

export function mount(root) {
  let step = 1, flt = 'all'; const draft = { nm: '', em: '', p1: '', p2: '' };
  const draw = () => { if (!isRegistered()) return drawRegister(); if (!isUnlocked()) return drawLogin(); drawMain(); };
  const head = (title, right = '<span style="width:34px"></span>', back = `<button class="ib" data-back>${I.back}</button>`) => `<div class="hd c">${back}<div class="ttl">${title}</div>${right}</div>`;

  // ---------- Registrasi (2 langkah) ----------
  function drawRegister() {
    root.innerHTML = `${head('Open account', undefined, `<button class="ib" data-prev aria-label="Back">${I.back}</button>`)}
      <form class="bk-form" id="rf" novalidate>
        <div class="bk-hero"><div class="bk-lg"><img src="${LOGO}" alt=""></div><h2>${step === 1 ? 'Create your RIFT Bank account' : 'Secure it with a PIN'}</h2>
          <p>${step === 1 ? 'A virtual account to fund your trading. No real money, ever.' : 'You will enter this 6-digit PIN for every deposit, withdrawal and transfer.'}</p>
          <div class="bk-steps"><i class="on"></i><i class="${step === 2 ? 'on' : ''}"></i><span>Step ${step} of 2</span></div></div>
        <div class="bk-pane" ${step === 1 ? '' : 'hidden'}>
          <label>Full name</label><div class="field"><input id="nm" autocomplete="name" maxlength="40" placeholder="Your name"></div>
          <label>Email</label><div class="field"><input id="em" type="email" autocomplete="email" placeholder="you@example.com"></div>
          <label>Password</label>${pwField('p1', '8+ characters, letters and numbers', 'new-password')}
          <div class="meter"><i></i><i></i><i></i><i></i><span id="sm"></span></div>
          <label>Confirm password</label>${pwField('p2', 'Repeat password', 'new-password')}
        </div>
        <div class="bk-pane" ${step === 2 ? '' : 'hidden'}>${pinBox('n1', 'Create PIN')}${pinBox('n2', 'Confirm PIN')}
          <div class="bk-tip">${B.shield}<span>Passwords and PINs are stored only as salted hashes on this device. This is a simulation, so do not reuse a real password.</span></div></div>
        <div class="bk-er" id="er" role="alert"></div>
        <button class="btn w" id="go" type="submit">${step === 1 ? 'Continue' : 'Create account'}</button>
      </form>`;
    wire(root);
    const v = (id) => root.querySelector('#' + id).value;
    ['nm', 'em', 'p1', 'p2'].forEach((k) => { const el = root.querySelector('#' + k); el.value = draft[k]; });
    const paintMeter = () => { const [s, l] = strength(v('p1')); root.querySelectorAll('.meter i').forEach((x, i) => { x.className = i < s ? 'l' + s : ''; }); root.querySelector('#sm').textContent = l; };
    root.querySelector('#p1').addEventListener('input', paintMeter); paintMeter();
    root.querySelector('#rf').onsubmit = async (e) => {
      e.preventDefault(); const er = root.querySelector('#er'), btn = root.querySelector('#go'); er.textContent = '';
      if (step === 1) {
        Object.assign(draft, { nm: v('nm'), em: v('em'), p1: v('p1'), p2: v('p2') });
        const err = validate({ name: draft.nm, email: draft.em, password: draft.p1, password2: draft.p2, pin: '482913', pin2: '482913' });
        if (err) { er.textContent = err; return; }
        step = 2; drawRegister(); root.querySelector('#n1').focus(); return;
      }
      btn.disabled = true;
      const r = await register({ name: draft.nm, email: draft.em, password: draft.p1, password2: draft.p2, pin: v('n1'), pin2: v('n2') });
      if (r.ok) { Object.assign(draft, { nm: '', em: '', p1: '', p2: '' }); step = 1; showToast('Bank account created', 'ok'); draw(); } else { er.textContent = r.err; btn.disabled = false; }
    };
  }

  // ---------- Login ----------
  function drawLogin() {
    const P = S.bank.profile;
    root.innerHTML = `${head('Bank')}
      <form class="bk-form" id="lf" novalidate>
        <div class="bk-hero"><div class="bk-ava">${esc(P.name.trim()[0] || 'R').toUpperCase()}</div><h2>Welcome back, ${esc(P.name.split(' ')[0])}</h2><p>${esc(maskEmail(P.email))}</p></div>
        <label>Password</label>${pwField('p1', 'Your password', 'current-password')}
        <div class="bk-er" id="er" role="alert"></div><button class="btn w" id="go" type="submit">${B.lock.replace('<svg', '<svg width="17" height="17" style="vertical-align:-3px;margin-right:6px"')}Unlock</button>
        <p class="mut" style="text-align:center;font-size:13px;margin-top:16px;line-height:1.5">Forgot it? Passwords cannot be recovered.<br><a href="#/settings" style="color:var(--pri2);font-weight:600">Reset account</a> (erases all progress)</p></form>`;
    wire(root);
    root.querySelector('#lf').onsubmit = async (e) => {
      e.preventDefault(); const btn = root.querySelector('#go'); btn.disabled = true;
      const r = await login(root.querySelector('#p1').value);
      if (r.ok) draw(); else { root.querySelector('#er').textContent = r.err; btn.disabled = false; }
    };
  }

  // ---------- Utama ----------
  function drawMain() {
    const b = S.bank, P = b.profile, bp = portfolio().total * SOL_USD();
    const a = String(b.acct), num = hidden ? '••• ••• ' + a.slice(6) : `${a.slice(0, 3)} ${a.slice(3, 6)} ${a.slice(6)}`;
    const list = b.txs.filter((t) => flt === 'all' || (flt === 'in' ? t.usd > 0 : t.usd < 0));
    let last = '';
    const rows = list.map((t) => {
      const m = TX[t.type] || TX.deposit, g = dayLabel(t.ts), head = g !== last ? `<div class="bk-day">${g}</div>` : ''; last = g;
      const icon = t.type === 'send' ? avatar({ handle: t.to, hue: t.hue ?? 280 }, 'round s') : `<span class="bk-ic ${m.k}">${m.ic}</span>`;
      return `${head}<div class="bk-tx"><div class="bk-ti">${icon}</div><div class="bk-tm"><b>${m.t(t)}</b><small>${m.s(t)} · ${hm(t.ts)}</small></div>
        <div class="bk-ta"><b class="${t.usd > 0 ? 'up' : ''}">${t.usd > 0 ? '+' : '−'}${fmtUsd(Math.abs(t.usd))}</b></div></div>`;
    }).join('');
    root.innerHTML = `${head('Bank', `<button class="bk-lockb" data-lock aria-label="Lock bank">${B.lock}Lock</button>`)}
      <div class="bk-card"><div class="bk-glow"></div>
        <div class="bk-top"><div class="bk-brand"><img class="bk-logo" src="${LOGO}" alt=""><b>RIFT Bank</b></div><span class="bk-badge">VIRTUAL</span></div>
        <div class="bk-mid"><div class="bk-chip"></div><span class="bk-nfc">${B.wave}</span></div>
        <div class="bk-lbl">Available balance</div>
        <div class="bk-balrow"><div class="bk-bal" id="bal">${hidden ? '$••••••' : fmtUsd(b.usd)}</div><button class="bk-eyeb" data-hide aria-label="${hidden ? 'Show' : 'Hide'} balance">${hidden ? B.eyeOff : B.eye}</button></div>
        <div class="bk-bot"><div><small>Account</small><span>${num}</span></div><div class="r"><small>Holder</small><span>${esc(P.name.toUpperCase())}</span></div><button class="ib" data-copy aria-label="Copy account number">${I.copy}</button></div></div>
      <div class="bk-tiles"><div><small>Buying Power</small><b>${hidden ? '$••••' : fmtUsd(bp)}</b></div><div><small>Total funds</small><b>${hidden ? '$••••' : fmtUsd(bp + b.usd)}</b></div></div>
      <div class="bk-acts">
        <button data-act="deposit" class="pri"><i>${I.plus}</i>Deposit</button>
        <button data-act="fund"><i>${I.swap}</i>To trading</button>
        <button data-act="withdraw"><i>${B.down}</i>Withdraw</button>
        <button data-act="send"><i>${B.send}</i>Send</button></div>
      <div class="bk-sec">${B.shield}<div><b>PIN protected</b><small>Every deposit and transfer asks for your PIN.</small></div><button data-chpin>${B.key.replace('<svg', '<svg width="15" height="15"')}Change PIN</button></div>
      <div class="bk-hrow"><h3>Transactions</h3><div class="bk-f">${[['all', 'All'], ['in', 'In'], ['out', 'Out']].map(([k, l]) => `<button data-f="${k}" class="${flt === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      ${rows || `<div class="bk-empty"><svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="#3a3a3a" stroke-width="2.500" stroke-linecap="round"><rect x="12" y="8" width="40" height="48" rx="6"/><path d="M22 22h20M22 31h20M22 40h11"/><circle cx="46" cy="46" r="9" fill="#121212" stroke="#8b5cf6"/><path d="M46 42v8M42 46h8" stroke="#8b5cf6"/></svg>
        <b>${b.txs.length ? 'Nothing in this view' : 'No transactions yet'}</b><span>${b.txs.length ? 'Try another filter.' : 'Make your first deposit to start trading.'}</span>${b.txs.length ? '' : '<button class="btn" data-act="deposit">Deposit now</button>'}</div>`}`;
  }

  // ---------- Sheet jumlah ----------
  function amountSheet({ title, icon, desc, avail, quick, cta, extra = '', hint, run }) {
    const chips = avail != null ? [25, 50, 100].map((p) => `<button data-p="${p}">${p === 100 ? 'Max' : p + '%'}</button>`).join('') : quick.map((v) => `<button data-v="${v}">$${v.toLocaleString('en-US')}</button>`).join('');
    const sh = openSheet(`<div class="bk-sh"><span class="bk-shi">${icon}</span><div class="sh-t" style="margin:0">${title}</div></div><p class="mut" style="margin:6px 0 10px;line-height:1.45;font-size:13px">${desc}</p>${extra}
      <div class="bk-amt"><span>$</span><input id="am" type="number" inputmode="decimal" min="0" placeholder="0.00" aria-label="Amount"></div>
      <div class="bk-hint" id="hint">${hint ? hint(0) : ''}</div>
      <div class="qa">${chips}</div>
      ${pinBox('pin', 'Enter PIN to confirm')}
      <div class="bk-er" id="er" role="alert"></div><button class="btn w" id="go">${cta}</button>`);
    wire(sh);
    const am = sh.querySelector('#am');
    am.addEventListener('input', () => { if (hint) sh.querySelector('#hint').textContent = hint(parseFloat(am.value) || 0); });
    sh.addEventListener('click', (e) => {
      const v = e.target.closest('[data-v]'), p = e.target.closest('[data-p]');
      if (v) am.value = v.dataset.v;
      if (p) am.value = (Math.floor(avail * (+p.dataset.p / 100) * 100) / 100).toFixed(2);
      if (v || p) { am.dispatchEvent(new Event('input')); sh.querySelectorAll('.qa button').forEach((x) => x.classList.toggle('on', x === (v || p))); }
    });
    sh.querySelector('#go').onclick = async () => {
      const btn = sh.querySelector('#go'), er = sh.querySelector('#er'); btn.disabled = true; er.textContent = '';
      const pr = await checkPin(sh.querySelector('#pin').value);
      if (!pr.ok) { er.textContent = pr.err; btn.disabled = false; return; }
      bankAuthorize();
      const r = run(parseFloat(am.value), sh);
      if (r.ok) closeSheet(); else { er.textContent = r.err; btn.disabled = false; }
    };
    return sh;
  }
  function pinSheet() {
    const sh = openSheet(`<div class="bk-sh"><span class="bk-shi">${B.key}</span><div class="sh-t" style="margin:0">Change PIN</div></div><div style="height:8px"></div>${pinBox('o', 'Current PIN')}${pinBox('n', 'New PIN')}${pinBox('n2', 'Repeat new PIN')}
      <div class="bk-er" id="er" role="alert"></div><button class="btn w" id="go">Save new PIN</button>`);
    wire(sh);
    sh.querySelector('#go').onclick = async () => {
      const btn = sh.querySelector('#go'), v = (id) => sh.querySelector('#' + id).value; btn.disabled = true;
      const r = await changePin(v('o'), v('n'), v('n2'));
      if (r.ok) { closeSheet(); showToast('PIN updated', 'ok'); } else { sh.querySelector('#er').textContent = r.err; btn.disabled = false; }
    };
  }
  const METHODS = ['Virtual card', 'Bank transfer', 'E-wallet'];
  function act(a) {
    const bp = portfolio().total * SOL_USD(), sol = SOL_USD();
    if (a === 'deposit') {
      let m = METHODS[0];
      const sh = amountSheet({ title: 'Deposit', icon: B.down, desc: `Add virtual funds. Up to ${fmtUsd(BANK_LIMIT.deposit)} per deposit, ${fmtUsd(BANK_LIMIT.daily)} per day.`, quick: [100, 500, 1000, 5000], cta: 'Deposit',
        extra: `<div class="qa bk-m">${METHODS.map((x, i) => `<button data-m="${x}" class="${i ? '' : 'on'}">${x}</button>`).join('')}</div>`, run: (v) => bankDeposit(v, m) });
      sh.addEventListener('click', (e) => { const x = e.target.closest('[data-m]'); if (x) { m = x.dataset.m; sh.querySelectorAll('[data-m]').forEach((y) => y.classList.toggle('on', y === x)); } });
    } else if (a === 'fund') {
      amountSheet({ title: 'Move to Buying Power', icon: I.swap, desc: `Bank balance: ${fmtUsd(S.bank.usd)}. Converted to SOL at $${sol}.`, avail: S.bank.usd, cta: 'Move funds', hint: (v) => (v ? `You get ≈ ${(v / sol).toFixed(3)} SOL` : ''), run: (v) => bankFund(v) });
    } else if (a === 'withdraw') {
      amountSheet({ title: 'Withdraw to bank', icon: B.down, desc: `Buying Power: ${fmtUsd(bp)}. Moves SOL back into your bank balance.`, avail: bp, cta: 'Withdraw', hint: (v) => (v ? `Uses ≈ ${(v / sol).toFixed(3)} SOL` : ''), run: (v) => bankWithdraw(v) });
    } else if (a === 'send') {
      amountSheet({ title: 'Send to a user', icon: B.send, desc: `Bank balance: ${fmtUsd(S.bank.usd)}. Pick a trader or type a handle.`, avail: S.bank.usd, cta: 'Send',
        extra: `<div class="field"><span>@</span><input id="to" list="hl" placeholder="handle" autocapitalize="off" autocomplete="off"><datalist id="hl">${bots.map((b) => `<option value="${esc(b.handle)}">`).join('')}</datalist></div>
          <div class="field"><input id="nt" maxlength="60" placeholder="Note (optional)"></div>`,
        run: (v, sh) => bankSend(sh.querySelector('#to').value, v, sh.querySelector('#nt').value) });
    }
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-prev]')) { if (step === 2 && !isRegistered()) { step = 1; drawRegister(); } else history.back(); return; }
    if (e.target.closest('[data-chpin]')) return pinSheet();
    if (e.target.closest('[data-lock]')) { lock(); draw(); return; }
    if (e.target.closest('[data-hide]')) { hidden = !hidden; try { localStorage.setItem(hideKey, hidden ? '1' : '0'); } catch (err) { /* abaikan */ } return drawMain(); }
    const f = e.target.closest('[data-f]'); if (f) { flt = f.dataset.f; return drawMain(); }
    const a = e.target.closest('[data-act]'); if (a) return act(a.dataset.act);
    if (e.target.closest('[data-copy]')) { try { navigator.clipboard.writeText(String(S.bank.acct)); } catch (err) { /* abaikan */ } showToast('Account number copied'); }
  });
  draw();
  return { state: () => { if (isUnlocked()) drawMain(); }, destroy: () => document.getElementById('view').classList.remove('nonav') };
}
