import { Client, check, section, summary, uniq } from './lib.mjs';
const PW = 'Str0ngPass9';
async function signup(tag = uniq()) {
  const c = new Client(); const r = await c.post('/api/auth/register', { business: 'Shop ' + tag, name: 'Owner ' + tag, email: `o_${tag}@test.lk`, username: 'own' + tag, password: PW });
  return { c, r, tag };
}
const op = (col, id, patch) => ({ col, id, patch });

section('1. Public info & security basics');
{ const c = new Client(); const r = await c.get('/api/public'); check('public info reachable', r.status === 200 && r.body.app === 'POS NEOKEY');
  check('me without session -> 401', (await c.get('/api/auth/me')).status === 401);
  check('POST without CSRF header blocked', (await c.req('POST', '/api/auth/login', { id: 'x', password: 'y' }, { csrf: false })).status === 403);
  check('unknown route -> 404', (await c.get('/api/nope')).status === 404);
  const h = await c.req('GET', '/api/public', undefined, { raw: true }); check('nosniff header present', h.headers.get('x-content-type-options') === 'nosniff'); }

section('2. Registration & sign-in');
const A = await signup();
check('register ok (201) with trial state', A.r.status === 201 && A.r.body.business.state === 'trial' && A.r.body.role === 'owner');
check('trial is ~60 days', Math.round((A.r.body.business.trial_end - A.r.body.server_time) / 864e5) === 60);
check('all features unlocked during trial', A.r.body.ent.full === true && A.r.body.ent.cols.includes('sup'));
{ const c = new Client();
  check('weak password rejected', (await c.post('/api/auth/register', { business: 'x', name: 'y', email: 'w@t.lk', password: '12345678' })).status === 400);
  check('numeric-only password rejected', (await c.post('/api/auth/register', { business: 'x', name: 'y', email: 'w@t.lk', password: '98765432101' })).status === 400);
  check('duplicate email rejected', (await c.post('/api/auth/register', { business: 'x', name: 'y', email: `o_${A.tag}@test.lk`, password: PW })).status === 409);
  check('bad email rejected', (await c.post('/api/auth/register', { business: 'x', name: 'y', email: 'nope', password: PW })).status === 400); }
{ const c = new Client();
  check('login with email', (await c.post('/api/auth/login', { id: `o_${A.tag}@test.lk`, password: PW })).status === 200);
  const c2 = new Client(); check('login with username (case-insensitive)', (await c2.post('/api/auth/login', { id: ('OWN' + A.tag).toUpperCase(), password: PW })).status === 200);
  const c3 = new Client(); const bad = await c3.post('/api/auth/login', { id: `o_${A.tag}@test.lk`, password: 'wrongpass1' });
  check('wrong password -> 401 generic message', bad.status === 401 && /Invalid/.test(bad.body.error));
  check('unknown user -> same 401 message', (await c3.post('/api/auth/login', { id: 'ghost@x.lk', password: 'wrongpass1' })).body.error === bad.body.error);
  check('session cookie is HttpOnly', (await new Client().req('POST', '/api/auth/login', { id: `o_${A.tag}@test.lk`, password: PW }, { raw: true })).headers.get('set-cookie').includes('HttpOnly')); }
{ const t = uniq(); await signup(t); const c = new Client(); let last;
  for (let i = 0; i < 5; i++) last = await c.post('/api/auth/login', { id: `o_${t}@test.lk`, password: 'bad-pass-' + i });
  const locked = await c.post('/api/auth/login', { id: `o_${t}@test.lk`, password: PW });
  check('account locks after 5 failures (429)', locked.status === 429, JSON.stringify(locked.body));
  check('lockout blocks even the right password', locked.status === 429); }
{ const c = new Client(); await c.post('/api/auth/login', { id: `o_${A.tag}@test.lk`, password: PW });
  check('me works when signed in', (await c.get('/api/auth/me')).body.user.email === `o_${A.tag}@test.lk`);
  const s = await c.get('/api/auth/sessions'); check('sessions list returns current device', s.body.sessions.length >= 1 && s.body.current);
  await c.post('/api/auth/logout'); check('logout invalidates the session', (await c.get('/api/auth/me')).status === 401); }

section('3. Sync: push / pull / atomic stock / numbering');
const a = A.c;
const P = (n, st) => op('p', n, { id: n, name: 'Item ' + n, buy: 10, sell: 20, st, low: 5 });
let r = await a.post('/api/sync/push', { ops: [P('p1', 10), op('c', 'c1', { id: 'c1', name: 'Bilaal', phone: '0770000000', bal: 0 }), op('set', 'main', { name: 'Shop A', tax: 5 })] });
check('push create ok', r.body.results.every((x) => x.ok), JSON.stringify(r.body));
let pull = await a.get('/api/sync/pull?since=0&epoch=1'); check('pull returns the 3 records', pull.body.records.length === 3 && pull.body.records.find((x) => x.col === 'p').data.st === 10);
const cur = pull.body.cursor;
// second device: simultaneous sales on the same product must both count
const dev2 = new Client(); await dev2.post('/api/auth/login', { id: `o_${A.tag}@test.lk`, password: PW });
await Promise.all([a.post('/api/sync/push', { ops: [{ col: 'p', id: 'p1', inc: { f: 'st', d: -2 } }] }), dev2.post('/api/sync/push', { ops: [{ col: 'p', id: 'p1', inc: { f: 'st', d: -3 } }] })]);
pull = await a.get(`/api/sync/pull?since=${cur}&epoch=1`); check('two devices selling at once: stock 10-2-3 = 5', pull.body.records.find((x) => x.id === 'p1').data.st === 5);
check('delta pull only returns changes', pull.body.records.length === 1);
r = await a.post('/api/sync/push', { ops: [op('p', 'p1', { sell: 25 })] }); pull = await a.get(`/api/sync/pull?since=${pull.body.cursor}&epoch=1`);
check('field patch keeps other fields', pull.body.records[0].data.sell === 25 && pull.body.records[0].data.name === 'Item p1' && pull.body.records[0].data.st === 5);
const n1 = (await a.post('/api/numbers/next', { name: 'inv' })).body, n2 = (await a.post('/api/numbers/next', { name: 'inv' })).body;
check('invoice numbers increment: ' + n1.no + ' -> ' + n2.no, n1.no === 'INV-00001' && n2.no === 'INV-00002');
r = await a.post('/api/sync/push', { ops: [op('s', 'sale1', { id: 'sale1', no: 'OFL-xyz-1', total: 100, items: [] })] });
check('offline invoice is renumbered officially', r.body.renamed.length === 1 && r.body.renamed[0].no === 'INV-00003', JSON.stringify(r.body.renamed));
await a.post('/api/sync/push', { ops: [op('s', 'sale1', { id: 'sale1', no: 'OFL-xyz-1', total: 100, items: [] })] });
pull = await a.get('/api/sync/pull?since=0&epoch=1'); check('replaying the same offline invoice does not renumber twice', pull.body.records.find((x) => x.id === 'sale1').data.no === 'INV-00003');
r = await a.post('/api/sync/push', { ops: [{ col: 'e', id: 'e1', patch: { id: 'e1', a: 5, cat: 'x' } }, { col: 'e', id: 'e1', del: true }] });
pull = await a.get('/api/sync/pull?since=0&epoch=1'); check('deleted records are not returned in a full pull', !pull.body.records.find((x) => x.id === 'e1'));
const cur2 = pull.body.cursor; await a.post('/api/sync/push', { ops: [{ col: 'p', id: 'p1', del: true }] });
pull = await a.get(`/api/sync/pull?since=${cur2}&epoch=1`); check('delete travels as a tombstone to other devices', pull.body.records[0].del === true);
r = await a.post('/api/sync/push', { ops: [{ col: 'p', id: 'p1', patch: { name: 'zombie' } }] });
pull = await a.get(`/api/sync/pull?since=${pull.body.cursor}&epoch=1`); check('stale edit cannot resurrect a deleted record', pull.body.records.length === 0);
r = await a.post('/api/sync/push', { ops: [{ col: 'zzz', id: 'a', patch: { a: 1 } }, { col: 'p', id: 'bad id!', patch: { a: 1 } }, { col: 'p', id: 'x', inc: { f: 'name', d: 1 } }] });
check('invalid collection / id / increment field rejected', r.body.results.every((x) => !x.ok));
check('more than 100 ops rejected', (await a.post('/api/sync/push', { ops: Array.from({ length: 101 }, (_, i) => op('e', 'x' + i, { a: 1 })) })).status === 413);
check('wrong epoch forces a full resync', (await a.get('/api/sync/pull?since=999&epoch=77')).body.reset === true);

section('4. Roles & staff (server-enforced)');
r = await a.post('/api/staff', { name: 'Kasun', username: 'kasun' + A.tag, role: 'cashier', password: PW });
check('owner creates a cashier', r.status === 201, JSON.stringify(r.body));
const cash = new Client(); r = await cash.post('/api/auth/login', { id: 'kasun' + A.tag, password: PW });
check('cashier signs in with username', r.status === 200 && r.body.role === 'cashier');
r = await cash.post('/api/sync/push', { ops: [op('s', 's9', { id: 's9', no: 'INV-9', total: 5 }), { col: 'p', id: 'p2', inc: { f: 'st', d: -1 } }, op('c', 'c9', { id: 'c9', name: 'Walk' })] });
check('cashier can make sales / customers / stock decrement', r.body.results.every((x) => x.ok), JSON.stringify(r.body));
r = await cash.post('/api/sync/push', { ops: [op('set', 'main', { name: 'Hacked' }), op('p', 'p2', { sell: 1 }), op('e', 'e5', { a: 1 }), { col: 's', id: 's9', del: true }, op('s', 's9', { void: { reason: 'x' } })] });
check('cashier cannot: change settings / edit products / add expenses / delete / cancel invoices', r.body.results.every((x) => !x.ok), JSON.stringify(r.body.results));
check('cashier cannot manage staff', (await cash.post('/api/staff', { name: 'x', username: 'xxx1', role: 'manager', password: PW })).status === 403);
check('cashier cannot export all data', (await cash.get('/api/sync/export')).status === 403);
r = await a.post('/api/sync/push', { ops: [op('s', 's9', { void: { t: Date.now(), by: 'Owner', reason: 'wrong item' } })] });
check('owner can cancel an invoice', r.body.results[0].ok);
const act = await a.get('/api/activity'); check('invoice cancellation is in the audit log', act.body.log.some((x) => x.action === 'invoice.cancel'));
check('login/staff actions audited', act.body.log.some((x) => x.action === 'staff.create'));
await a.req('PATCH', '/api/staff/' + (await a.get('/api/staff')).body.staff.find((s) => s.role === 'cashier').id, { status: 'disabled' });
check('disabled staff session is revoked immediately', (await cash.get('/api/auth/me')).status === 401);
check('disabled staff cannot sign in again', (await new Client().post('/api/auth/login', { id: 'kasun' + A.tag, password: PW })).status === 403);

section('5. Platform admin (no hardcoded credentials)');
const adm = new Client();
check('bootstrap rejects a wrong token', (await adm.post('/api/auth/bootstrap-admin', { token: 'nope', email: 'root@neokey.lk', name: 'Root', password: PW })).status === 403);
r = await adm.post('/api/auth/bootstrap-admin', { token: 'testtoken', email: 'root@neokey.lk', name: 'Root', password: PW });
check('bootstrap creates the first admin (once)', r.status === 201 || r.status === 409);
await adm.post('/api/auth/login', { id: 'root@neokey.lk', password: PW });
const me = await adm.get('/api/auth/me'); check('admin signs in (no business needed)', me.status === 200 && me.body.user.isAdmin);
check('regular users cannot reach admin API', (await a.get('/api/admin/overview')).status === 403);
check('second bootstrap is refused', (await new Client().post('/api/auth/bootstrap-admin', { token: 'testtoken', email: 'r2@neokey.lk', name: 'R2', password: PW })).status === 409);
let ov = (await adm.get('/api/admin/overview')).body; const bizA = ov.businesses.find((b) => b.owner_email === `o_${A.tag}@test.lk`);
check('admin sees businesses with plan state', bizA && bizA.state === 'trial');

section('6. Free plan after trial vs PRO (server-side gating)');
const B = await signup(); const bb = B.c; ov = (await adm.get('/api/admin/overview')).body; const bizB = ov.businesses.find((b) => b.owner_email === `o_${B.tag}@test.lk`);
await adm.post('/api/admin/business/' + bizB.id, { action: 'dates', trial_end: Date.now() - 1000 });
check('after the trial the plan becomes FREE', (await bb.get('/api/auth/me')).body.business.state === 'free');
r = await bb.post('/api/sync/push', { ops: [op('p', 'f1', { id: 'f1', name: 'Basic', st: 1 }), op('sup', 'sp1', { id: 'sp1', name: 'Supplier' }), op('set', 'main', { name: 'Free Shop', wl: true, tpl: 'x' })] });
check('FREE can use basic data', r.body.results[0].ok); check('FREE cannot write PRO data (suppliers)', !r.body.results[1].ok);
await bb.post('/api/sync/push', { ops: [op('set', 'main', { name: 'Free Shop', wl: true })] });
const sp = (await bb.get('/api/sync/pull?since=0&epoch=1')).body.records.find((x) => x.col === 'set'); check('white-label flag is stripped on FREE', sp && sp.data.wl === undefined && sp.data.name === 'Free Shop');
check('FREE cannot create staff', (await bb.post('/api/staff', { name: 'x', username: 'zzz' + B.tag, role: 'cashier', password: PW })).status === 402);
check('FREE cannot use cloud backup', (await bb.post('/api/backups')).status === 402);
const bb2 = new Client(); await bb2.post('/api/auth/login', { id: `o_${B.tag}@test.lk`, password: PW });
check('FREE allows one device: older session is signed out', (await bb.get('/api/auth/me')).status === 401 && (await bb2.get('/api/auth/me')).status === 200);
r = await bb2.post('/api/upgrade', { ref: 'SLIP-1234' }); check('owner submits an upgrade request', r.status === 201);
check('duplicate pending request refused', (await bb2.post('/api/upgrade', { ref: 'SLIP-5555' })).status === 409);
ov = (await adm.get('/api/admin/overview')).body; const rq = ov.requests.find((x) => x.business_id === bizB.id && x.status === 'pending');
check('admin sees the pending request', !!rq);
await adm.post('/api/admin/request/' + rq.id, { decision: 'approve', days: 30 });
let m2 = (await bb2.get('/api/auth/me')).body; check('after approval the business is PRO (server-verified)', m2.business.state === 'pro' && m2.ent.features.cloudBackup);
r = await bb2.post('/api/sync/push', { ops: [op('sup', 'sp1', { id: 'sp1', name: 'Supplier', bal: 0 })] }); check('PRO can use supplier/purchase data', r.body.results[0].ok);
r = await bb2.post('/api/staff', { name: 'Nimal', username: 'nimal' + B.tag, role: 'manager', password: PW }); check('PRO can create staff', r.status === 201);
await adm.post('/api/admin/business/' + bizB.id, { action: 'suspend' });
check('suspended business is blocked from syncing', (await bb2.post('/api/sync/push', { ops: [op('e', 'e1', { a: 1 })] })).status === 402);
await adm.post('/api/admin/business/' + bizB.id, { action: 'activate' });

section('7. Cloud backup, restore, export, import');
r = await bb2.post('/api/backups'); check('manual cloud backup created', r.status === 201 && r.body.records >= 3, JSON.stringify(r.body));
const bk = (await bb2.get('/api/backups')).body.backups; check('backup listed', bk.length === 1);
const dl = (await bb2.get(`/api/backups/${bk[0].id}/download`)).body; check('backup downloadable as JSON', dl.records.length === r.body.records);
await bb2.post('/api/sync/push', { ops: [op('p', 'f1', { name: 'CHANGED' }), { col: 'p', id: 'f1', del: false }] });
r = await bb2.post(`/api/backups/${bk[0].id}/restore`); check('restore succeeds', r.status === 200 && r.body.records >= 3, JSON.stringify(r.body));
let pl = (await bb2.get('/api/sync/pull?since=0&epoch=1')).body; check('restore bumps epoch so every device resyncs', pl.reset === true && pl.epoch === 2);
pl = (await bb2.get('/api/sync/pull?since=0&epoch=2')).body; check('restored data matches the backup', pl.records.find((x) => x.id === 'f1').data.name === 'Basic');
const ex = (await bb2.get('/api/sync/export')).body; check('export contains all records', ex.records.length === pl.records.length);
const up = 'abcdef0123456789'; await bb2.post('/api/sync/import/part', { upload_id: up, seq: 0, records: ex.records.slice(0, 2) }); await bb2.post('/api/sync/import/part', { upload_id: up, seq: 1, records: ex.records.slice(2) });
check('incomplete import refused', (await bb2.post('/api/sync/import/commit', { upload_id: up, parts: 3 })).status === 400);
r = await bb2.post('/api/sync/import/commit', { upload_id: up, parts: 2 }); check('chunked import commits atomically', r.status === 200 && r.body.records === ex.records.length, JSON.stringify(r.body));
{ const mg = new Client(); await mg.post('/api/auth/login', { id: 'nimal' + B.tag, password: PW });
  check('manager cannot restore a backup (owner only)', (await mg.post(`/api/backups/${bk[0].id}/restore`)).status === 403);
  check('manager can create a backup', (await mg.post('/api/backups')).status === 201); }

section('8. Large data sets');
{ const ops = []; const big = new Client(); await big.post('/api/auth/login', { id: `o_${B.tag}@test.lk`, password: PW });
  for (let i = 0; i < 100; i++) ops.push(op('s', 'big' + i, { id: 'big' + i, no: 'INV-X' + i, items: Array.from({ length: 20 }, (_, k) => ({ name: 'Product number ' + k, q: 1, price: 100 })), total: 2000 }));
  let ok = 0; for (let i = 0; i < 6; i++) { const rr = await big.post('/api/sync/push', { ops: ops.map((o, k) => ({ ...o, id: 'b' + i + '_' + k })) }); ok += rr.body.results.filter((x) => x.ok).length; }
  check('600 invoices pushed in 6 requests', ok === 600);
  let total = 0, cursor = 0, pages = 0, ep = 0; for (;;) { const p = (await big.get(`/api/sync/pull?since=${cursor}&epoch=${ep}`)).body; ep = p.epoch; total += p.records.length; cursor = p.cursor; pages++; if (!p.more) break; }
  check(`paged pull delivers everything (${total} records, ${pages} pages)`, total >= 600);
  const bk2 = await big.post('/api/backups'); check('backup of a larger business works', bk2.status === 201, JSON.stringify(bk2.body)); }
summary();
