// Sheet "<Chain> Wallets": pilih wallet aktif, buat wallet baru, dan pindahkan SOL antar wallet.
import { S, walletList, walletAddress, switchWallet, createWallet, transferWallet, walletsLocked, MAX_WALLETS, SOL_USD } from './engine.js';
import { I, avatar, openSheet, closeSheet, showToast, hashStr } from './ui.js';
import { esc, fmtSol, fmtUsd } from './util.js';
import { chainBadge } from './sheets.js';
import { chainById } from './chains.js';
import { shortCA } from './address.js';

const copy = async (txt) => { try { await navigator.clipboard.writeText(txt); } catch (e) { /* abaikan */ } showToast('Address copied'); };

// chainId: chain yang sedang dilihat. Hanya Solana yang disimulasikan, chain lain menampilkan alamat EVM dengan saldo 0.
export function walletsSheet({ chainId = 'solana', onChange } = {}) {
  const ch = chainById(chainId), sim = ch.id === 'solana', kind = sim ? 'solana' : 'evm';
  let pick = S.wallet;
  const locked = walletsLocked();

  function html() {
    const list = walletList({ kind });
    const rows = list.map((w) => {
      const addr = walletAddress(w.id, ch.id), on = w.id === pick;
      const usd = sim ? w.total * SOL_USD() : 0, sol = sim ? w.total : 0;
      return `<div class="wl-row ${on ? 'on' : ''}" data-id="${w.id}" role="checkbox" aria-checked="${on}" tabindex="0">
        <span class="wl-av">${avatar({ seed: hashStr(w.id), hue: w.hue }, 'round s')}<i class="wl-ch">${chainBadge(ch.name, 16)}</i></span>
        <span class="wl-m"><b>${esc(w.name)}${w.pub ? '<em class="wl-pub">Public</em>' : ''}</b>
          <span class="wl-ad">${shortCA(addr)}<button type="button" data-copy="${addr}" aria-label="Copy address">${I.copy}</button></span></span>
        <span class="wl-v"><b>${fmtUsd(usd)}</b><span><i class="wl-sol">${I.sol}</i>${fmtSol(sol, 4)}</span></span>
        <i class="wl-ck" aria-hidden="true"></i></div>`;
    }).join('');
    const note = locked ? `<p class="wl-note">Extra wallets are not available on cloud accounts yet.</p>` : !sim ? `<p class="wl-note">RIFT simulates Solana only, so ${esc(ch.name)} wallets stay empty.</p>` : '';
    return `<div class="sh-t wl-t">${chainBadge(ch.name, 34)}<span>${esc(ch.name)} Wallets</span></div>
      <div class="wl-hd"><span>Wallets <b>${list.some((w) => w.id === pick) ? 1 : 0}/${list.length}</b></span><span>Tap a wallet to use it</span></div>
      <div class="wl-list">${rows}</div>${note}
      <div class="wl-act"><button type="button" class="btn" data-new ${locked || list.length >= MAX_WALLETS ? 'disabled' : ''}>+ Create wallet</button>
        <button type="button" class="btn" data-xfer ${locked || list.length < 2 || !sim ? 'disabled' : ''}>Transfer</button></div>
      <button type="button" class="wl-mng" data-manage>Manage wallets ›</button>
      <div class="wl-apply"><button type="button" class="btn w" data-apply>Apply (1)</button></div>`;
  }

  const sh = openSheet(html());
  const draw = () => { sh.innerHTML = '<div class="grab"></div>' + html(); };
  const pickRow = (e) => {
    const cp = e.target.closest('[data-copy]'); if (cp) { e.stopPropagation(); copy(cp.dataset.copy); return true; }
    const row = e.target.closest('.wl-row'); if (row) { pick = row.dataset.id; draw(); return true; }
    return false;
  };
  sh.addEventListener('click', (e) => {
    if (pickRow(e)) return;
    if (e.target.closest('[data-new]')) {
      const r = createWallet(ch.id); if (!r.ok) return showToast(r.err, 'err');
      if (sim) pick = r.wallet.id; draw(); showToast(r.wallet.name + ' created'); return;
    }
    if (e.target.closest('[data-xfer]')) return transferSheet(() => walletsSheet({ chainId, onChange }), pick);
    if (e.target.closest('[data-manage]')) { closeSheet(); location.hash = '#/wallets'; return; }
    if (e.target.closest('[data-apply]')) {
      if (!sim) return closeSheet();
      const r = switchWallet(pick); if (!r.ok) return showToast(r.err, 'err');
      closeSheet();
      if (r.wallet) showToast('Using ' + r.wallet.name);
      if (onChange) onChange();
    }
  });
  sh.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const row = e.target.closest('.wl-row'); if (row) { e.preventDefault(); pick = row.dataset.id; draw(); } } });
  return sh;
}

export function transferSheet(back, fromId, toId) {
  const list = walletList({ kind: 'solana' });
  const a0 = list.find((w) => w.id === fromId) || list.find((w) => w.id !== toId && w.total > 0) || list.find((w) => w.id !== toId);
  const b0 = list.find((w) => w.id === toId) || list.find((w) => w.id !== a0.id);
  const opt = (w, sel) => `<option value="${w.id}" ${sel ? 'selected' : ''}>${esc(w.name)} · ${fmtSol(w.balance, 4)} SOL</option>`;
  const sh = openSheet(`<div class="sh-t">Transfer between wallets</div>
    <label class="wl-l">From</label><select id="tf-a" class="wl-sel">${list.map((w) => opt(w, w.id === a0.id)).join('')}</select>
    <label class="wl-l">To</label><select id="tf-b" class="wl-sel">${list.map((w) => opt(w, w.id === b0.id)).join('')}</select>
    <label class="wl-l">Amount</label>
    <div class="field"><input id="tf-n" type="number" inputmode="decimal" step="0.01" min="0.001" placeholder="0.00"><span>SOL</span></div>
    <div class="wl-pc"><button type="button" data-p="25">25%</button><button type="button" data-p="50">50%</button><button type="button" data-p="100">Max</button></div>
    <div class="wl-er" id="tf-er" role="alert"></div>
    <div class="wl-act"><button type="button" class="btn" data-back>Back</button><button type="button" class="btn w" id="tf-go">Transfer</button></div>`);
  const $ = (s) => sh.querySelector(s), bal = (id) => (list.find((w) => w.id === id) || { balance: 0 }).balance;
  sh.addEventListener('click', (e) => {
    const p = e.target.closest('[data-p]');
    if (p) { $('#tf-n').value = (Math.floor(bal($('#tf-a').value) * (+p.dataset.p / 100) * 1e4) / 1e4).toString(); return; }
    if (e.target.closest('[data-back]')) return back();
    if (e.target.closest('#tf-go')) {
      const r = transferWallet($('#tf-a').value, $('#tf-b').value, parseFloat($('#tf-n').value));
      if (!r.ok) { $('#tf-er').textContent = r.err; return; }
      showToast('Moved ' + r.sol + ' SOL', 'ok'); back();
    }
  });
}
