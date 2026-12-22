// Manage Wallets: daftar wallet, Add Wallet (Create / Import), aksi per wallet, Archived, dan Delete.
// Semuanya virtual: hanya wallet Solana yang bisa dipakai trading, wallet EVM hanya punya alamat dengan saldo 0.
import {
  S, SOL_USD, MAX_WALLETS, walletList, walletById, walletAddress, walletsLocked, tokens,
} from '../engine.js';
import {
  createWallet, renameWallet, publishWallet, archiveWallet, restoreWallet, deleteWallet, walletKey, importWallet, convertWallet, switchWallet,
} from '../walletapi.js';
import { I, avatar, openSheet, closeSheet, showToast, hashStr, emptyState, emptyWalletIllo } from '../ui.js';
import { esc, fmtSol, fmtUsd } from '../util.js';
import { CHAINS, chainById, chainIcon } from '../chains.js';
import { shortCA } from '../address.js';
import { transferSheet } from '../walletsheet.js';
import { sendFlow } from '../sendto.js';

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  convert: svg('<path d="M3 17l5-10 4 8 4-8 5 10"/>'),
  transfer: svg('<path d="M4 9h15l-4-4M20 15H5l4 4"/>'),
  rename: svg('<path d="M4 20h16M6 16l10-11 3 3L9 19H6z"/>'),
  pub: svg('<path d="M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.500"/>'),
  archive: svg('<path d="M12 3l9 5-9 5-9-5zM3 14l9 5 9-5"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="1.500"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  down: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
};
const EVM_NOTE = 'RIFT simulates Solana only, so EVM wallets stay empty.';

const addrOf = (w) => walletAddress(w.id, w.kind === 'solana' ? 'solana' : 'ethereum');
const pic = (w) => avatar({ seed: hashStr(w.id), hue: w.hue }, 'round s');
const usdOf = (w) => fmtUsd(w.total * SOL_USD());
const pubTag = (w) => (w.pub ? '<em class="wl-pub">Public</em>' : '');
const adLine = (w, label, icon = '') => `<span class="wl-ad mw-ad">${icon}${label ? esc(label) + ' · ' : ''}${shortCA(addrOf(w))}<button type="button" data-copy="${addrOf(w)}" aria-label="Copy address">${I.copy}</button></span>`;
const chev = `<span class="mw-go">${I.chevR}</span>`;

async function copy(txt, msg = 'Address copied') {
  try { await navigator.clipboard.writeText(txt); showToast(msg); } catch (e) { showToast('Copy is not available', 'err'); }
}
// Tombol salin di dalam baris/sheet tidak boleh ikut memicu aksi lain.
function copied(e) {
  const c = e.target.closest('[data-copy]');
  if (!c) return false;
  e.stopPropagation(); copy(c.dataset.copy); return true;
}

// ---------- Add Wallet ----------
function addSheet() {
  const opt = (id, icon, title, note) => `<button type="button" class="mw-opt" data-add="${id}"><span class="mw-circ"><span class="mw-ic">${icon}</span></span><span class="g"><b>${title}</b><small>${note}</small></span>${chev}</button>`;
  const sh = openSheet(`<div class="sh-t">Add Wallet</div>${opt('create', IC.plus, 'Create Wallet', 'New wallet on any chain')}${opt('import', IC.down, 'Import Wallet', 'Restore with a RIFT simulation key')}`);
  sh.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    if (b.dataset.add === 'create') chainPick(); else importSheet();
  });
}
function chainPick() {
  let pick = 'solana';
  const sh = openSheet(`<div class="sh-t">Select Chain</div><div class="mw-chains" role="radiogroup">${CHAINS.filter((c) => c.id !== 'all').map((c) => `<div class="opt ${c.id === pick ? 'on' : ''}" data-ch="${c.id}" role="radio" aria-checked="${c.id === pick}" tabindex="0"><span class="l">${chainIcon(c, 36)}<span>${esc(c.name)}</span></span><i class="radio"></i></div>`).join('')}</div>
    <button type="button" class="btn w" data-mk style="margin-top:12px">Create Wallet</button>`);
  const choose = (d) => { pick = d.dataset.ch; sh.querySelectorAll('[data-ch]').forEach((x) => { x.classList.toggle('on', x === d); x.setAttribute('aria-checked', x === d); }); };
  sh.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-ch]'); if (d) return choose(d);
    if (!e.target.closest('[data-mk]')) return;
    const r = await createWallet(pick); if (!r.ok) return showToast(r.err, 'err');
    doneSheet(r.wallet, 'Wallet created successfully');
  });
  sh.addEventListener('keydown', (e) => { const d = e.target.closest('[data-ch]'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(d); } });
}
function doneSheet(w, title) {
  const ch = chainById(w.chain);
  const sh = openSheet(`<div class="mw-ok" aria-hidden="true">✓</div><h2 class="mw-okt">${title}</h2>
    <div class="mw-card">${pic(w)}<span class="mw-m"><b>${esc(w.name)}</b>${adLine(w, ch.name, `<span aria-hidden="true">${chainIcon(ch, 18)}</span>`)}</span><strong class="mut">${usdOf(w)}</strong></div>
    <button type="button" class="btn w" data-dep>Deposit</button>`);
  sh.addEventListener('click', (e) => { if (copied(e)) return; if (e.target.closest('[data-dep]')) depositSheet(w.id); });
}
function importSheet() {
  const sh = openSheet(`<div class="sh-t">Import Wallet</div>
    <p class="mut" style="margin:0 0 12px;line-height:1.45">Restore a wallet you deleted, using its RIFT key (starts with <b>rift-sim-</b>). Never paste a real private key.</p>
    <input class="mw-in" id="mw-key" placeholder="rift-sim-..." autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="RIFT simulation key">
    <div class="wl-er" id="mw-er" role="alert"></div><button type="button" class="btn w" data-imp>Import</button>`);
  sh.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-imp]')) return;
    const r = await importWallet(sh.querySelector('#mw-key').value);
    if (!r.ok) { sh.querySelector('#mw-er').textContent = r.err; return; }
    closeSheet(); showToast(r.wallet.name + ' restored', 'ok');
  });
}

// ---------- Aksi per wallet ----------
// Saldo tidak bisa ditambah dari luar: Deposit hanya menampilkan alamat dan pindah dana dari wallet sendiri.
function depositSheet(id) {
  const w = walletById(id); if (!w) return;
  const sol = w.kind === 'solana';
  const sh = openSheet(`<div class="sh-t">Deposit to ${esc(w.name)}</div><div class="mw-key">${addrOf(w)}</div>
    <p class="mut" style="margin:0 0 14px;line-height:1.45">${sol ? 'This is a virtual address. SOL can\'t be added from outside the game; move it from your other RIFT wallets.' : EVM_NOTE}</p>
    <button type="button" class="btn" data-cp style="margin-bottom:10px">Copy address</button>${sol ? '<button type="button" class="btn w" data-xf>Transfer from my wallets</button>' : ''}`);
  sh.addEventListener('click', (e) => {
    if (e.target.closest('[data-cp]')) return copy(addrOf(w));
    if (e.target.closest('[data-xf]')) startTransfer(null, w.id);
  });
}
function startTransfer(fromId, toId) {
  if (walletList({ kind: 'solana' }).length < 2) return showToast('Create a second Solana wallet first', 'err');
  const id = toId || fromId;
  transferSheet(() => walletSheet(id), fromId, toId);
}
function withdrawSheet(id) {
  const w = walletById(id); if (!w) return;
  if (w.kind !== 'solana') return showToast(EVM_NOTE);
  const sh = openSheet(`<div class="sh-t">Withdraw from ${esc(w.name)}</div>
    <button type="button" class="btn" data-own style="margin-bottom:10px">To my other wallet</button>
    <button type="button" class="btn w" data-send ${walletsLocked() ? 'disabled' : ''}>Send to a trader</button>${walletsLocked() ? '<p class="wl-note">Sending to traders is not available on cloud accounts yet.</p>' : ''}`);
  sh.addEventListener('click', async (e) => {
    if (e.target.closest('[data-own]')) return startTransfer(w.id);
    if (!e.target.closest('[data-send]')) return;
    // Kirim memakai Buying Power wallet aktif, jadi wallet ini dijadikan aktif dulu.
    if (!w.active) { const r = await switchWallet(w.id); if (!r.ok) return showToast(r.err, 'err'); showToast('Using ' + w.name); }
    closeSheet(); sendFlow();
  });
}
function convertSheet(id) {
  const w = walletById(id); if (!w) return;
  if (w.kind !== 'solana') return showToast(EVM_NOTE);
  const src = w.active ? S : S.wallets.find((x) => x.id === id).data;
  const held = Object.entries((src && src.positions) || {}).filter(([, p]) => p.qty > 0);
  if (!held.length) return showToast('No tokens to convert in ' + w.name);
  const sh = openSheet(`<div class="sh-t">Convert to SOL</div><p class="mut" style="margin:0 0 12px;line-height:1.45">Sells every token in ${esc(w.name)} at the current price.</p>
    <div class="mw-chains">${held.map(([tid, p]) => `<div class="opt"><span>${esc(p.sym)}</span><span class="mut">${tokens.get(tid) ? '' : 'Unavailable'}</span></div>`).join('')}</div>
    <button type="button" class="btn w" data-cv style="margin-top:12px">Convert ${held.length} token${held.length > 1 ? 's' : ''}</button>`);
  sh.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-cv]')) return;
    const r = await convertWallet(id); if (!r.ok) return showToast(r.err, 'err');
    showToast(r.failed ? `Converted ${r.sold}, ${r.failed} failed (slippage)` : `Converted ${r.sold} to SOL`, r.failed ? 'err' : 'ok');
    walletSheet(id);
  });
}
function renameSheet(id) {
  const w = walletById(id); if (!w) return;
  const sh = openSheet(`<div class="sh-t">Rename</div><input class="mw-in" id="mw-nm" maxlength="20" value="${esc(w.name)}" aria-label="Wallet name">
    <div class="wl-er" id="mw-er" role="alert"></div><button type="button" class="btn w" data-ok>Save</button>`);
  sh.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-ok]')) return;
    const r = await renameWallet(id, sh.querySelector('#mw-nm').value);
    if (!r.ok) { sh.querySelector('#mw-er').textContent = r.err; return; }
    closeSheet(); showToast('Wallet renamed', 'ok');
  });
}
function confirmSheet(title, note, label, onOk) {
  const sh = openSheet(`<div class="sh-t">${title}</div><p class="mut" style="margin:0 0 16px;line-height:1.5">${note}</p><button type="button" class="btn w" data-ok>${label}</button>`);
  sh.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) onOk(); });
}
// "Verifikasi akun": pemain mengetik username-nya sebelum key simulasi ditampilkan.
function exportSheet(id) {
  const w = walletById(id); if (!w) return;
  const sh = openSheet(`<div class="sh-t">Export Private key</div><p class="mut" style="margin:0 0 12px;line-height:1.45">Type your username <b>${esc(S.handle)}</b> to verify.</p>
    <input class="mw-in" id="mw-u" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Username">
    <div class="wl-er" id="mw-er" role="alert"></div><button type="button" class="btn w" data-ok>Verify</button>`);
  sh.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-ok]')) return;
    if (sh.querySelector('#mw-u').value.trim().replace(/^@/, '').toLowerCase() !== S.handle.toLowerCase()) { sh.querySelector('#mw-er').textContent = 'Username does not match'; return; }
    const key = await walletKey(id);
    if (!key) return showToast('Cannot export the key right now', 'err');
    const s2 = openSheet(`<div class="sh-t">${esc(w.name)} key</div><div class="mw-key">${key}</div><p class="mut" style="margin:0 0 14px;line-height:1.45">A simulation key. It only restores this wallet inside RIFT.</p><button type="button" class="btn w" data-cp>Copy key</button>`);
    s2.addEventListener('click', (ev) => { if (ev.target.closest('[data-cp]')) copy(key, 'Key copied'); });
  });
}

function walletSheet(id) {
  const w = walletById(id); if (!w) return closeSheet();
  const act = (a, icon, title, note, off) => `<button type="button" class="mw-act" data-a="${a}" ${off ? 'disabled' : ''}><span class="mw-ic">${icon}</span><span class="g"><b>${title}</b><small>${note}</small></span>${chev}</button>`;
  const sh = openSheet(`<div class="mw-top">${pic(w)}<span class="mw-m"><b>${esc(w.name)}${pubTag(w)}</b>${adLine(w, '')}</span><strong>${usdOf(w)}</strong></div>
    <div class="mw-two"><button type="button" class="btn" data-a="withdraw">Withdraw</button><button type="button" class="btn pri" data-a="deposit">Deposit</button></div>
    <div class="mw-acts">${act('convert', IC.convert, 'Convert', 'Convert your tokens to SOL')}${act('transfer', IC.transfer, 'Transfer', 'From your other RIFT wallets')}${act('rename', IC.rename, 'Rename', 'Shown across the app')}
    ${act('public', IC.pub, w.pub ? 'Public' : 'Set as Public', w.pub ? 'This wallet shows on your profile.' : 'Show this wallet on your profile. Can\'t be undone.', w.pub)}
    ${act('archive', IC.archive, 'Archive', 'Hide from the list. Restore any time.')}${act('delete', IC.trash, 'Delete Wallet', 'You keep the key. Re-import any time.')}${act('export', IC.lock, 'Export Private key', 'Requires account verification')}</div>`);
  sh.addEventListener('click', async (e) => {
    if (copied(e)) return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'withdraw') return withdrawSheet(id);
    if (a === 'deposit') return depositSheet(id);
    if (a === 'convert') return convertSheet(id);
    if (a === 'transfer') return w.kind === 'solana' ? startTransfer(null, id) : showToast(EVM_NOTE);
    if (a === 'rename') return renameSheet(id);
    if (a === 'public') return confirmSheet('Set as Public', `Show ${esc(w.name)} on your profile. This can't be undone.`, 'Set as Public', async () => { const r = await publishWallet(id); if (!r.ok) return showToast(r.err, 'err'); walletSheet(id); });
    if (a === 'archive') { const r = await archiveWallet(id); if (!r.ok) return showToast(r.err, 'err'); closeSheet(); return showToast(w.name + ' archived'); }
    if (a === 'delete') { closeSheet(); location.hash = '#/wallets/delete-' + id; return; }
    if (a === 'export') exportSheet(id);
  });
}

// ---------- Halaman ----------
const header = (title, add) => `<div class="mw-h"><button type="button" class="ib" data-back aria-label="Back">${I.back}</button><h1>${title}</h1>${add ? '<button type="button" class="ib" data-plus aria-label="Add wallet">+</button>' : '<span></span>'}</div>`;
const rowHtml = (w, right) => `<div class="mw-row" data-w="${w.id}" role="button" tabindex="0">${pic(w)}<span class="mw-m"><b>${esc(w.name)}${pubTag(w)}</b>${adLine(w, w.kind === 'solana' ? 'Solana' : 'EVM')}</span>${right || `<strong data-val="${w.id}">${usdOf(w)}</strong>${chev}`}</div>`;

export function mount(root, { arg } = {}) {
  const delId = arg && arg.startsWith('delete-') ? arg.slice(7) : '', archived = arg === 'archived';
  const el = document.createElement('div'); el.className = 'mw'; root.appendChild(el);

  function draw() {
    if (archived) {
      const list = walletList({ archived: true });
      el.innerHTML = header('Archived Wallets') + (list.length
        ? `<div class="mw-list">${list.map((w) => rowHtml(w, `<strong data-val="${w.id}">${usdOf(w)}</strong><button type="button" class="btn sm" data-restore="${w.id}">Restore</button>`)).join('')}</div>`
        : emptyState('No archived wallets', emptyWalletIllo));
      return;
    }
    const list = walletList();
    el.innerHTML = header('Manage Wallets', true) + `<div class="mw-list">${list.map((w) => rowHtml(w)).join('')}</div>
      <button type="button" class="mw-arc" data-go="#/wallets/archived">Archived Wallets ›</button>
      <p class="mw-note">Up to ${MAX_WALLETS} Solana and ${MAX_WALLETS} EVM wallets.</p>`;
  }
  function drawDelete() {
    const w = walletById(delId);
    if (!w) { location.replace('#/wallets'); return; }
    el.classList.add('mw-page');
    el.innerHTML = header('Delete Wallet') + `<div class="mw-warn"><i>i</i><span>Back up your private key first. Without it, this wallet's assets can't be recovered after deletion. Pending orders for this wallet will be closed.</span></div>
      <div class="mw-card">${pic(w)}<span class="mw-m"><b>${esc(w.name)}</b><span class="mut">${shortCA(addrOf(w))}</span></span><span class="r"><strong>${usdOf(w)}</strong><span class="mut">Total assets</span></span></div>
      <div class="mw-foot"><label class="mw-chk"><input type="checkbox" id="mw-ok"><span>I've backed up my key and understand deletion is permanent.</span></label><button type="button" class="btn w" data-del disabled>Delete</button></div>`;
  }

  el.addEventListener('change', (e) => { if (e.target.id === 'mw-ok') el.querySelector('[data-del]').disabled = !e.target.checked; });
  el.addEventListener('click', async (e) => {
    if (copied(e)) return;
    if (e.target.closest('[data-plus]')) return addSheet();
    const rs = e.target.closest('[data-restore]');
    if (rs) { e.stopPropagation(); const r = await restoreWallet(rs.dataset.restore); if (!r.ok) return showToast(r.err, 'err'); showToast('Wallet restored', 'ok'); return; }
    if (e.target.closest('[data-del]')) {
      const r = await deleteWallet(delId); if (!r.ok) return showToast(r.err, 'err');
      showToast('Wallet deleted'); history.length > 1 ? history.back() : location.replace('#/wallets'); return;
    }
    const row = e.target.closest('[data-w]'); if (row && !archived) walletSheet(row.dataset.w);
  });
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-w]') && !archived) { e.preventDefault(); walletSheet(e.target.dataset.w); } });

  if (delId) { drawDelete(); return {}; }
  draw();
  return {
    tick: () => el.querySelectorAll('[data-val]').forEach((v) => { const w = walletById(v.dataset.val); if (w) v.textContent = usdOf(w); }),
    state: draw,
  };
}
