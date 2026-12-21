import { body, fail, json } from '../lib/http.js';
import { authenticate, log } from '../lib/ctx.js';
import { hashPw, uid } from '../lib/crypto.js';
import { checkPassword } from './auth.js';
import { ROLES, isManager } from '../lib/perms.js';
import { DAY } from '../lib/plan.js';

const USER = /^[a-z0-9._-]{3,32}$/;
const ownerOnly = (c) => { if (c.role !== 'owner') fail(403, 'Only the business owner can do this'); };

export const routes = [
  // ---- staff / employees (roles) ----
  ['GET', '/api/staff', async (req, env) => {
    const c = await authenticate(req, env); if (!isManager(c.role)) fail(403, 'Not allowed');
    const r = await env.DB.prepare('SELECT u.id,u.name,u.username,u.email,u.status ustatus,u.last_login,m.role,m.branch_id,m.status FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.business_id=? ORDER BY m.role,u.name').bind(c.biz.id).all();
    return json({ staff: r.results || [] });
  }],
  ['POST', '/api/staff', async (req, env) => {
    const c = await authenticate(req, env); ownerOnly(c);
    if (!c.ent.features.employees) fail(402, 'Employee management is a PRO feature', 'pro');
    const b = await body(req, 3000), name = String(b.name || '').trim().slice(0, 80), un = String(b.username || '').trim().toLowerCase();
    if (!name || !USER.test(un)) fail(400, 'Name and a username (3-32 letters/numbers) are required');
    if (!ROLES.includes(b.role) || b.role === 'owner') fail(400, 'Choose manager, cashier or accountant');
    checkPassword(b.password, un, name);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE username=? OR email=?').bind(un, un).first()) fail(409, 'That username is already taken');
    const id = uid();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users(id,email,username,name,pw,created_at) VALUES(?,?,?,?,?,?)').bind(id, null, un, name, await hashPw(b.password), Date.now()),
      env.DB.prepare('INSERT INTO memberships(user_id,business_id,role,branch_id) VALUES(?,?,?,?)').bind(id, c.biz.id, b.role, b.branch_id || null),
    ]);
    await log(env, c, 'staff.create', `${un} (${b.role})`); return json({ ok: true, id }, 201);
  }],
  ['PATCH', '/api/staff/:uid', async (req, env, p) => {
    const c = await authenticate(req, env); ownerOnly(c);
    const m = await env.DB.prepare('SELECT m.role,u.username,u.name FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.user_id=? AND m.business_id=?').bind(p.uid, c.biz.id).first();
    if (!m) fail(404, 'Staff member not found'); if (m.role === 'owner') fail(400, 'The owner account cannot be changed here');
    const b = await body(req, 3000), st = [];
    if (b.role) { if (!ROLES.includes(b.role) || b.role === 'owner') fail(400, 'Invalid role'); st.push(env.DB.prepare('UPDATE memberships SET role=? WHERE user_id=? AND business_id=?').bind(b.role, p.uid, c.biz.id)); }
    if ('branch_id' in b) st.push(env.DB.prepare('UPDATE memberships SET branch_id=? WHERE user_id=? AND business_id=?').bind(b.branch_id || null, p.uid, c.biz.id));
    if (b.status) { if (!['active', 'disabled'].includes(b.status)) fail(400, 'Invalid status'); st.push(env.DB.prepare('UPDATE memberships SET status=? WHERE user_id=? AND business_id=?').bind(b.status, p.uid, c.biz.id)); if (b.status === 'disabled') st.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(p.uid)); }
    if (b.password) { checkPassword(b.password, m.username, m.name); st.push(env.DB.prepare('UPDATE users SET pw=? WHERE id=?').bind(await hashPw(b.password), p.uid), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(p.uid)); }
    if (st.length) await env.DB.batch(st); await log(env, c, 'staff.update', `${m.username}: ${Object.keys(b).filter((k) => k !== 'password').join(',')}${b.password ? ',password' : ''}`);
    return json({ ok: true });
  }],

  // ---- additional business under the same owner ----
  ['POST', '/api/businesses', async (req, env) => {
    const c = await authenticate(req, env, { business: false }), b = await body(req, 1000);
    const first = await env.DB.prepare("SELECT b.* FROM businesses b JOIN memberships m ON m.business_id=b.id WHERE m.user_id=? AND m.role='owner' ORDER BY b.created_at LIMIT 1").bind(c.user.id).first();
    if (!first) fail(403, 'Only business owners can add businesses');
    const { planState, entitlements } = await import('../lib/plan.js');
    if (!entitlements(planState(first, Date.now(), env)).features.multiBusiness) fail(402, 'Multi-business management is a PRO feature', 'pro');
    const name = String(b.name || '').trim().slice(0, 80); if (!name) fail(400, 'Business name required');
    const id = uid(), now = Date.now(); // new businesses share the owner's plan and trial dates (no extra free trials)
    await env.DB.batch([
      env.DB.prepare('INSERT INTO businesses(id,name,owner_id,plan,trial_end,pro_until,created_at) VALUES(?,?,?,?,?,?,?)').bind(id, name, c.user.id, first.plan, first.trial_end, first.pro_until, now),
      env.DB.prepare('INSERT INTO memberships(user_id,business_id,role) VALUES(?,?,?)').bind(c.user.id, id, 'owner'),
      env.DB.prepare('INSERT INTO sync_state(business_id,rev,epoch) VALUES(?,0,1)').bind(id),
    ]);
    await log(env, c, 'business.create', name, { business_id: id }); return json({ ok: true, id }, 201);
  }],

  // ---- PRO upgrade requests (manual payment verification) ----
  ['POST', '/api/upgrade', async (req, env) => {
    const c = await authenticate(req, env); ownerOnly(c); const b = await body(req, 1000);
    if (await env.DB.prepare("SELECT 1 FROM upgrade_requests WHERE business_id=? AND status='pending'").bind(c.biz.id).first()) fail(409, 'You already have a pending upgrade request');
    const ref = String(b.ref || '').trim().slice(0, 120); if (ref.length < 3) fail(400, 'Enter your payment reference (slip / receipt number)');
    await env.DB.prepare('INSERT INTO upgrade_requests(id,business_id,user_id,ref,created_at) VALUES(?,?,?,?,?)').bind(uid(), c.biz.id, c.user.id, ref, Date.now()).run();
    await log(env, c, 'upgrade.request', ref); return json({ ok: true }, 201);
  }],
  ['GET', '/api/upgrade', async (req, env) => {
    const c = await authenticate(req, env);
    return json({ requests: (await env.DB.prepare('SELECT id,ref,status,created_at,decided_at,note FROM upgrade_requests WHERE business_id=? ORDER BY created_at DESC LIMIT 10').bind(c.biz.id).all()).results || [] });
  }],

  // ---- audit log ----
  ['GET', '/api/activity', async (req, env) => {
    const c = await authenticate(req, env); if (!isManager(c.role)) fail(403, 'Not allowed');
    const lim = c.ent.features.auditLogs ? 300 : 20;
    const r = await env.DB.prepare('SELECT actor,action,detail,at FROM activity_log WHERE business_id=? ORDER BY id DESC LIMIT ?').bind(c.biz.id, lim).all();
    return json({ limited: !c.ent.features.auditLogs, log: r.results || [] });
  }],
];
