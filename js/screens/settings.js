// S11 Settings: trade settings (preset), preferensi, reset, about.
import { S, save, resetAccount } from '../engine.js';
import { I, LOGO, openSheet, closeSheet } from '../ui.js';
import { esc } from '../util.js';

export function mount(root) {
  const draw = () => {
    root.innerHTML = `<div class="top"><button class="ico" data-back>${I.back}</button><h1>Settings</h1></div>
      <div class="card" style="display:flex;gap:12px;align-items:center"><img src="${LOGO}" width="52" height="52" style="border-radius:12px;image-rendering:pixelated" alt=""><div class="grow"><b>${esc(S.handle)}</b><div class="sub">Simulation account · virtual SOL</div></div><button class="btn sm" data-name>Edit</button></div>
      <div class="menu">
        <button data-presets>Trade Settings (presets)<span class="c">›</span></button>
        <button data-tog="quickButton">Show quick buy button<i class="sw ${S.settings.quickButton ? 'on' : ''}"></i></button>
        <button data-tog="sound">Sound effects<i class="sw ${S.settings.sound ? 'on' : ''}"></i></button>
        <a href="#/rewards">Rewards &amp; Tools<span class="c">›</span></a>
        <button data-about>About RIFT<span class="c">›</span></button>
        <button data-reset style="color:var(--dn)">Reset account<span class="c">›</span></button>
      </div>`;
  };
  root.addEventListener('click', (e) => {
    const g = e.target.closest('[data-tog]'); if (g) { S.settings[g.dataset.tog] = !S.settings[g.dataset.tog]; save(); draw(); return; }
    if (e.target.closest('[data-name]')) {
      const sh = openSheet(`<h3>Your handle</h3><div class="field"><input id="h" maxlength="24" value="${esc(S.handle)}"></div><button class="btn pri block" id="ok">Save</button>`);
      sh.querySelector('#ok').onclick = () => { const v = sh.querySelector('#h').value.trim(); if (v.length >= 3) { S.handle = v; save(); closeSheet(); draw(); } };
    }
    if (e.target.closest('[data-presets]')) {
      const sh = openSheet(`<h3>Trade presets</h3>${S.presets.map((p, i) => `<div class="card" style="margin:0 0 10px"><b>Preset ${i + 1}</b>
        <div class="lbl">Slippage %</div><div class="field"><input data-i="${i}" data-k="slip" type="number" value="${p.slip}"></div>
        <div class="lbl">Priority fee (SOL)</div><div class="field"><input data-i="${i}" data-k="fee" type="number" step="0.0001" value="${p.fee}"></div>
        <div class="lbl">Tip (SOL)</div><div class="field"><input data-i="${i}" data-k="tip" type="number" step="0.0001" value="${p.tip}"></div></div>`).join('')}<button class="btn pri block" id="ok">Save</button>`);
      sh.querySelector('#ok').onclick = () => { sh.querySelectorAll('input').forEach((x) => { const v = parseFloat(x.value); if (v >= 0) S.presets[+x.dataset.i][x.dataset.k] = v; }); save(); closeSheet(); };
    }
    if (e.target.closest('[data-about]')) openSheet(`<div style="text-align:center"><img src="${LOGO}" width="96" style="image-rendering:pixelated" alt=""><h3>RIFT Trade Simulation</h3><p class="mut">A memecoin trading game. Every price, token and trader is generated. Balances are virtual. This is not financial advice and no real funds are involved.</p></div>`);
    if (e.target.closest('[data-reset]')) {
      const sh = openSheet(`<h3>Reset account?</h3><p class="mut">Balance, positions, trades and rewards go back to the start.</p><div style="display:flex;gap:10px"><button class="btn block" data-close>Cancel</button><button class="btn sell block" id="ok">Reset</button></div>`);
      sh.querySelector('#ok').onclick = () => { resetAccount(); closeSheet(); draw(); };
    }
  });
  draw();
  return { state: draw };
}
