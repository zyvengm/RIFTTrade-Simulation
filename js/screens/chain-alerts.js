// Layar Chain Alerts: daftar chain, halaman per chain, Tracked Wallet, dan Trenches Alerts.
import { S, bots, save, SOL_USD } from '../engine.js';
import { I, userAvatar, showToast } from '../ui.js';
import { chainIcon } from '../chains.js';
import { person } from '../leaders.js';
import { ALERT_CHAINS, TYPES, GROUPS, MC_PRESETS, ITEMS, itemsOf, volOf, allOn, setAll, chain, wallet, setWallet } from '../chainalerts.js';
import { esc, fmtSol } from '../util.js';

const ch = () => I.chevR.replace('<svg', '<svg class="nt-ch"');
const sw = (attr, on, label) => `<button class="nt-sw ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" ${attr}></button>`;
const head = (title, right = '') => `<div class="nt-hd"><button class="ib" data-back aria-label="Back">${I.back}</button><h1>${title}</h1><div class="nt-hr">${right}</div></div>`;
const text = (label, desc) => `<span class="nt-t"><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span>`;
const NO_TOKENS = (name) => `<p class="nt-note">RIFT has no simulated tokens on ${name} yet, so these alerts are saved but will not fire.</p>`;

// Tab "Chain Alerts" di Notification Settings.
export const chainList = () => `<div class="nt-master">${text('Enable alerts for all chains')}${sw('data-all', allOn(), 'Alerts for all chains')}</div>
  ${ALERT_CHAINS.map((c) => `<button class="nt-row nt-chain" data-go="#/notify/c-${c.id}">${chainIcon(c, 22)}${text(c.name)}<span class="nt-v">${allOn() && chain(c.id).on ? 'Enabled' : 'Disabled'}</span>${ch()}</button>`).join('')}`;

function chainPage(c) {
  const s = chain(c.id), code = c.id === 'solana' ? 'SOL' : c.id === 'ethereum' ? 'ETH' : c.name.toUpperCase().replace(' ', '');
  return `${head(c.name + ' Notifications')}
    <div class="nt-master">${text(`Enable ${code} Alerts`, `Allow alerts for ${code} chain updates`)}${sw('data-c="on"', s.on, code + ' alerts')}</div>
    ${allOn() ? '' : '<p class="nt-note">Alerts for all chains are off. Turn them on in Chain Alerts.</p>'}
    <div class="${allOn() && s.on ? '' : 'nt-off'}">${itemsOf(c.id).map((k) => {
    const [label, desc] = ITEMS[k];
    if (k === 'wallet') return `<button class="nt-row" data-go="#/notify/w-${c.id}">${text(label, desc)}<span class="nt-v">${s.wallet ? 'Enabled' : 'Disabled'}</span>${ch()}</button>`;
    if (k === 'trenches') return `<button class="nt-row" data-go="#/notify/t-${c.id}">${text(label, desc)}${ch()}</button>`;
    return `<div class="nt-row" data-row>${text(label, desc)}${sw(`data-c="${k}"`, s[k], label)}</div>`;
  }).join('')}</div>${c.id === 'solana' ? '' : NO_TOKENS(c.name)}`;
}

// Satu kelompok rentang: pilihan cepat + isian "dari - sampai".
const range = (key, label, unit, presets, val, fmt) => `<div class="nt-grp"><h3>${label}</h3>
  <div class="nt-g3">${presets.map(([a, b]) => `<button class="nt-op ${String(val[0]) === String(a) && String(val[1]) === String(b) ? 'on' : ''}" data-pre="${key}:${a}:${b}">${fmt(a, b)}</button>`).join('')}</div>
  <div class="nt-rng">${[0, 1].map((i) => `<label><input type="number" inputmode="decimal" min="0" step="any" data-in="${key}:${i}" value="${val[i]}" aria-label="${label} ${i ? 'to' : 'from'}"><span>${unit}</span></label>`).join('<em>to</em>')}</div></div>`;

function walletPage(c, view, draft) {
  const s = chain(c.id), v = volOf(c.id);
  const tabs = `<div class="nt-tabs">${[['group', 'Group Notifications'], ['push', 'Push Notification Setting']].map(([k, l]) => `<button data-wt="${k}" class="${view === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (view === 'push') {
    const sel = (t) => (GROUPS[t] ? GROUPS[t].every((x) => draft.types.includes(x)) : draft.types.includes(t));
    return `${head('Tracked Wallet', sw('data-c="wallet"', s.wallet, 'Tracked Wallet alerts'))}${tabs}
      <div class="nt-grp"><h3>Type</h3><div class="nt-g3">${TYPES.map((t) => `<button class="nt-op chk ${sel(t) ? 'on' : ''}" data-type="${t}" aria-pressed="${sel(t)}">${t}</button>`).join('')}</div></div>
      ${range('vol', 'Vol', v.unit, v.presets.map((x) => [x, '']), draft.vol, (a) => `&gt; ${a} ${v.unit}`)}
      ${range('mc', 'MC $', 'K', MC_PRESETS, draft.mc, (a) => `&gt; ${a}K`)}
      ${c.id === 'solana' ? '' : NO_TOKENS(c.name)}<div class="nt-foot"><button class="btn pri" data-save>Save</button></div>`;
  }
  // Solana: wallet yang dilacak = trader yang diikuti. Chain lain belum punya trader.
  const list = c.id === 'solana' ? S.follow.map((id) => bots.find((b) => b.id === id)).filter(Boolean) : [];
  const anyD = list.some((b) => wallet(c.id, b.id).display), anyP = list.some((b) => wallet(c.id, b.id).push);
  return `${head('Tracked Wallet', sw('data-c="wallet"', s.wallet, 'Tracked Wallet alerts'))}${tabs}<div class="${s.wallet ? '' : 'nt-off'}">
    <div class="nt-gh"><span class="nt-chip">Default(${list.length})</span></div>
    <div class="nt-gb"><b>Group Notifications</b><button data-bulk="display">${I.eye}${anyD ? 'Disable' : 'Enable'} all</button><button data-bulk="push">${I.bell}${anyP ? 'Disable' : 'Enable'} all</button></div>
    ${list.length ? `<div class="nt-cols w"><span>Friends</span><span>Display</span><span>Push</span></div>` + list.map((b) => {
    const w = wallet(c.id, b.id), p = person(b.id);
    return `<div class="nt-x w"><span data-trader="${b.id}" role="link" tabindex="0">${userAvatar(b, 'round s')}</span>${text(esc(b.handle), p ? fmtSol(p.cap / SOL_USD(), 2) + ' SOL' : '')}
      <button class="nt-ic2 ${w.display ? 'on' : ''}" data-w="display:${b.id}" aria-pressed="${w.display}" aria-label="Show ${esc(b.handle)}">${I.eye}</button>
      <button class="nt-ic2 ${w.push ? 'on' : ''}" data-w="push:${b.id}" aria-pressed="${w.push}" aria-label="Popup for ${esc(b.handle)}">${w.push ? I.bell : I.bellOff}</button></div>`;
  }).join('') : `<div class="nt-empty"><div>No followers</div>${c.id === 'solana' ? '<a href="#/traders">Follow traders to track their wallets</a>' : ''}</div>`}</div>
    ${c.id === 'solana' ? '' : NO_TOKENS(c.name)}`;
}

const PRE = {
  new: { mc: [[5, 10], [10, 50], [50, 100]], vol: [[5, 10], [10, 50], [50, 100]], age: [[1, 5], [5, 10], [10, 30]] },
  mig: { mc: [[20, 50], [50, 100], [100, 200]], vol: [[10, 50], [50, 100], [100, 200]], age: [[1, 10], [10, 30], [30, 60]] },
};
function trenchPage(c, view, d) {
  const name = view === 'new' ? 'New' : 'Migrated', p = PRE[view];
  const k = (a, b) => `${a}K-${b}K`, m = (a, b) => `${a}m-${b}m`;
  return `${head('Trenches Alerts')}<div class="nt-tabs">${[['new', 'New'], ['mig', 'Migrated']].map(([v, l]) => `<button data-tt="${v}" class="${view === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="nt-row one">${text(`[${name}] Custom Notification`)}${sw('data-tr', d.on, name + ' custom notification')}</div>
    ${d.on ? range('mc', 'MC($)', 'K', p.mc, d.mc, k) + range('vol', '1h Vol($)', 'K', p.vol, d.vol, k) + range('age', 'Age', 'm', p.age, d.age, m) : ''}
    ${c.id === 'solana' ? '' : NO_TOKENS(c.name)}<div class="nt-foot"><button class="btn pri" data-confirm>Confirm</button></div>`;
}

// arg: "c-<chain>" halaman chain, "w-<chain>" Tracked Wallet, "t-<chain>" Trenches Alerts.
export function mountChain(root, arg) {
  const kind = arg[0], c = ALERT_CHAINS.find((x) => x.id === arg.slice(2));
  if (!c) { location.replace('#/notify'); return {}; }
  const s = () => chain(c.id);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  let view = kind === 't' ? 'new' : 'group';
  // Isian belum berlaku sampai Save / Confirm ditekan.
  let draft = kind === 't' ? { new: copy(s().new), mig: copy(s().mig) } : { types: s().types.slice(), vol: s().vol.slice(), mc: s().mc.slice() };
  const target = () => (kind === 't' ? draft[view] : draft);
  const draw = () => {
    root.innerHTML = `<div class="nt">${kind === 'c' ? chainPage(c) : kind === 'w' ? walletPage(c, view, draft) : trenchPage(c, view, draft[view])}</div>`;
  };
  root.addEventListener('input', (e) => {
    const i = e.target.dataset.in; if (!i) return;
    const [key, n] = i.split(':'); target()[key][+n] = e.target.value;
  });
  root.addEventListener('click', (e) => {
    const hit = (q) => e.target.closest(q);
    let t;
    if ((t = hit('[data-c]') || (hit('[data-row]') && hit('[data-row]').querySelector('[data-c]')))) { s()[t.dataset.c] = !s()[t.dataset.c]; save(); draw(); return; }
    if ((t = hit('[data-wt]'))) { view = t.dataset.wt; draw(); return; }
    if ((t = hit('[data-tt]'))) { view = t.dataset.tt; draw(); return; }
    if (hit('[data-tr]')) { draft[view].on = !draft[view].on; draw(); return; }
    if ((t = hit('[data-pre]'))) {
      const [key, a, b] = t.dataset.pre.split(':'), val = target()[key], same = String(val[0]) === a && String(val[1]) === b;
      target()[key] = same ? ['', ''] : [a, b]; draw(); return;
    }
    if ((t = hit('[data-type]'))) {
      const set = GROUPS[t.dataset.type] || [t.dataset.type], on = set.every((x) => draft.types.includes(x));
      let next = draft.types.filter((x) => !set.includes(x)); if (!on) next = next.concat(set);
      // "Buy" / "Sell" tercentang bila kedua turunannya tercentang.
      Object.entries(GROUPS).forEach(([g, kids]) => { next = next.filter((x) => x !== g); if (kids.every((x) => next.includes(x))) next.push(g); });
      draft.types = next; draw(); return;
    }
    if ((t = hit('[data-w]'))) { const [k, id] = t.dataset.w.split(':'); setWallet(c.id, id, { [k]: !wallet(c.id, id)[k] }); draw(); return; }
    if ((t = hit('[data-bulk]'))) {
      const k = t.dataset.bulk, ids = c.id === 'solana' ? S.follow : [], any = ids.some((id) => wallet(c.id, id)[k]);
      ids.forEach((id) => setWallet(c.id, id, { [k]: !any })); draw(); return;
    }
    if (hit('[data-save]')) { Object.assign(s(), copy(draft)); save(); showToast('Saved', 'ok'); return; }
    if (hit('[data-confirm]')) { s().new = copy(draft.new); s().mig = copy(draft.mig); save(); showToast('Saved', 'ok'); }
  });
  draw();
  return {};
}
export { setAll, allOn };
