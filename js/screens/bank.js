// Bank: akun virtual (USD). Deposit, pindah ke Buying Power, withdraw, kirim ke user lain, riwayat.
import { S, bots, SOL_USD, portfolio, bankDeposit, bankFund, bankWithdraw, bankSend, bankAuthorize, BANK_LIMIT } from '../engine.js';
import { isRegistered, isUnlocked, register, login, lock, checkPin, changePin } from '../auth.js';
import { I, openSheet, closeSheet, showToast, avatar } from '../ui.js';
import { fmtTime, esc } from '../util.js';
const fmtUsd = (n) => '$' + (+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const acctFmt = (a) => String(a).replace(/(\d{3})(?=\d)/g, '$1 ');
const TX = {
  deposit: { l: (t) => 'Deposit · ' + esc(t.method || 'Virtual card'), c: 'up', s: '+' },
  withdraw: { l: () => 'Withdraw from Buying Power', c: 'up', s: '+' },
  fund: { l: () => 'Moved to Buying Power', c: '', s: '' },
  send: { l: (t) => 'Sent to @' + esc(t.to), c: '', s: '' },
};

export function mount(root) {
  const draw = () => {
    if (!isRegistered()) return drawRegister();
    if (!isUnlocked()) return drawLogin();
    drawMain();
  };
  const pw = (id, ph, ac, extra = '') => `<div class="field"><input id="${id}" type="password" placeholder="${ph}" autocomplete="${ac}" ${extra}></div>`;
  const pinIn = (id, ph) => pw(id, ph, 'off', 'inputmode="numeric" maxlength="6" pattern="[0-9]*"');
  function drawRegister() {
    root.innerHTML = `<div class="hd c"><button class="ib" data-back>${I.back}</button><div class="ttl">Open bank account</div><span style="width:34px"></span></div>
      <form class="bk-form" id="rf" novalidate><p class="mut" style="margin:0 0 6px;line-height:1.45">Create your RIFT bank account. Your password and PIN are stored only as salted hashes on this device. This is a simulation, so do not reuse a real password.</p>
        <label>Full name</label><div class="field"><input id="nm" autocomplete="name" maxlength="40" placeholder="Your name"></div>
        <label>Email</label><div class="field"><input id="em" type="email" autocomplete="email" placeholder="you@example.com"></div>
        <label>Password</label>${pw('p1', 'At least 8 characters, letters and numbers', 'new-password')}
        <label>Confirm password</label>${pw('p2', 'Repeat password', 'new-password')}
        <label>Transaction PIN (6 digits)</label>${pinIn('n1', '6-digit PIN')}
        <label>Confirm PIN</label>${pinIn('n2', 'Repeat PIN')}
        <div class="bk-er" id="er"></div><button class="btn w" id="go" type="submit">Create account</button></form>`;
    const f = root.querySelector('#rf'), v = (id) => root.querySelector('#' + id).value;
    f.onsubmit = async (e) => {
      e.preventDefault(); const btn = root.querySelector('#go'); btn.disabled = true;
      const r = await register({ name: v('nm'), email: v('em'), password: v('p1'), password2: v('p2'), pin: v('n1'), pin2: v('n2') });
      if (r.ok) { showToast('Bank account created', 'ok'); draw(); } else { root.querySelector('#er').textContent = r.err; btn.disabled = false; }
    };
  }
  function drawLogin() {
    const P = S.bank.profile;
    root.innerHTML = `<div class="hd c"><button class="ib" data-back>${I.back}</button><div class="ttl">Bank sign in</div><span style="width:34px"></span></div>
      <form class="bk-form" id="lf" novalidate><div class="bk-who"><b>${esc(P.name)}</b><span class="mut">${esc(maskEmail(P.email))}</span></div>
        <label>Password</label>${pw('p1', 'Your password', 'current-password')}
        <div class="bk-er" id="er"></div><button class="btn w" id="go" type="submit">Unlock</button>
        <p class="mut" style="text-align:center;font-size:13px;margin-top:14px">Forgot it? Passwords cannot be recovered. <a href="#/settings" style="color:var(--pri2)">Reset account</a> (erases all progress).</p></form>`;
    root.querySelector('#lf').onsubmit = async (e) => {
      e.preventDefault(); const btn = root.querySelector('#go'); btn.disabled = true;
      const r = await login(root.querySelector('#p1').value);
      if (r.ok) draw(); else { root.querySelector('#er').textContent = r.err; btn.disabled = false; }
    };
  }
  const maskEmail = (m) => m.replace(/^(.).*(@.*)$/, (_, a, d) => a + '•••' + d);
  function drawMain() {
    const b = S.bank, P = b.profile, bp = portfolio().total * SOL_USD();
    root.innerHTML = `<div class="hd c"><button class="ib" data-back>${I.back}</button><div class="ttl">Bank</div><button class="ib" data-lock aria-label="Lock bank" style="width:auto;font-size:13px;font-weight:600;padding:0 6px">Lock</button></div>
      <div class="bk-card"><div class="bk-hold">${esc(P.name)}</div><div class="mut">Bank balance</div><div class="bk-bal">${fmtUsd(b.usd)}</div>
        <div class="bk-acct"><span>RIFT ${acctFmt(b.acct)}</span><button class="ib" data-copy aria-label="Copy account number">${I.copy}</button></div>
        <div class="bk-bp"><span class="mut">Buying Power</span><b>${fmtUsd(bp)}</b></div></div>
      <div class="bk-acts">
        <button data-act="deposit"><i>${I.plus}</i>Deposit</button>
        <button data-act="fund"><i>${I.swap}</i>To trading</button>
        <button data-act="withdraw"><i>${I.back}</i>Withdraw</button>
        <button data-act="send"><i>${I.share || I.swap}</i>Send</button></div>
      <p class="mut" style="margin:6px 16px 0;font-size:12.5px;line-height:1.45">Virtual money for the simulation. No real funds are involved. <button data-chpin style="color:var(--pri2);font-weight:600;font-size:12.5px">Change PIN</button></p>
      <div class="bk-h">Transaction history</div>
      ${b.txs.length ? b.txs.map((t) => { const m = TX[t.type] || TX.deposit; return `<div class="bk-tx"><div class="bk-ti">${t.type === 'send' ? avatar({ handle: t.to, hue: t.hue ?? 280 }, 'round s') : `<span class="bk-ic ${t.type}">${t.type === 'deposit' ? I.plus : I.swap}</span>`}</div>
        <div class="bk-tm"><b>${m.l(t)}</b><small>${fmtTime(t.ts)}${t.note ? ' · ' + esc(t.note) : ''}</small></div>
        <div class="bk-ta"><b class="${t.usd > 0 ? 'up' : ''}">${t.usd > 0 ? '+' : '−'}${fmtUsd(Math.abs(t.usd))}</b><small>Bal ${fmtUsd(t.bal)}</small></div></div>`; }).join('') : `<div class="bk-empty">No transactions yet. Tap Deposit to add virtual funds.</div>`}`;
  }

  // Sheet jumlah generik: chip cepat + input + tombol.
  function amountSheet({ title, desc, avail, quick, cta, extra = '', pre, run }) {
    const pct = avail != null;
    const chips = pct ? [25, 50, 100].map((p) => `<button data-p="${p}">${p === 100 ? 'Max' : p + '%'}</button>`).join('') : quick.map((v) => `<button data-v="${v}">$${v.toLocaleString('en-US')}</button>`).join('');
    const sh = openSheet(`<div class="sh-t">${title}</div><p class="mut" style="margin:0 0 12px;line-height:1.45">${desc}</p>${extra}
      <div class="qa">${chips}</div><div class="field"><span>$</span><input id="am" type="number" inputmode="decimal" min="0" placeholder="0.00"></div>
      <div class="mut" style="font-size:13px">Confirm with your PIN</div>${pinIn('pin', '6-digit PIN')}
      <div class="bk-er" id="er"></div><button class="btn w" id="go">${cta}</button>`);
    const am = sh.querySelector('#am'); if (pre) am.value = pre;
    sh.addEventListener('click', (e) => {
      const v = e.target.closest('[data-v]'), p = e.target.closest('[data-p]');
      if (v) am.value = v.dataset.v;
      if (p) am.value = (Math.floor(avail * (+p.dataset.p / 100) * 100) / 100).toFixed(2);
      if (v || p) sh.querySelectorAll('.qa button').forEach((x) => x.classList.toggle('on', x === (v || p)));
    });
    sh.querySelector('#go').onclick = async () => {
      const btn = sh.querySelector('#go'), er = sh.querySelector('#er'); btn.disabled = true; er.textContent = '';
      const pr = await checkPin(sh.querySelector('#pin').value);
      if (!pr.ok) { er.textContent = pr.err; btn.disabled = false; return; }
      bankAuthorize();
      const r = run(parseFloat(am.value), sh);
      if (r.ok) closeSheet(); else { er.textContent = r.err; btn.disabled = false; }
    };
  }
  function pinSheet() {
    const sh = openSheet(`<div class="sh-t">Change PIN</div>${pinIn('o', 'Current PIN')}${pinIn('n', 'New 6-digit PIN')}${pinIn('n2', 'Repeat new PIN')}
      <div class="bk-er" id="er"></div><button class="btn w" id="go">Save new PIN</button>`);
    sh.querySelector('#go').onclick = async () => {
      const btn = sh.querySelector('#go'), v = (id) => sh.querySelector('#' + id).value; btn.disabled = true;
      const r = await changePin(v('o'), v('n'), v('n2'));
      if (r.ok) { closeSheet(); showToast('PIN updated', 'ok'); } else { sh.querySelector('#er').textContent = r.err; btn.disabled = false; }
    };
  }
  const METHODS = ['Virtual card', 'Bank transfer', 'E-wallet'];
  function act(a) {
    const bp = portfolio().total * SOL_USD();
    if (a === 'deposit') {
      let m = METHODS[0];
      amountSheet({ title: 'Deposit', desc: `Add virtual funds to your bank account. Up to ${fmtUsd(BANK_LIMIT.deposit)} per deposit, ${fmtUsd(BANK_LIMIT.daily)} per day.`, quick: [100, 500, 1000, 5000], cta: 'Deposit',
        extra: `<div class="qa bk-m">${METHODS.map((x, i) => `<button data-m="${x}" class="${i ? '' : 'on'}">${x}</button>`).join('')}</div>`,
        run: (v, sh) => bankDeposit(v, m) });
      const sh = document.querySelector('.sheet');
      sh.addEventListener('click', (e) => { const x = e.target.closest('[data-m]'); if (x) { m = x.dataset.m; sh.querySelectorAll('[data-m]').forEach((y) => y.classList.toggle('on', y === x)); } });
    } else if (a === 'fund') {
      amountSheet({ title: 'Move to Buying Power', desc: `Available in bank: ${fmtUsd(S.bank.usd)}. Converted to SOL at $${SOL_USD()}.`, avail: S.bank.usd, cta: 'Move funds', run: (v) => bankFund(v) });
    } else if (a === 'withdraw') {
      amountSheet({ title: 'Withdraw to bank', desc: `Buying Power available: ${fmtUsd(bp)}. Moves your SOL balance back into the bank.`, avail: bp, cta: 'Withdraw', run: (v) => bankWithdraw(v) });
    } else if (a === 'send') {
      amountSheet({ title: 'Send to a user', desc: `Available in bank: ${fmtUsd(S.bank.usd)}. Pick a trader or type a handle.`, avail: S.bank.usd, cta: 'Send',
        extra: `<div class="field"><span>@</span><input id="to" list="hl" placeholder="handle" autocapitalize="off" autocomplete="off"><datalist id="hl">${bots.map((b) => `<option value="${esc(b.handle)}">`).join('')}</datalist></div>
          <div class="field"><input id="nt" maxlength="60" placeholder="Note (optional)"></div>`,
        run: (v, sh) => bankSend(sh.querySelector('#to').value, v, sh.querySelector('#nt').value) });
    }
  }
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-chpin]')) return pinSheet();
    if (e.target.closest('[data-lock]')) { lock(); draw(); return; }
    const a = e.target.closest('[data-act]'); if (a) return act(a.dataset.act);
    if (e.target.closest('[data-copy]')) { try { navigator.clipboard.writeText(String(S.bank.acct)); } catch (err) { /* abaikan */ } showToast('Account number copied'); }
  });
  draw();
  return { state: draw, destroy: () => document.getElementById('view').classList.remove('nonav') };
}
