export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export class HttpError extends Error { constructor(status, msg, code) { super(msg); this.status = status; this.code = code; } }
export const fail = (status, msg, code) => { throw new HttpError(status, msg, code); };
export async function body(request, max = 1_000_000) {
  const len = +request.headers.get('content-length') || 0;
  if (len > max) fail(413, 'Request too large');
  const t = await request.text();
  if (t.length > max) fail(413, 'Request too large');
  if (!t) return {};
  try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : {}; } catch { fail(400, 'Invalid JSON'); }
}
export function cookies(request) {
  const o = {}; for (const p of (request.headers.get('cookie') || '').split(';')) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); } return o;
}
export const setCookie = (name, val, { maxAge, secure } = {}) =>
  `${name}=${val}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${maxAge != null ? `; Max-Age=${maxAge}` : ''}`;
export const ipOf = (r) => r.headers.get('cf-connecting-ip') || r.headers.get('x-forwarded-for') || '0.0.0.0';
