const enc = new TextEncoder();
export const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const rand = (n = 32) => crypto.getRandomValues(new Uint8Array(n));
export const hex = (u8) => [...u8].map((x) => x.toString(16).padStart(2, '0')).join('');
export const token = () => b64(rand(32)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const uid = () => hex(rand(10));
export async function sha256Hex(s) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))); }
// Cloudflare Workers caps PBKDF2 at 100,000 iterations.
const ITER = 100000;
export async function hashPw(pw, salt = rand(16), iter = ITER) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256);
  return `pbkdf2$${iter}$${b64(salt)}$${b64(bits)}`;
}
export function timingEq(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export async function verifyPw(pw, stored) {
  const [t, it, s] = String(stored || '').split('$');
  if (t !== 'pbkdf2') return false;
  return timingEq(await hashPw(pw, unb64(s), +it), stored);
}
export async function gzipB64(str) {
  const cs = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  return b64(await new Response(cs).arrayBuffer());
}
export async function gunzipB64(s) {
  const ds = new Blob([unb64(s)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(ds).text();
}
