// S10 Cooking: launch token sendiri (simulasi).
import { S, launchToken } from '../engine.js';
import { I } from '../ui.js';
import { fmtSol } from '../util.js';
import { LAUNCHPADS, platformIcon } from '../platforms.js';

export function mount(root) {
  document.getElementById('view').classList.add('nonav');
  let plat = 'Pump', dev = 0.1;
  root.innerHTML = `<div class="hd c"><button class="ib" data-back>${I.back}</button><div class="ttl">Cooking</div><span style="width:34px"></span></div>
    <div style="padding:0 16px 40px"><div class="disc" style="margin:0 0 12px">Launch your own simulated memecoin. Creation fee 0.02 SOL. You earn creator rewards from trading volume.</div>
    <div class="lbl">Coin name</div><div class="field"><input id="nm" maxlength="32" placeholder="Name your coin"></div>
    <div class="lbl">Ticker</div><div class="field"><input id="sy" maxlength="10" placeholder="Coin ticker (e.g. RIFT)"></div>
    <div class="lbl">Platform</div><div class="cgrid" id="pl" style="margin-top:8px"></div>
    <div class="lbl">Dev wallet buy (SOL)</div><div class="qa" id="dv">${[0, 0.05, 0.1, 0.5, 1].map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>
    <div class="mut" style="font-size:13px">Balance: ${fmtSol(S.balance, 3)} SOL</div>
    <div class="row2"><button class="btn w" id="go">Start cooking</button></div><div id="err" class="dn" style="margin-top:10px"></div></div>`;
  const draw = () => {
    root.querySelector('#pl').innerHTML = LAUNCHPADS.map((p) => `<button class="chip acc ${p === plat ? 'on' : ''}" data-pl="${p}" style="height:38px">${platformIcon(p)}${p}</button>`).join('');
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
  return { destroy: () => document.getElementById('view').classList.remove('nonav') };
}
