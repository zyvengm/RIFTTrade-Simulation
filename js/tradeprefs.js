// Trade Settings: Order Confirmation, Floating Button, Sell Inits, Chart Display.
import { S } from './engine.js';
import { openSheet, closeSheet } from './ui.js';
export const tp = () => (S.settings.trade || (S.settings.trade = { confirm: false, sellInits: false, chart: 'native' }));
export const floating = () => S.settings.quickButton !== false;
export const webview = () => tp().chart === 'webview';
// Jalankan run() langsung, atau minta konfirmasi dulu bila Order Confirmation aktif.
export function confirmTrade({ side, sym, amount, note = '' }, run) {
  if (!tp().confirm) return run();
  const sh = openSheet(`<div class="sh-t">Confirm ${side === 'buy' ? 'buy' : 'sell'}</div>
    <div class="card" style="margin:8px 0 14px"><div class="kvr"><span>Token</span><b>${sym}</b></div><div class="kvr"><span>Amount</span><b>${amount}</b></div>${note ? `<div class="kvr"><span>Info</span><b>${note}</b></div>` : ''}</div>
    <div class="row2"><button class="btn" data-close>Cancel</button><button class="btn ${side === 'buy' ? 'buy' : 'sell'}" id="ok">Confirm</button></div>`);
  sh.querySelector('#ok').onclick = () => { closeSheet(); run(); };
}
