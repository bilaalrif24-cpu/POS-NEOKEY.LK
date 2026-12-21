export const BASE = process.env.BASE || 'http://127.0.0.1:8787';
export class Client {
  constructor() { this.cookie = ''; }
  async req(method, path, body, { csrf = true, raw = false } = {}) {
    const headers = { 'content-type': 'application/json' }; if (csrf) headers['x-nk'] = '1'; if (this.cookie) headers.cookie = this.cookie;
    const r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    return raw ? r : { status: r.status, body: j, text };
  }
  get(p) { return this.req('GET', p); } post(p, b) { return this.req('POST', p, b ?? {}); }
}
let pass = 0, failed = 0; const fails = [];
export const check = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✓', name); } else { failed++; fails.push(name); console.log('  ✗ FAIL:', name, extra); } };
export const section = (t) => console.log('\n' + t);
export const summary = () => { console.log(`\n${pass} passed, ${failed} failed`); if (failed) { console.log('Failed:', fails.join(' | ')); process.exit(1); } };
export const uniq = () => Math.random().toString(36).slice(2, 8);
