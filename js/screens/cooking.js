// S10 Cooking: launch token sendiri (simulasi).
import { S, launchToken } from '../engine.js';
import { I } from '../ui.js';
import { esc, fmtSol } from '../util.js';

const PLATFORMS = ['Pump', 'Moonshot', 'Bonk', 'Boop', 'Believe', 'Mayhem', 'Bags', 'Studio'];
export function mount(root) {
  let plat = 'Pump', dev = 0.1;
  root.innerHTML = `<div class="top"><button class="ico" data-back>${I.back}</button><h1>Cooking</h1></div>
    <div class="sec"><div class="disc">Launch your own simulated memecoin. Creation fee 0.02 SOL. You earn creator rewards from trading volume.</div>
    <div class="lbl">Coin name</div><div class="field"><input id="nm" maxlength="32" placeholder="name your coin"></div>
    <div class="lbl">Ticker</div><div class="field"><input id="sy" maxlength="10" placeholder="coin ticker (e.g. RIFT)"></div>
    <div class="lbl">Platform</div><div class="chips" style="padding:6px 0;flex-wrap:wrap" id="pl"></div>
    <div class="lbl">Dev wallet buy (SOL)</div><div class="qa" id="dv">${[0, 0.05, 0.1, 0.5, 1].map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>
    <div class="sub">Balance: ${fmtSol(S.balance, 3)} SOL</div>
    <button class="btn pri block" id="go" style="margin-top:14px">Start cooking</button><div id="err" class="dn" style="margin-top:8px"></div></div>`;
  const draw = () => {
    root.querySelector('#pl').innerHTML = PLATFORMS.map((p) => `<button class="chip ${p === plat ? 'on' : ''}" data-pl="${p}">${p}</button>`).join('');
    root.querySelectorAll('#dv button').forEach((b) => b.classList.toggle('on', +b.dataset.v === dev));
  };
  root.addEventListener('click', (e) => {
    const p = e.target.closest('[data-pl]'); if (p) { plat = p.dataset.pl; draw(); }
    const v = e.target.closest('#dv [data-v]'); if (v) { dev = +v.dataset.v; draw(); }
  });
  root.querySelector('#go').onclick = () => {
    const r = launchToken({ name: root.querySelector('#nm').value.trim(), sym: root.querySelector('#sy').value.trim(), devBuy: dev, platform: plat });
    if (!r.ok) { root.querySelector('#err').textContent = r.err; return; }
    location.hash = '#/token/' + r.token.id;
  };
  draw();
  return {};
}
