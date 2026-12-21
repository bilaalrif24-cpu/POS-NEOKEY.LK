import { body, fail, json } from '../lib/http.js';
import { authenticate, log } from '../lib/ctx.js';
import { gzipB64, gunzipB64, uid } from '../lib/crypto.js';
import { applyRestore } from './sync.js';
import { isManager } from '../lib/perms.js';

const CHUNK = 350_000;

export async function makeBackup(env, bizId, kind, by) {
  const recs = []; let after = '';
  for (;;) {
    const r = await env.DB.prepare("SELECT col,id,data FROM records WHERE business_id=? AND deleted=0 AND (col||'/'||id)>? ORDER BY col,id LIMIT 3000").bind(bizId, after).all();
    const list = r.results || []; if (!list.length) break;
    for (const x of list) recs.push({ col: x.col, id: x.id, data: JSON.parse(x.data) });
    after = list[list.length - 1].col + '/' + list[list.length - 1].id; if (list.length < 3000) break;
  }
  const st = await env.DB.prepare('SELECT rev FROM sync_state WHERE business_id=?').bind(bizId).first();
  const z = await gzipB64(JSON.stringify(recs)), id = uid(), parts = [];
  for (let i = 0; i < z.length; i += CHUNK) parts.push(z.slice(i, i + CHUNK));
  await env.DB.batch([
    env.DB.prepare('INSERT INTO backups(id,business_id,created_at,created_by,kind,records,bytes,chunks,rev) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, bizId, Date.now(), by, kind, recs.length, z.length, parts.length, st.rev),
    ...parts.map((p, i) => env.DB.prepare('INSERT INTO backup_chunks(backup_id,seq,data) VALUES(?,?,?)').bind(id, i, p)),
  ]);
  return { id, records: recs.length, bytes: z.length };
}
export async function pruneBackups(env, bizId, kind, keep) {
  const old = (await env.DB.prepare('SELECT id FROM backups WHERE business_id=? AND kind=? ORDER BY created_at DESC LIMIT -1 OFFSET ?').bind(bizId, kind, keep).all()).results || [];
  for (const o of old) await env.DB.batch([env.DB.prepare('DELETE FROM backup_chunks WHERE backup_id=?').bind(o.id), env.DB.prepare('DELETE FROM backups WHERE id=?').bind(o.id)]);
}
async function readBackup(env, bizId, id) {
  const b = await env.DB.prepare('SELECT * FROM backups WHERE id=? AND business_id=?').bind(id, bizId).first(); if (!b) fail(404, 'Backup not found');
  const ch = (await env.DB.prepare('SELECT data FROM backup_chunks WHERE backup_id=? ORDER BY seq').bind(id).all()).results || [];
  return { b, recs: JSON.parse(await gunzipB64(ch.map((x) => x.data).join(''))) };
}
const need = (c) => { if (!c.ent.features.cloudBackup) fail(402, 'Cloud backup is a PRO feature', 'pro'); if (!isManager(c.role)) fail(403, 'Only an owner or manager can manage backups'); };

export const routes = [
  ['GET', '/api/backups', async (req, env) => {
    const c = await authenticate(req, env); need(c);
    return json({ backups: (await env.DB.prepare('SELECT id,created_at,kind,records,bytes FROM backups WHERE business_id=? ORDER BY created_at DESC LIMIT 60').bind(c.biz.id).all()).results || [] });
  }],
  ['POST', '/api/backups', async (req, env) => {
    const c = await authenticate(req, env); need(c);
    const r = await makeBackup(env, c.biz.id, 'manual', c.user.name); await pruneBackups(env, c.biz.id, 'manual', 30);
    await log(env, c, 'backup.create', r.records + ' records'); return json(r, 201);
  }],
  ['GET', '/api/backups/:id/download', async (req, env, p) => {
    const c = await authenticate(req, env); need(c);
    const { b, recs } = await readBackup(env, c.biz.id, p.id);
    return json({ app: 'POS NEOKEY', v: 2, exported_at: b.created_at, business: c.biz.name, records: recs });
  }],
  ['POST', '/api/backups/:id/restore', async (req, env, p) => {
    const c = await authenticate(req, env); need(c); if (c.role !== 'owner') fail(403, 'Only the business owner can restore a backup');
    const { recs } = await readBackup(env, c.biz.id, p.id);
    await makeBackup(env, c.biz.id, 'manual', 'auto: before restore'); // safety copy of the current state
    const rows = []; for (let i = 0; i < recs.length;) { let part = [], len = 0; while (i < recs.length && len < 400_000) { const s = JSON.stringify(recs[i]); len += s.length; part.push(recs[i++]); } rows.push({ n: part.length, data: JSON.stringify(part) }); }
    const r = await applyRestore(env, c.biz.id, rows.length ? rows : [{ n: 0, data: '[]' }]);
    await log(env, c, 'backup.restore', p.id); return json({ ok: true, ...r });
  }],
  ['DELETE', '/api/backups/:id', async (req, env, p) => {
    const c = await authenticate(req, env); need(c);
    await env.DB.batch([env.DB.prepare('DELETE FROM backup_chunks WHERE backup_id=? AND backup_id IN (SELECT id FROM backups WHERE business_id=?)').bind(p.id, c.biz.id), env.DB.prepare('DELETE FROM backups WHERE id=? AND business_id=?').bind(p.id, c.biz.id)]);
    return json({ ok: true });
  }],
];
