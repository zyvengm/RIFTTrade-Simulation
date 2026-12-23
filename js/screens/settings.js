// S11 Settings: menu utama + Notification Settings + Preferences + Wallet + Security.
import { S, save, resetAccount, portfolio, SOL_USD } from '../engine.js';
import * as cloud from '../cloud.js';
import { I, LOGO, userAvatar, openSheet, closeSheet, showToast } from '../ui.js';
import { tp } from '../tradeprefs.js';
import { esc, fmtSol, fmtUsd, shortAddr, hashStr } from '../util.js';

let page = 'main';
const ch = I.chevR.replace('<svg', '<svg class="ch"');
export function mount(root) {
  document.getElementById('view').classList.add('nonav');
  const hdr = (title, back) => `<div class="hd c"><button class="ib" ${back ? `data-sub="${back === true ? 'main' : back}"` : 'data-back'}>${I.back}</button><div class="ttl">${title}</div><span style="width:34px"></span></div>`;
  const item = (ic, label, attr, v = '') => `<button class="mi" ${attr}>${ic}<span class="g">${label}</span>${v ? `<span class="v">${v}</span>` : ''}${ch}</button>`;
  const tog = (key, label, desc, grp) => `<button class="mi" data-tg="${grp}:${key}" style="padding:16px 0"><span class="g"><b style="font-weight:600">${label}</b><div class="v" style="font-size:14px;margin-top:4px">${desc}</div></span><i class="sw ${(grp === 'notif' ? S.notif : S.settings)[key] ? 'on' : ''}"></i></button>`;
  const draw = () => {
    if (page === 'main') {
      root.innerHTML = `${hdr('Settings')}
        <div style="display:flex;gap:14px;align-items:center;padding:8px 16px">${userAvatar({ handle: S.handle, hue: 280, me: true }, 'round')}<div><b style="font-size:20px">${esc(S.handle)}</b><div class="pill" style="margin-top:8px;height:32px;font-size:13px;color:var(--mut)">UID: ${String(hashStr(S.handle)).slice(0, 8)} ${I.copy.replace('<svg', '<svg width="14" height="14"')}</div></div></div>
        <div class="rew" data-go="#/rewards"><div><b>Rewards</b><span>Earn credits from <em>trading volume</em></span></div><img src="${LOGO}" alt=""></div>
        <div class="sg">
          ${item(I.sliders, 'Trade Settings', 'data-sub="trade"')}${item(I.bell, 'Notification Settings', 'data-sub="notif"')}${item(I.wallet, 'Wallet Manager', 'data-wal')}${item(I.shield, 'Security', 'data-sub="sec"')}${item(I.sliders, 'Preferences', 'data-sub="pref"')}${item(I.ban, 'Blacklist', 'data-bl')}${item(I.gift, 'Rewards &amp; Tools', 'data-go="#/rewards"')}${item(I.help, 'Help &amp; Support', 'data-help')}${item(I.info, 'About Us', 'data-about', '1.0.0')}
        </div>`;
    } else if (page === 'notif') {
      root.innerHTML = `${hdr('Notification Settings', true)}<div class="tabs line" style="padding-top:6px"><button class="on" style="font-size:18px">General</button><button style="font-size:18px">Chain Alerts</button></div><div class="sg">
        <div class="mut" style="padding:16px 0 4px;border-left:3px solid #444;padding-left:8px;margin-top:10px">Social Activity</div>${tog('friendsCallouts', "Friends' Callouts", 'Get notified when friends post callouts', 'notif')}${tog('friendsTrades', "Friends' Trades", 'Get notified when friends buy or sell', 'notif')}${tog('newFollowers', 'New Followers', 'Notifications when someone follows you', 'notif')}${tog('leaderboard', 'Leaderboard Alerts', 'Notify you when you reach the Top', 'notif')}
        <div class="mut" style="padding:16px 0 4px;border-left:3px solid #444;padding-left:8px;margin-top:10px">Price Alerts</div>${tog('priceAlerts', 'Price Alerts', 'Price moves and market activity you care about', 'notif')}
        <div class="mut" style="padding:16px 0 4px;border-left:3px solid #444;padding-left:8px;margin-top:10px">Account &amp; Platform</div>${tog('announce', 'Announcements', 'Activity, market news, etc.', 'notif')}</div>`;
    } else if (page === 'trade') {
      const t = tp(), row = (ic, label, k, on) => `<button class="mi" data-tt="${k}">${ic}<span class="g">${label}</span><i class="sw ${on ? 'on' : ''}"></i></button>`;
      root.innerHTML = `${hdr('Trade Settings', true)}<div class="sg">${row(I.shield, 'Order Confirmation', 'confirm', t.confirm)}${row(I.bolt, 'Floating Button', 'floating', S.settings.quickButton !== false)}${row(I.wallet, 'Sell Inits', 'sellInits', t.sellInits)}${item(I.sliders, 'Chart Display', 'data-sub="chart"', t.chart === 'webview' ? 'WebView Trading' : 'Native Trading')}</div>
        <div class="mut" style="padding:8px 16px;font-size:13px;line-height:1.5">Order Confirmation asks before every buy or sell. Floating Button shows the quick buy button. Sell Inits adds a button that sells just enough to recover your initial cost.</div>`;
    } else if (page === 'chart') {
      const c = tp().chart, opt = (k, l) => `<button class="mi" data-ch="${k}" style="justify-content:space-between"><span class="g">${l}</span><i class="radio ${c === k ? 'on' : ''}"></i></button>`;
      root.innerHTML = `${hdr('Chart Display', 'trade')}<div class="sg">${opt('native', 'Native Trading')}${opt('webview', 'WebView Trading')}</div>
        <div class="mut" style="padding:8px 16px;font-size:13px;line-height:1.5">Native: candles with indicators. WebView: a simple line chart without indicators.</div>`;
    } else if (page === 'pref') {
      root.innerHTML = `${hdr('Preferences', true)}<div class="sg">${tog('quickButton', 'Quick buy button', 'Show the quick buy button on token cards', 'settings')}${tog('sound', 'Sound effects', 'Play a sound on fills and alerts', 'settings')}</div>`;
    } else if (page === 'sec') {
      const u = cloud.getUser();
      root.innerHTML = u
        ? `${hdr('Security', true)}<div class="sg"><div class="card" style="margin:12px 0"><b>Cloud account</b><div class="mut" style="margin-top:6px;line-height:1.4">${esc(u.email || '')}<br>Balance, positions and trades are saved on the server. Reset is not available for cloud accounts.</div></div>
        <button class="mi" data-signout>${I.lock}<span class="g">Sign out</span>${ch}</button></div>`
        : `${hdr('Security', true)}<div class="sg"><div class="card" style="margin:12px 0"><b>Simulation account</b><div class="mut" style="margin-top:6px;line-height:1.4">There are no real funds, keys or passwords in RIFT. Your progress lives in this browser only.</div></div>
        ${cloud.enabled() ? `<button class="mi" data-go="#/login">${I.lock}<span class="g">Sign in to cloud account</span>${ch}</button>` : ''}
        <button class="mi" data-reset style="color:var(--dn)">${I.ban}<span class="g">Reset account</span>${ch}</button></div>`;
    }
  };
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sub]'); if (s) { page = s.dataset.sub; draw(); return; }
    const tg = e.target.closest('[data-tg]'); if (tg) { const [g, k] = tg.dataset.tg.split(':'); const o = g === 'notif' ? S.notif : S.settings; o[k] = !o[k]; save(); draw(); return; }
    const tt = e.target.closest('[data-tt]');
    if (tt) { const k = tt.dataset.tt; if (k === 'floating') S.settings.quickButton = S.settings.quickButton === false; else tp()[k] = !tp()[k]; save(); draw(); return; }
    const chs = e.target.closest('[data-ch]'); if (chs) { tp().chart = chs.dataset.ch; save(); draw(); return; }
    if (e.target.closest('[data-wal]')) {
      const p = portfolio();
      return openSheet(`<div class="sh-t">Wallet Manager</div><div class="opt on"><span class="l"><span class="cdot" style="width:40px;height:40px">${I.sol.replace('<svg', '<svg width="20" height="20"')}</span><span>Solana · Main<small>${shortAddr(hashStr(S.handle))}...${shortAddr(hashStr(S.handle) + 1).slice(-4)}</small></span></span><span style="text-align:right">${fmtSol(S.balance, 4)} SOL<small>${fmtUsd(S.balance * SOL_USD())}</small></span></div><div class="mut" style="font-size:13px;margin-top:4px">Virtual wallet. Total assets ${fmtUsd(p.total * SOL_USD())}.</div>`);
    }
    if (e.target.closest('[data-bl]')) return openSheet(`<div class="sh-t">Blacklist</div><div class="mut" style="padding:20px 0 30px;text-align:center">No blocked tokens or traders.</div>`);
    if (e.target.closest('[data-help]')) return openSheet(`<div class="sh-t">Help &amp; Support</div><p class="mut" style="line-height:1.5">RIFT is a trading simulation. Buy tokens in Trenches or Discover, watch the chart, then sell. Tokens with high dev holding or top-10 concentration rug more often. Reset anytime from Security.</p>`);
    if (e.target.closest('[data-about]')) return openSheet(`<div style="text-align:center"><img src="${LOGO}" width="96" style="image-rendering:pixelated" alt=""><div class="sh-t" style="justify-content:center">RIFT Trade Simulation</div><p class="mut" style="line-height:1.5">A memecoin trading game. Every price, token and trader is generated. Balances are virtual. Not financial advice.</p></div>`);
    if (e.target.closest('[data-signout]')) { cloud.signOut().then(() => { location.hash = '#/login'; }); return; }
    if (e.target.closest('[data-reset]')) {
      const sh = openSheet(`<div class="sh-t">Reset account?</div><p class="mut">Balance, positions, trades and rewards go back to the start.</p><div class="row2"><button class="btn" data-close>Cancel</button><button class="btn sell" id="ok">Reset</button></div>`);
      sh.querySelector('#ok').onclick = () => { resetAccount(); closeSheet(); showToast('Account reset'); page = 'main'; draw(); };
    }
  });
  draw();
  return { state: draw, destroy: () => { page = 'main'; document.getElementById('view').classList.remove('nonav'); } };
}
