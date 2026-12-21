import { body, fail, json } from '../lib/http.js';
import { authenticate, log, nextNumber } from '../lib/ctx.js';
import { ALL_COLS } from '../lib/plan.js';
import { canWrite, INC_ALLOWED, INC_ROLES, CAN_DELETE, isManager } from '../lib/perms.js';
import { uid } from '../lib/crypto.js';

const ID = /^[A-Za-z0-9_.:-]{1,64}$/, MAX_REC = 200_000, MAX_OPS = 100;
const WL_LOCKED = ['wl', 'tpl', 'loy', 'ftx', 'sig', 'themeX']; // settings fields reserved for PRO / trial (white-label, templates, loyalty)

/** Validate one client operation and turn it into SQL. Returns {st:[prepared...], note?} or throws string. */
function plan(env, ctx, op, rev, now) {
  const { col, id } = op, biz = ctx.biz.id, role = ctx.role;
  if (!ALL_COLS.includes(col)) throw 'Unknown collection';
  if (!ID.test(String(id))) throw 'Invalid record id';
  if (!ctx.ent.cols.includes(col)) throw 'This feature needs the PRO plan';
  const D = env.DB;
  if (op.inc) { // stock / balance adjustments have their own (narrower) permission rule
    const f = String(op.inc.f), d = +op.inc.d;
    if (!(INC_ALLOWED[col] || []).includes(f) || !Number.isFinite(d) || Math.abs(d) > 1e9) throw 'Invalid adjustment';
    if (!(INC_ROLES[col] || []).includes(role)) throw 'Your role is not allowed to change this';
    return { st: [D.prepare("UPDATE records SET data=json_set(data,?,ROUND(COALESCE(json_extract(data,?),0)+?,3)),rev=?,updated_at=? WHERE business_id=? AND col=? AND id=? AND deleted=0").bind('$.' + f, '$.' + f, d, rev, now, biz, col, id)] };
  }
  if (!canWrite(role, col)) throw 'Your role is not allowed to change this';
  if (op.del) {
    if (!CAN_DELETE.includes(role)) throw 'Only an owner or manager can delete records';
    return { st: [D.prepare('UPDATE records SET deleted=1,rev=?,updated_at=? WHERE business_id=? AND col=? AND id=? AND deleted=0').bind(rev, now, biz, col, id)], log: ['record.delete', `${col}/${id}`] };
  }
  const patch = op.patch;
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw 'Missing data';
  if (col === 'set') {
    if (!isManager(role)) throw 'Only an owner or manager can change settings';
    if (!ctx.ent.full) for (const k of WL_LOCKED) delete patch[k];
  }
  if (col === 's' && 'void' in patch && !isManager(role)) throw 'Only an owner or manager can cancel an invoice';
  if (col === 'p' && !isManager(role) && role !== 'accountant') throw 'Only an owner or manager can change products';
  const txt = JSON.stringify(patch);
  if (txt.length > MAX_REC) throw 'Record too large';
  return {
    st: [D.prepare('INSERT INTO records(business_id,col,id,data,rev,deleted,updated_at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(business_id,col,id) DO UPDATE SET data=json_patch(records.data,excluded.data),rev=excluded.rev,updated_at=excluded.updated_at WHERE records.deleted=0')
      .bind(biz, col, id, txt, rev, now)],
    log: col === 's' && patch.void ? ['invoice.cancel', `${patch.no || id}: ${patch.void.reason || ''}`] : col === 'set' ? ['settings.update', Object.keys(patch).join(',').slice(0, 200)] : null,
  };
}

export async function applyRestore(env, bizId, stageRows) {
  // Atomically replace all records of a business from staged JSON chunks. stageRows: [{data(JSON array string), n}]
  const total = stageRows.reduce((a, r) => a + r.n, 0), now = Date.now();
  const st = await env.DB.prepare('UPDATE sync_state SET rev=rev+?,epoch=epoch+1 WHERE business_id=? RETURNING rev,epoch').bind(total + 1, bizId).first();
  const base = st.rev - total - 1;
  const stmts = [env.DB.prepare('DELETE FROM records WHERE business_id=?').bind(bizId)];
  let off = 0;
  for (const r of stageRows) {
    stmts.push(env.DB.prepare("INSERT INTO records(business_id,col,id,data,rev,deleted,updated_at) SELECT ?1,json_extract(value,'$.col'),json_extract(value,'$.id'),json_extract(value,'$.data'),?2+?3+CAST(key AS INTEGER)+1,0,?4 FROM json_each(?5)").bind(bizId, base, off, now, r.data));
    off += r.n;
  }
  await env.DB.batch(stmts);
  return { records: total, epoch: st.epoch };
}

export const routes = [
  ['GET', '/api/sync/pull', async (req, env) => {
    const c = await authenticate(req, env), u = new URL(req.url);
    if (!c.ent.cols.length) fail(402, 'Subscription required', 'expired');
    let since = Math.max(0, +u.searchParams.get('since') || 0);
    const limit = Math.min(500, Math.max(10, +u.searchParams.get('limit') || 500));
    const st = await env.DB.prepare('SELECT rev,epoch FROM sync_state WHERE business_id=?').bind(c.biz.id).first();
    const reset = +u.searchParams.get('epoch') !== st.epoch; if (reset) since = 0;
    const ph = c.ent.cols.map(() => '?').join(',');
    const rows = await env.DB.prepare(`SELECT col,id,data,deleted,rev FROM records WHERE business_id=? AND rev>? AND col IN (${ph}) ${since === 0 ? 'AND deleted=0' : ''} ORDER BY rev LIMIT ?`).bind(c.biz.id, since, ...c.ent.cols, limit).all();
    const list = rows.results || [], more = list.length === limit;
    return json({ epoch: st.epoch, reset, more, cursor: more ? list[list.length - 1].rev : st.rev, head: st.rev, records: list.map((r) => ({ col: r.col, id: r.id, data: JSON.parse(r.data), del: !!r.deleted, rev: r.rev })) });
  }],

  ['POST', '/api/sync/push', async (req, env) => {
    const c = await authenticate(req, env), b = await body(req, 900_000), now = Date.now();
    if (!c.ent.writable) fail(402, 'Your subscription has expired. Upgrade to continue.', 'expired');
    const ops = Array.isArray(b.ops) ? b.ops : fail(400, 'ops required');
    if (ops.length > MAX_OPS) fail(413, `At most ${MAX_OPS} changes per request`);
    const results = new Array(ops.length), valid = [], renamed = [];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i] || {};
      try {
        if (o.col === 's' && o.patch && /^OFL-/.test(String(o.patch.no || '')) && !o.del) { // offline invoice -> official number
          const exists = await env.DB.prepare('SELECT 1 FROM records WHERE business_id=? AND col=? AND id=?').bind(c.biz.id, 's', o.id).first();
          if (exists) delete o.patch.no; // retry of an already-saved invoice: keep its official number
          else { const n = await nextNumber(env, c.biz.id, 'inv'); o.patch.ono = o.patch.no; o.patch.no = 'INV-' + String(n).padStart(5, '0'); renamed.push({ id: o.id, no: o.patch.no }); }
        }
        valid.push({ i, o });
      } catch (e) { results[i] = { ok: false, err: String(e) }; }
    }
    const planned = [];
    let base = 0;
    if (valid.length) {
      const r = await env.DB.prepare('UPDATE sync_state SET rev=rev+? WHERE business_id=? RETURNING rev').bind(valid.length, c.biz.id).first();
      base = r.rev - valid.length;
    }
    valid.forEach(({ i, o }, k) => {
      try { const p = plan(env, c, o, base + k + 1, now); planned.push({ i, p }); } catch (e) { results[i] = { ok: false, err: typeof e === 'string' ? e : 'Invalid change' }; }
    });
    const stmts = planned.flatMap((x) => x.p.st);
    if (stmts.length) await env.DB.batch(stmts);
    for (const x of planned) { results[x.i] = { ok: true }; if (x.p.log) await log(env, c, x.p.log[0], x.p.log[1]); }
    return json({ results, renamed, head: base + valid.length });
  }],

  ['POST', '/api/numbers/next', async (req, env) => {
    const c = await authenticate(req, env), b = await body(req, 500);
    if (!c.ent.writable) fail(402, 'Subscription required', 'expired');
    const name = String(b.name || ''); if (!['inv', 'pur', 'sp', 'ret', 'dc'].includes(name)) fail(400, 'Unknown counter');
    const n = await nextNumber(env, c.biz.id, name);
    return json({ n, no: { inv: 'INV-', pur: 'PUR-', sp: 'SPAY-', ret: 'RET-', dc: 'DC-' }[name] + String(n).padStart(5, '0') });
  }],

  // Continue invoice numbering after data imported from the old BH POS (counter can only move forward)
  ['POST', '/api/numbers/seed', async (req, env) => {
    const c = await authenticate(req, env), b = await body(req, 500);
    if (!isManager(c.role)) fail(403, 'Only an owner or manager can do this');
    const name = String(b.name || ''), n = Math.floor(+b.n);
    if (!['inv', 'pur', 'sp', 'ret', 'dc'].includes(name) || !(n >= 0 && n < 1e9)) fail(400, 'Invalid counter');
    await env.DB.prepare('INSERT INTO counters(business_id,name,n) VALUES(?,?,?) ON CONFLICT(business_id,name) DO UPDATE SET n=MAX(n,excluded.n)').bind(c.biz.id, name, n).run();
    return json({ ok: true });
  }],

  // Download everything (always allowed for owner/manager - it is the customer's own data)
  ['GET', '/api/sync/export', async (req, env) => {
    const c = await authenticate(req, env); if (!isManager(c.role)) fail(403, 'Only an owner or manager can export all data');
    const out = []; let after = '';
    for (;;) { // paged by (col,id) so large businesses stay within limits
      const r = await env.DB.prepare("SELECT col,id,data FROM records WHERE business_id=? AND deleted=0 AND (col||'/'||id)>? ORDER BY col,id LIMIT 3000").bind(c.biz.id, after).all();
      const list = r.results || []; if (!list.length) break;
      for (const x of list) out.push({ col: x.col, id: x.id, data: JSON.parse(x.data) });
      after = list[list.length - 1].col + '/' + list[list.length - 1].id; if (list.length < 3000) break;
    }
    await log(env, c, 'data.export', out.length + ' records');
    return json({ app: 'POS NEOKEY', v: 2, exported_at: Date.now(), business: c.biz.name, records: out });
  }],

  // Chunked import (restore from a file). Staged first, swapped in atomically on commit.
  ['POST', '/api/sync/import/part', async (req, env) => {
    const c = await authenticate(req, env), b = await body(req, 900_000);
    if (c.role !== 'owner') fail(403, 'Only the business owner can restore data');
    const recs = Array.isArray(b.records) ? b.records : fail(400, 'records required');
    for (const r of recs) if (!ALL_COLS.includes(r.col) || !ID.test(String(r.id)) || typeof r.data !== 'object') fail(400, 'Invalid record in backup');
    if (!/^[a-f0-9]{8,32}$/.test(String(b.upload_id))) fail(400, 'upload_id required');
    await env.DB.prepare('INSERT OR REPLACE INTO import_stage(business_id,upload_id,seq,n,data,at) VALUES(?,?,?,?,?,?)').bind(c.biz.id, b.upload_id, +b.seq | 0, recs.length, JSON.stringify(recs), Date.now()).run();
    return json({ ok: true });
  }],
  ['POST', '/api/sync/import/commit', async (req, env) => {
    const c = await authenticate(req, env), b = await body(req, 2000);
    if (c.role !== 'owner') fail(403, 'Only the business owner can restore data');
    const rows = (await env.DB.prepare('SELECT seq,n,data FROM import_stage WHERE business_id=? AND upload_id=? ORDER BY seq').bind(c.biz.id, String(b.upload_id)).all()).results || [];
    if (!rows.length || rows.length !== +b.parts) fail(400, 'Upload incomplete - please try again');
    const r = await applyRestore(env, c.biz.id, rows);
    await env.DB.prepare('DELETE FROM import_stage WHERE business_id=? AND upload_id=?').bind(c.biz.id, b.upload_id).run();
    await log(env, c, 'data.restore_file', r.records + ' records');
    return json({ ok: true, ...r });
  }],
];
export const newUploadId = () => uid();
