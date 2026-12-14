// S12 Rewards: credits, daily tasks, lucky spin, creator rewards.
import { S, claimTask, spin, claimCreator, SOL_USD } from '../engine.js';
import { I } from '../ui.js';
import { fmtSol } from '../util.js';

export function mount(root) {
  const draw = () => {
    const T = S.tasks;
    const tasks = [
      ['t1', 'Make 3 trades today', T.trades, 3, 20],
      ['t2', 'Trade $500 volume', Math.round(T.vol), 500, 50],
      ['t3', 'Trade $2,000 volume', Math.round(T.vol), 2000, 150],
    ];
    root.innerHTML = `<div class="top"><button class="ico" data-back>${I.back}</button><h1>Rewards</h1></div>
      <div class="card"><div class="sub">My Credits</div><div class="hl">★ ${S.credits}</div><div class="sub">Earn 1 credit per $100 traded.</div></div>
      <div class="card"><b>Daily Tasks</b>${tasks.map(([k, l, v, g, c]) => `<div class="kv" style="align-items:center"><span style="color:var(--txt)">${l}<div class="bar" style="width:150px;margin-top:5px"><i style="width:${Math.min(100, (v / g) * 100)}%"></i></div></span>
        ${T.claimed[k] ? '<span class="up">Claimed</span>' : v >= g ? `<button class="btn sm pri" data-claim="${k}" data-c="${c}">Claim +${c}</button>` : `<span class="mut">${v}/${g}</span>`}</div>`).join('')}</div>
      <div class="card"><b>Lucky Spin</b><div class="sub" style="margin:4px 0 10px">One free spin per day.</div><button class="btn pri block" id="sp" ${T.spun ? 'disabled' : ''}>${T.spun ? 'Come back tomorrow' : 'Spin now'}</button></div>
      <div class="card"><b>Creator Rewards</b><div class="hl">${fmtSol(S.creatorRewards, 5)} SOL</div><div class="sub">From tokens you launched in Cooking.</div>
      <button class="btn block" id="cr" style="margin-top:10px" ${S.creatorRewards <= 0 ? 'disabled' : ''}>Claim</button></div>`;
  };
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-claim]'); if (c) claimTask(c.dataset.claim, +c.dataset.c);
    if (e.target.closest('#sp')) { const p = spin(); if (p) alert('You won ' + p + ' credits!'); }
    if (e.target.closest('#cr')) claimCreator();
  });
  draw();
  return { state: draw };
}
