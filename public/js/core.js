/* POS NEOKEY core: helpers, API client, local state, cloud sync engine (offline-first) */
'use strict';
const $ = (s) => document.querySelector(s), r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100, r3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;
const uid = () => (self.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 16) : Math.random().toString(36).slice(2, 9) + Date.now().toString(36));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D0 = { set: { name: 'My Business', addr: '', phone: '', email: '', web: '', wa: '', tax: 0, foot: 'Thank you for your business!', theme: 'system', logo: '', lang: 'en', cur: 'LKR', paper: '80' } };
const COLS = ['p', 'c', 's', 'e', 'm', 'sup', 'pur', 'sp', 'pr', 'sr', 'cp', 'br', 'cd', 'dc', 'cat', 'lt', 'wl'];
const emptyS = () => { const o = { set: { ...D0.set } }; COLS.forEach((c) => (o[c] = [])); return o; };
let S = emptyS();
const f = (n) => (S.set.cur || 'LKR') + ' ' + (+n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ld = (d) => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dt = (t) => (t ? new Date(t).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
const DAY = 864e5;
const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 z-[70] rounded-xl px-4 py-2 text-sm text-white ' + (bad ? 'bg-red-600/95' : 'bg-black/85'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 3200); };

/* ---------- API ---------- */
const API = {
  async call(method, path, body, timeout = 20000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(path, { method, credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-nk': '1' }, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
      let j = null; try { j = await r.json(); } catch {}
      if (!r.ok) { const e = new Error((j && j.error) || 'Request failed (' + r.status + ')'); e.status = r.status; e.code = j && j.code; throw e; }
      return j;
    } catch (e) { if (e.status === undefined) { e.status = 0; e.message = e.name === 'AbortError' ? 'The server took too long to respond' : 'You are offline'; } throw e; }
    finally { clearTimeout(t); }
  },
  get: (p) => API.call('GET', p), post: (p, b) => API.call('POST', p, b ?? {}), del: (p) => API.call('DELETE', p), patch: (p, b) => API.call('PATCH', p, b ?? {}),
};

/* ---------- tiny IndexedDB key-value cache (falls back to localStorage) ---------- */
const KV = {
  db: null,
  open() { return this.db || (this.db = new Promise((ok) => { try { const r = indexedDB.open('neokey', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } })); },
  async get(k) { const d = await this.open(); if (!d) { try { return JSON.parse(localStorage.getItem('nk:' + k)); } catch { return null; } } return new Promise((ok) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null); }); },
  async set(k, v) { const d = await this.open(); if (!d) { try { localStorage.setItem('nk:' + k, JSON.stringify(v)); } catch {} return; } return new Promise((ok) => { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => ok(); tx.onerror = () => ok(); }); },
  async del(k) { const d = await this.open(); if (!d) { localStorage.removeItem('nk:' + k); return; } return new Promise((ok) => { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = () => ok(); tx.onerror = () => ok(); }); },
};

/* ---------- session / permissions ---------- */
let ME = null; // /api/auth/me payload
const role = () => (ME && ME.role) || '';
const isMgr = () => role() === 'owner' || role() === 'manager';
const feat = (k) => !!(ME && ME.ent && ME.ent.features && ME.ent.features[k]);
const planState = () => (ME && ME.business && ME.business.state) || '';

/* ---------- cloud sync ---------- */
const INCF = { p: ['st'], c: ['bal', 'pts'], sup: ['bal'] };
const LARGE = new Set(['s', 'm', 'lt', 'cd', 'pur', 'sp']); // append-mostly: diffed incrementally (new ids + touch()ed ids)
const SYNC = { hasSet: false, epoch: 0, rev: 0, q: [], sh: {}, dirty: {}, pushing: false, pulling: false, status: 'idle', err: '', last: 0, timer: null, tPersist: null, tFlush: null, on: false };
const jx = JSON.stringify;
function snapshot() { SYNC.sh = {}; for (const c of COLS) { const m = (SYNC.sh[c] = {}); for (const x of S[c]) m[x.id] = jx(x); } S.set.id = 'main'; SYNC.sh.set = { main: jx(S.set) }; }
function touch(col, id) { SYNC.dirty[col + '/' + id] = 1; }
function enqueue(op) {
  const q = SYNC.q;
  for (let i = q.length - 1; i >= 0; i--) { // merge with a not-yet-sent op of the same record
    const o = q[i]; if (o.col !== op.col || o.id !== op.id || o.sent) continue;
    if (o.del || op.del) break;
    if (op.patch && o.patch) { Object.assign(o.patch, op.patch); return; }
    if (op.inc && o.inc && o.inc.f === op.inc.f) { o.inc.d = r3(o.inc.d + op.inc.d); if (!o.inc.d) q.splice(i, 1); return; }
    break;
  }
  q.push(op);
}
function diff() {
  for (const c of COLS.concat('set')) {
    const sh = SYNC.sh[c] || (SYNC.sh[c] = {});
    if (c === 'set' && !SYNC.hasSet) { S.set.id = 'main'; enqueue({ col: 'set', id: 'main', patch: JSON.parse(jx(S.set)) }); sh.main = jx(S.set); SYNC.hasSet = true; continue; } // first upload of a new business: send the complete settings
    const arr = c === 'set' ? [Object.assign(S.set, { id: 'main' })] : S[c];
    const look = (x) => {
      const j = jx(x), old = sh[x.id]; if (old === j) return; sh[x.id] = j;
      if (old === undefined) return enqueue({ col: c, id: x.id, patch: JSON.parse(j) });
      const o = JSON.parse(old), n = JSON.parse(j), patch = {};
      for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) if (jx(o[k]) !== jx(n[k])) patch[k] = k in n ? n[k] : null;
      for (const fld of INCF[c] || []) if (fld in patch && typeof o[fld] === 'number' && typeof n[fld] === 'number') { enqueue({ col: c, id: x.id, inc: { f: fld, d: r3(n[fld] - o[fld]) } }); delete patch[fld]; }
      if (Object.keys(patch).length) enqueue({ col: c, id: x.id, patch });
    };
    if (c !== 'set' && LARGE.has(c)) { for (const x of arr) if (!(x.id in sh) || SYNC.dirty[c + '/' + x.id]) look(x); }
    else { for (const x of arr) look(x); if (c !== 'set') { const ids = new Set(arr.map((x) => x.id)); for (const id of Object.keys(sh)) if (!ids.has(id)) { enqueue({ col: c, id, del: true }); delete sh[id]; } } }
  }
  SYNC.dirty = {};
}
function eraseRecord(col, id) { // explicit delete for append-only collections
  S[col] = S[col].filter((x) => x.id !== id); delete (SYNC.sh[col] || {})[id]; enqueue({ col, id, del: true }); save();
}
const save = () => { if (!ME) return; diff(); schedulePersist(); scheduleFlush(); setStatus(); };
function schedulePersist() { clearTimeout(SYNC.tPersist); SYNC.tPersist = setTimeout(persist, 400); }
async function persist() { if (!ME || !ME.business) return; await KV.set('cache:' + ME.business.id, { S, q: SYNC.q.map(({ sent, ...o }) => o), epoch: SYNC.epoch, rev: SYNC.rev, hasSet: SYNC.hasSet, t: Date.now() }); }
function scheduleFlush() { clearTimeout(SYNC.tFlush); SYNC.tFlush = setTimeout(syncNow, 350); }
function setStatus(st, err) { if (st) SYNC.status = st; if (err !== undefined) SYNC.err = err; const el = $('#syncb'); if (el) el.innerHTML = syncBadge(); }
function syncBadge() {
  const n = SYNC.q.length, s = SYNC.status;
  const [c, t, i] = s === 'syncing' ? ['text-sky-500', 'Syncing…', 'sync'] : s === 'offline' ? ['text-amber-500', 'Offline' + (n ? ` · ${n} waiting` : ''), 'warn'] : s === 'error' ? ['text-red-500', SYNC.err || 'Sync problem', 'warn'] : s === 'blocked' ? ['text-red-500', 'Subscription needed', 'lock'] : n ? ['text-sky-500', `${n} to sync`, 'sync'] : ['text-emerald-500', 'Saved to cloud', 'cloud'];
  return `<span class="inline-flex items-center gap-1 ${c}" title="${esc(SYNC.err || '')}">${ico(i)}<span>${esc(t)}</span></span>`;
}
async function flush() {
  if (SYNC.pushing || !ME) return; SYNC.pushing = true;
  try {
    while (SYNC.q.length) {
      const batch = SYNC.q.slice(0, 80); batch.forEach((o) => (o.sent = 1)); setStatus('syncing');
      let r; try { r = await API.post('/api/sync/push', { ops: batch.map(({ col, id, patch, inc, del }) => ({ col, id, patch, inc, del })) }); }
      catch (e) { batch.forEach((o) => delete o.sent); if (e.status === 0) return setStatus('offline'); if (e.status === 401) return sessionLost(); if (e.status === 402) return setStatus('blocked'); return setStatus('error', e.message); }
      SYNC.q.splice(0, batch.length);
      for (const rn of r.renamed || []) { const s = S.s.find((x) => x.id === rn.id); if (s) { s.ono = s.no; s.no = rn.no; SYNC.sh.s[s.id] = jx(s); } }
      const bad = r.results.map((x, i) => (x.ok ? null : x.err + ' (' + batch[i].col + ')')).filter(Boolean);
      if (bad.length) { toast('Some changes were not accepted: ' + bad[0], true); SYNC.needFull = true; }
    }
    setStatus('idle', '');
  } finally { SYNC.pushing = false; persist(); }
}
function applyRecords(recs) {
  const maps = {}, touched = {};
  for (const r of recs) {
    const c = r.col;
    if (c === 'set') { S.set = { ...D0.set, ...r.data, id: 'main' }; SYNC.sh.set = { main: jx(S.set) }; SYNC.hasSet = true; continue; }
    if (!S[c]) continue;
    const m = maps[c] || (maps[c] = new Map(S[c].map((x) => [x.id, x])));
    if (r.del) { m.delete(r.id); delete SYNC.sh[c][r.id]; }
    else { const o = m.get(r.id); if (o) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, r.data); } else m.set(r.id, { ...r.data }); SYNC.sh[c][r.id] = jx(m.get(r.id)); }
    touched[c] = 1;
  }
  for (const c of Object.keys(touched)) { S[c] = [...maps[c].values()]; if (c === 's' || c === 'm') S[c].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)); }
}
// pull(true) = authoritative refresh (after restore / rejected change): local data is replaced by the cloud copy.
// A normal pull only discards local data when the cloud data was replaced elsewhere (epoch changed); the very first sync keeps anything entered meanwhile.
async function pull(replace) {
  if (SYNC.pulling || !ME) return; SYNC.pulling = true; let changed = false;
  try {
    const first = SYNC.epoch === 0; if (replace) { SYNC.rev = 0; SYNC.epoch = 0; }
    for (;;) {
      const r = await API.get(`/api/sync/pull?since=${SYNC.rev}&epoch=${SYNC.epoch}`);
      if (r.reset) { if (replace || !first) { S = emptyS(); SYNC.q = []; snapshot(); } changed = true; }
      SYNC.epoch = r.epoch; if (r.records.length) { applyRecords(r.records); changed = true; } SYNC.rev = r.cursor;
      if (!r.more) break;
    }
    SYNC.last = Date.now(); if (SYNC.status !== 'syncing') setStatus('idle', '');
  } catch (e) { if (e.status === 0) setStatus('offline'); else if (e.status === 401) sessionLost(); else if (e.status === 402) setStatus('blocked'); else setStatus('error', e.message); }
  finally { SYNC.pulling = false; }
  if (changed) { theme(); persist(); if (typeof refreshView === 'function') refreshView(); }
}
async function syncNow() { if (!ME) return; await flush(); if (SYNC.needFull) { SYNC.needFull = false; await pull(true); } else await pull(); setStatus(); }
function startSync() {
  stopSync(); SYNC.on = true; SYNC.timer = setInterval(() => { if (document.visibilityState !== 'hidden') syncNow(); }, 15000);
  addEventListener('online', syncNow); document.addEventListener('visibilitychange', onVis);
}
const onVis = () => { if (document.visibilityState === 'visible') syncNow(); };
function stopSync() { clearInterval(SYNC.timer); SYNC.on = false; removeEventListener('online', syncNow); document.removeEventListener('visibilitychange', onVis); }
function sessionLost() { stopSync(); ME = null; S = emptyS(); toast('Your session ended. Please sign in again.', true); if (typeof loginView === 'function') loginView(); }

/* invoice numbers: official number from the server; provisional OFL- number when offline (renumbered automatically on sync) */
const devId = (() => { try { let d = localStorage.getItem('nk_dev'); if (!d) { d = uid().slice(0, 5); localStorage.setItem('nk_dev', d); } return d; } catch { return 'dev'; } })();
async function nextNo(name = 'inv') {
  try { return (await API.call('POST', '/api/numbers/next', { name }, 3500)).no; }
  catch (e) { if (e.status === 402 || e.status === 401) throw e; let n = 0; try { n = (+localStorage.getItem('nk_ofl') || 0) + 1; localStorage.setItem('nk_ofl', n); } catch {} return `OFL-${devId}-${n}`; }
}

/* ---------- misc shared helpers ---------- */
const mq = matchMedia('(prefers-color-scheme: dark)');
const theme = () => { const t = S.set.theme; document.documentElement.classList.toggle('dark', t == 'dark' || (t == 'system' && mq.matches)); };
mq.addEventListener('change', theme);
const csv = (rows) => rows.map((r) => r.map((v) => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
let DL = null; try { window.claude && claude.use('downloads').then((d) => (DL = d)).catch(() => {}); } catch {}
async function saveFile(name, data, type = 'text/plain') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (DL) { try { await DL.save({ filename: name, data: blob }); return; } catch (e) { if (e && e.code == 'declined') return; } }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const dl = (n, txt) => saveFile(n, txt, n.endsWith('.json') ? 'application/json' : 'text/csv');
const mv = (p, k, q, note) => ({ id: uid(), t: new Date().toISOString(), pid: p.id, name: p.name, k, q, note });
