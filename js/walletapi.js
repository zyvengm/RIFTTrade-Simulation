// Satu pintu untuk operasi wallet: akun lokal memakai engine, akun cloud memakai fungsi server (hasilnya ditarik ulang).
import * as E from './engine.js';
import * as cloud from './cloud.js';
import { makeCA } from './address.js';

const online = () => E.walletsLocked(); // true = sedang login akun cloud
const rpc = (fn, args) => cloud.walletRpc(fn, args);
const update = (id, action, value) => rpc('rift_wallet_update', { p_id: id, p_action: action, p_value: value ?? null });

export async function createWallet(chain) {
  if (!online()) return E.createWallet(chain);
  const r = await rpc('rift_wallet_create', { p_chain: chain, p_addr: makeCA(chain === 'solana' ? 'solana' : 'ethereum') });
  return r.ok ? { ok: true, wallet: E.walletById(r.data) } : r;
}
export const renameWallet = async (id, name) => (online() ? update(id, 'rename', name) : E.renameWallet(id, name));
export const publishWallet = async (id) => (online() ? update(id, 'public') : E.publishWallet(id));
export const archiveWallet = async (id) => (online() ? update(id, 'archive') : E.archiveWallet(id));
export const restoreWallet = async (id) => (online() ? update(id, 'restore') : E.restoreWallet(id));
export const deleteWallet = async (id) => (online() ? update(id, 'delete') : E.deleteWallet(id));

export async function switchWallet(id) {
  if (!online()) return E.switchWallet(id);
  if (id === E.S.wallet) return { ok: true };
  const r = await rpc('rift_wallet_switch', { p_id: id });
  return r.ok ? { ok: true, wallet: E.walletById(id) } : r;
}
export async function transferWallet(fromId, toId, amount) {
  if (!online()) return E.transferWallet(fromId, toId, amount);
  const sol = Math.round(amount * 1e4) / 1e4;
  if (!(sol >= 0.001)) return { ok: false, err: 'Minimum is 0.001 SOL' };
  const r = await rpc('rift_wallet_transfer', { p_from: fromId, p_to: toId, p_sol: sol });
  return r.ok ? { ok: true, sol } : r;
}
export async function walletKey(id) {
  if (!online()) return E.walletKey(id);
  const r = await rpc('rift_wallet_key', { p_id: id });
  return r.ok ? r.data : '';
}
export async function importWallet(key) {
  const k = String(key || '').trim();
  // Selain key simulasi tidak pernah dikirim ke server.
  if (!online() || !k.startsWith('rift-sim-')) return E.importWallet(k);
  const r = await rpc('rift_wallet_import', { p_key: k });
  return r.ok ? { ok: true, wallet: E.walletById(r.data) } : r;
}
// Convert: jual semua token di satu wallet menjadi SOL, lalu kembali ke wallet yang sedang dipakai.
export async function convertWallet(id) {
  if (!online()) return E.convertWallet(id);
  const back = E.S.wallet, r = await switchWallet(id);
  if (!r.ok) return r;
  let sold = 0, failed = 0;
  for (const tid of Object.keys(E.S.positions)) {
    if (!(E.S.positions[tid].qty > 0)) continue;
    let x = E.sell(tid, 100, E.S.preset, true);
    if (x.pending) x = await x.done;
    x.ok ? sold++ : failed++;
  }
  const b = await switchWallet(back);
  return b.ok ? { ok: true, sold, failed } : b;
}
