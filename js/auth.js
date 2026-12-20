// Auth akun bank (simulasi, sisi klien): password & PIN disimpan sebagai hash PBKDF2 + salt, tidak pernah plaintext.
// Catatan: ini perlindungan level game. Tanpa server, siapa pun yang membuka DevTools di browser yang sama bisa mengubah data lokal.
import { S, save } from './engine.js';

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

// ---- validasi ----
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function pinWeak(p) { return /^(\d)\1+$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p); }
export function validate({ name, email, password, password2, pin, pin2 }) {
  if (name.trim().length < 2) return 'Enter your full name';
  if (!EMAIL_RE.test(email.trim())) return 'Enter a valid email address';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password needs letters and numbers';
  if (password !== password2) return 'Passwords do not match';
  if (!/^\d{6}$/.test(pin)) return 'PIN must be exactly 6 digits';
  if (pinWeak(pin)) return 'PIN is too easy to guess (no 123456 or 111111)';
  if (pin !== pin2) return 'PINs do not match';
  return '';
}

// ---- sesi ----
let unlocked = false;
try { unlocked = sessionStorage.getItem('rift.bank.ok') === S.bank.acct; } catch (e) { /* abaikan */ }
export const isRegistered = () => !!(S.bank && S.bank.profile);
export const isUnlocked = () => isRegistered() && unlocked;
function setUnlocked(v) { unlocked = v; try { v ? sessionStorage.setItem('rift.bank.ok', S.bank.acct) : sessionStorage.removeItem('rift.bank.ok'); } catch (e) { /* abaikan */ } }
export const lock = () => setUnlocked(false);

export async function register(f) {
  if (!hasCrypto()) return { ok: false, err: 'This browser cannot do secure hashing. Open the site over HTTPS.' };
  const err = validate(f); if (err) return { ok: false, err };
  const [pw, pin] = await Promise.all([makeSecret(f.password), makeSecret(f.pin)]);
  S.bank.profile = { name: f.name.trim().slice(0, 40), email: f.email.trim().toLowerCase(), pw, pin, createdAt: Date.now() };
  S.bank.fails = 0; S.bank.lockUntil = 0;
  save(); setUnlocked(true);
  return { ok: true };
}

// Percobaan password/PIN berbagi pembatas: 3 salah -> kunci 60 detik.
async function attempt(secret, rec, label, shapeOk) {
  const b = S.bank, now = Date.now();
  if ((b.lockUntil || 0) > now) return { ok: false, err: `Too many wrong attempts. Try again in ${Math.ceil((b.lockUntil - now) / 1000)}s` };
  if (!shapeOk) return { ok: false, err: label === 'PIN' ? 'Enter your 6-digit PIN' : 'Enter your password' };
  if (await same(secret, rec)) { b.fails = 0; save(); return { ok: true }; }
  b.fails = (b.fails || 0) + 1;
  if (b.fails >= 3) { b.fails = 0; b.lockUntil = now + 60000; save(); return { ok: false, err: `Wrong ${label}. Locked for 60s` }; }
  save(); return { ok: false, err: `Wrong ${label}. ${3 - b.fails} attempt${3 - b.fails === 1 ? '' : 's'} left` };
}
export async function login(password) {
  const r = await attempt(password, S.bank.profile.pw, 'password', password.length > 0);
  if (r.ok) setUnlocked(true);
  return r;
}
export const checkPin = (pin) => attempt(pin, S.bank.profile.pin, 'PIN', /^\d{6}$/.test(pin));
export async function changePin(oldPin, newPin, newPin2) {
  if (!/^\d{6}$/.test(newPin)) return { ok: false, err: 'New PIN must be exactly 6 digits' };
  if (pinWeak(newPin)) return { ok: false, err: 'PIN is too easy to guess' };
  if (newPin !== newPin2) return { ok: false, err: 'New PINs do not match' };
  const r = await checkPin(oldPin); if (!r.ok) return r;
  S.bank.profile.pin = await makeSecret(newPin); save();
  return { ok: true };
}
