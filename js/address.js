// Contract address (CA) simulasi, formatnya mengikuti chain token. Acak 256/160 bit, bukan kontrak sungguhan.
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
// Akhiran khas launchpad Solana (hanya memakai karakter base58).
// Mayhem dan HR adalah mode Pump; Bonkers mengikuti Bonk.
const SUFFIX = { Pump: 'pump', Mayhem: 'pump', HR: 'pump', Bonk: 'bonk', Bonkers: 'bonk', Moonshot: 'moon', Bags: 'BAGS' };
const used = new Set();

const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
function base58(buf) {
  let n = 0n;
  for (const b of buf) n = (n << 8n) | BigInt(b);
  let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (let i = 0; i < buf.length && buf[i] === 0; i++) s = '1' + s;
  return s;
}

// Solana: base58 (alamat 32 byte). Chain lain di RIFT adalah EVM: 0x + 40 hex.
export function makeCA(chain = 'solana', launchpad = '') {
  let ca;
  do {
    if (chain === 'solana') {
      const s = base58(bytes(32)), tail = SUFFIX[launchpad] || '';
      ca = s.slice(0, s.length - tail.length) + tail;
    } else ca = '0x' + Array.from(bytes(20), (b) => b.toString(16).padStart(2, '0')).join('');
  } while (used.has(ca));
  used.add(ca);
  return ca;
}
// CA dari token yang dimuat ulang didaftarkan supaya tidak pernah dibuat lagi.
export const reserveCA = (ca) => { if (ca) used.add(ca); };
export const shortCA = (ca) => ca.slice(0, 4) + '...' + ca.slice(-4);
