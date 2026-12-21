// Helper hash password (simulasi, sisi klien): PBKDF2 + salt, tidak pernah plaintext. Dipakai login admin lokal.
// Catatan: ini perlindungan level game. Tanpa server, siapa pun yang membuka DevTools di browser yang sama bisa mengubah data lokal.

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const verifySecret = (secret, rec) => same(secret, rec);
export const hasCrypto = () => !!(globalThis.crypto && crypto.subtle);
const ITER = 150000;

async function derive(secret, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: ITER, hash: 'SHA-256' }, key, 256));
}
export async function makeSecret(secret) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(secret, salt) };
}
async function same(secret, rec) {
  const h = await derive(secret, rec.salt);
  if (h.length !== rec.hash.length) return false;
  let d = 0; for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return d === 0;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
