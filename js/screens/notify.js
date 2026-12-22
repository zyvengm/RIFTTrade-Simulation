// Notification Settings (#/notify[/sub]) dan kotak masuk notifikasi (#/inbox).
import { S, bots, save } from '../engine.js';
import { I, userAvatar, selectSheet, emptyState } from '../ui.js';
import { chainList, mountChain, setAll, allOn } from './chain-alerts.js';
import { prefs, inbox, markRead, clearInbox, unread, X_ACCOUNTS, SOUNDS, xPref, setXPref, playSound } from '../notify.js';
import { esc, fmtAge } from '../util.js';

let tab = 'general';
const ch = I.chevR.replace('<svg', '<svg class="nt-ch"');
const sw = (key, on, label) => `<button class="nt-sw ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-k="${key}"></button>`;
const head = (title, right = '') => `<div class="nt-hd"><button class="ib" data-back aria-label="Back">${I.back}</button><h1>${title}</h1><div class="nt-hr">${right}</div></div>`;
const text = (label, desc) => `<span class="nt-t"><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span>`;
const tog = (key, label, desc) => `<div class="nt-row" data-row="${key}">${text(label, desc)}${sw(key, prefs()[key], label)}</div>`;
const link = (to, label, desc, value = '') => `<button class="nt-row" data-go="#/notify/${to}">${text(label, desc)}${value ? `<span class="nt-v">${value}</span>` : ''}${ch}</button>`;
const sec = (t) => `<h2 class="nt-sec">${t}</h2>`;

const PERSON = '<svg viewBox="0 0 120 100" width="130" height="108" aria-hidden="true"><ellipse cx="60" cy="92" rx="34" ry="3.500" fill="#141414"/><circle cx="56" cy="30" r="13" fill="#2b2b2b" stroke="#444"/><path d="M32 84c0-18 10-30 24-30s24 12 24 30z" fill="#2b2b2b" stroke="#444"/><circle cx="82" cy="70" r="13" fill="#8b5cf6"/><path d="M82 63v14M75 70h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M24 12c.5 3.500 2 5 5.500 5.500-3.500.5-5 2-5.500 5.500-.5-3.500-2-5-5.500-5.500 3.500-.5 5-2 5.500-5.500z" fill="#a78bfa"/></svg>';

function general() {
  const p = prefs();
  return `${sec('Social Activity')}
    ${link('callouts', "Friends' Callouts", 'Get notified when friends post callouts')}
    ${link('trades', "Friends' Trades", 'Get notified when friends buy or sell')}
    ${tog('newFollowers', 'New Followers', 'Notifications when someone follows you')}
    ${tog('leaderboard', 'Leaderboard Alerts', 'Notify you when you reach the Top')}
    ${sec('Price Alerts')}
    ${link('price', 'Price Alerts', 'Price moves and market activity you care about')}
    ${sec('Account &amp; Platform')}
    ${tog('deposits', 'Deposits/Withdrawals', 'Alerts when you send SOL out of your wallet')}
    ${tog('announce', 'Announcements', 'Activity, market news, etc.')}
    ${tog('brief', 'Morning &amp; Night Brief Insights', 'Receive MEME Alpha every morning and night.')}
    ${tog('verified', 'Verified Tokens', 'Get notified when a token gets RIFT Verified')}
    ${tog('manifesto', 'Manifesto Alerts', 'Alerts for RIFT paid Manifesto')}
    ${link('x', 'X Tracker Alerts', 'Tweet alerts &amp; sounds for followed accounts', p.xTracker ? 'On' : 'Off')}`;
}
// Sub-halaman Friends' Callouts / Trades: saklar utama + daftar trader yang diikuti (bisa dibisukan satu-satu).
function friends(kind) {
  const p = prefs(), key = kind === 'callouts' ? 'friendsCallouts' : 'friendsTrades', muted = kind === 'callouts' ? 'mutedCallouts' : 'mutedTrades';
  const label = kind === 'callouts' ? "Friends' Callout" : "Friends' Trade";
  const list = S.follow.map((id) => bots.find((b) => b.id === id)).filter(Boolean);
  return `<div class="nt-row one">${text(`Enable ${label} Alerts`)}${sw(key, p[key], label + ' alerts')}</div>` + (list.length
    ? `<div class="${p[key] ? '' : 'nt-off'}">${list.map((b) => `<div class="nt-row nt-fr"><span data-trader="${b.id}" role="link" tabindex="0">${userAvatar(b, 'round s')}</span>${text(esc(b.handle))}${sw(muted + ':' + b.id, !p[muted].includes(b.id), b.handle)}</div>`).join('')}</div>`
    : `<div class="nt-empty">${PERSON}<div>No Data</div><a href="#/traders">Follow traders to get their alerts</a></div>`);
}
const price = () => `${tog('holdingsPrice', 'Holdings Price Alerts', 'Get notified when your holdings rise')}
  ${tog('watchPrice', 'Watchlist Price Alerts', 'Get notified when your watchlist tokens rise')}
  ${tog('calloutPrice', 'Callout Price Alerts', "Get notified when your friends' Callout tokens rise")}
  ${tog('trending', 'Trending Token Alerts', 'Alerts when multiple active traders buy the same token')}`;

const xRows = (q) => X_ACCOUNTS.filter((a) => (a.name + ' ' + a.tag).toLowerCase().includes(q.toLowerCase())).map((a) => {
  const s = xPref(a.id);
  return `<div class="nt-x">${userAvatar({ handle: a.name, hue: a.hue }, 'round s')}${text(a.name, a.tag)}
    <button class="nt-push ${s.push ? 'on' : ''}" data-push="${a.id}" aria-pressed="${s.push}" aria-label="Push alerts for ${a.name}">${s.push ? I.bell : I.bellOff}</button>
    <button class="nt-snd" data-snd="${a.id}" aria-label="Sound for ${a.name}">${s.sound}<i class="tri"></i></button></div>`;
}).join('') || emptyState('No Data');
const xPage = () => `<label class="search nt-search">${I.search}<input id="xq" placeholder="Search Handle" autocomplete="off"></label>
  <div class="nt-cols"><span>Handle | Tag</span><span>Push</span><span>Sound</span></div><div id="xl" class="${prefs().xTracker ? '' : 'nt-off'}">${xRows('')}</div>
  <p class="nt-note">These accounts are fictional. Posts are part of the simulation.</p>`;

export function mount(root, { arg } = {}) {
  if (/^[cwt]-/.test(arg || '')) return mountChain(root, arg);
  const sub = ['callouts', 'trades', 'price', 'x'].includes(arg) ? arg : '';
  function draw() {
    if (!sub) {
      root.innerHTML = `<div class="nt">${head('Notification Settings')}${tog('all', 'All notifications', prefs().all ? 'Turn off to silence everything in General and Chain Alerts' : 'Everything is silenced. Your choices below are kept.')}<div class="nt-tabs" role="tablist">${[['general', 'General'], ['chain', 'Chain Alerts']].map(([k, l]) => `<button role="tab" data-tab="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>${tab === 'general' ? general() : chainList()}</div>`;
    } else if (sub === 'x') root.innerHTML = `<div class="nt">${head('X Tracker Alerts', sw('xTracker', prefs().xTracker, 'X Tracker alerts'))}${xPage()}</div>`;
    else root.innerHTML = `<div class="nt">${head({ callouts: "Friends' Callouts", trades: "Friends' Trades", price: 'Price Alerts' }[sub])}${sub === 'price' ? price() : friends(sub)}</div>`;
  }
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-all]')) { setAll(!allOn()); draw(); return; }
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
    const s = e.target.closest('[data-k]') || (e.target.closest('[data-row]') && e.target.closest('[data-row]').querySelector('[data-k]'));
    if (s) {
      const [k, id] = s.dataset.k.split(':'), p = prefs();
      if (id) p[k] = p[k].includes(id) ? p[k].filter((x) => x !== id) : [...p[k], id];
      else p[k] = !p[k];
      save(); draw(); return;
    }
    const pb = e.target.closest('[data-push]'); if (pb) { setXPref(pb.dataset.push, { push: !xPref(pb.dataset.push).push }); $xl(); return; }
    const sn = e.target.closest('[data-snd]'); if (sn) { const id = sn.dataset.snd; selectSheet('Sound', SOUNDS, xPref(id).sound, (v) => { setXPref(id, { sound: v }); playSound(v); $xl(); }); }
  });
  const $xl = () => { root.querySelector('#xl').innerHTML = xRows(root.querySelector('#xq').value); };
  root.addEventListener('input', (e) => { if (e.target.id === 'xq') $xl(); });
  draw();
  return {};
}

const KIND = { callout: 'globe', trade: 'swap', follow: 'users', rank: 'trophy', price: 'trend', funds: 'wallet', announce: 'info', brief: 'clock', verified: 'check', chain: 'cube', trend: 'fire', x: 'x' };
export const inboxScreen = {
  mount(root) {
    let fresh = new Set(inbox().filter((x) => !x.read).map((x) => x.id));
    function draw() {
      const list = inbox();
      root.innerHTML = `<div class="nt">${head('Notifications', `<button class="ib" data-go="#/notify" aria-label="Notification settings">${I.gear}</button>`)}
        ${list.length ? `<div class="nt-bar"><span>${list.length} notification${list.length > 1 ? 's' : ''}</span><button data-clear>Clear all</button></div>` + list.map((x) => `<${x.go ? 'button' : 'div'} class="nt-item ${fresh.has(x.id) ? 'new' : ''}" ${x.go ? `data-go="${x.go}"` : ''}><span class="nt-ic">${I[KIND[x.kind]] || I.bell}</span>${text(esc(x.title), esc(x.body))}<time>${fmtAge(Date.now() - x.ts)}</time></${x.go ? 'button' : 'div'}>`).join('') : emptyState('No notifications yet')}</div>`;
    }
    const onNew = () => { inbox().forEach((x) => { if (!x.read) fresh.add(x.id); }); markRead(); draw(); };
    window.addEventListener('rift:inbox', onNew);
    root.addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) { clearInbox(); draw(); } });
    draw(); if (unread()) markRead();
    return { destroy: () => window.removeEventListener('rift:inbox', onNew) };
  },
};
