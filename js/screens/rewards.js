// S12 Rewards: credits, daily tasks, lucky spin, creator rewards.
import { S, claimTask, spin, claimCreator } from '../engine.js';
import { I, showToast } from '../ui.js';
import { fmtSol } from '../util.js';

export function mount(root) {
  document.getElementById('view').classList.add('nonav');
  const draw = () => {
    const T = S.tasks;
    const tasks = [['t1', 'Make 3 trades today', T.trades, 3, 20], ['t2', 'Trade $500 volume', Math.round(T.vol), 500, 50], ['t3', 'Trade $2,000 volume', Math.round(T.vol), 2000, 150]];
    root.innerHTML = `<div class="hd c"><button class="ib" data-back>${I.back}</button><div class="ttl">Rewards</div><span style="width:34px"></span></div>
      <div class="card"><div class="mut">My Credits</div><div style="font-size:38px;font-weight:800;margin:4px 0">★ ${S.credits}</div><div class="mut" style="font-size:13px">Earn 1 credit per $100 traded.</div></div>
      <div class="card"><b style="font-size:17px">Daily Tasks</b>${tasks.map(([k, l, v, g, c]) => `<div class="kvr" style="align-items:center;padding:12px 0"><span style="color:#fff">${l}<div class="bar" style="width:150px"><i style="width:${Math.min(100, (v / g) * 100)}%"></i></div></span>
        ${T.claimed[k] ? '<span class="up">Claimed</span>' : v >= g ? `<button class="btn sm w" data-claim="${k}" data-c="${c}">Claim +${c}</button>` : `<span class="mut">${v}/${g}</span>`}</div>`).join('')}</div>
      <div class="card"><b style="font-size:17px">Lucky Spin</b><div class="mut" style="margin:4px 0 12px;font-size:13px">One free spin per day.</div><button class="btn w" id="sp" ${T.spun ? 'disabled' : ''}>${T.spun ? 'Come back tomorrow' : 'Spin now'}</button></div>
      <div class="card"><b style="font-size:17px">Creator Rewards</b><div style="font-size:26px;font-weight:800;margin:6px 0">${fmtSol(S.creatorRewards, 5)} SOL</div><div class="mut" style="font-size:13px">From tokens you launched in Cooking.</div>
      <button class="btn" id="cr" style="margin-top:12px" ${S.creatorRewards <= 0 ? 'disabled' : ''}>Claim</button></div>`;
  };
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-claim]'); if (c) claimTask(c.dataset.claim, +c.dataset.c);
    if (e.target.closest('#sp')) { const p = spin(); if (p) showToast('You won ' + p + ' credits!'); }
    if (e.target.closest('#cr')) claimCreator();
  });
  draw();
  return { state: draw, destroy: () => document.getElementById('view').classList.remove('nonav') };
}
