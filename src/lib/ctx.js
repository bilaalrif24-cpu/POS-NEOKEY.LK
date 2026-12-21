import { cookies, fail, ipOf } from './http.js';
import { sha256Hex, uid, token } from './crypto.js';
import { planState, entitlements, DAY } from './plan.js';
export const SESSION_COOKIE = 'nk_s';

export async function authenticate(request, env, { business = true } = {}) {
  const tok = cookies(request)[SESSION_COOKIE];
  if (!tok) fail(401, 'Please sign in', 'auth');
  const h = await sha256Hex(tok), now = Date.now();
  const r = await env.DB.prepare(
    `SELECT s.id sh,s.sid,s.created_at sc,s.last_seen,s.expires_at,s.business_id,
            u.id uid,u.email,u.username,u.name,u.is_admin,u.status ustatus,
            b.id bid,b.name bname,b.plan,b.trial_end,b.pro_until,b.status bstatus,b.owner_id,
            m.role,m.branch_id,m.status mstatus
     FROM sessions s JOIN users u ON u.id=s.user_id
     LEFT JOIN businesses b ON b.id=s.business_id
     LEFT JOIN memberships m ON m.user_id=s.user_id AND m.business_id=s.business_id
     WHERE s.id=?`).bind(h).first();
  if (!r || r.expires_at < now) fail(401, 'Your session has expired. Please sign in again.', 'auth');
  if (r.ustatus !== 'active') fail(403, 'This account has been suspended.', 'suspended');
  if (now - r.last_seen > 3600_000) {
    const ttl = r.expires_at - r.sc;
    await env.DB.prepare('UPDATE sessions SET last_seen=?,expires_at=? WHERE id=?').bind(now, now + ttl, h).run();
  }
  const biz = r.bid ? { id: r.bid, name: r.bname, plan: r.plan, trial_end: r.trial_end, pro_until: r.pro_until, status: r.bstatus, owner_id: r.owner_id } : null;
  if (biz && r.mstatus !== 'active' && !r.is_admin) fail(403, 'Your access to this business has been disabled.', 'suspended');
  const state = biz ? planState(biz, now, env) : null;
  const ctx = {
    now, ip: ipOf(request), tokenHash: h, sid: r.sid,
    user: { id: r.uid, email: r.email, username: r.username, name: r.name, isAdmin: !!r.is_admin },
    biz, role: biz ? r.role : null, branch: r.branch_id || null, state, ent: state ? entitlements(state) : null,
  };
  if (business && !biz) fail(400, 'No business selected', 'nobiz');
  return ctx;
}
export const requireAdmin = (ctx) => { if (!ctx.user.isAdmin) fail(403, 'Administrator access required'); };

export async function log(env, ctx, action, detail = '', over = {}) {
  try {
    await env.DB.prepare('INSERT INTO activity_log(business_id,user_id,actor,action,detail,ip,at) VALUES(?,?,?,?,?,?,?)')
      .bind(over.business_id ?? ctx?.biz?.id ?? null, over.user_id ?? ctx?.user?.id ?? null, over.actor ?? ctx?.user?.name ?? null, action, String(detail).slice(0, 500), over.ip ?? ctx?.ip ?? null, Date.now()).run();
  } catch { /* logging must never break a request */ }
}

export async function createSession(env, request, userId, businessId, remember) {
  const tok = token(), now = Date.now(), ttl = remember ? 30 * DAY : 12 * 3600_000;
  await env.DB.prepare('INSERT INTO sessions(id,sid,user_id,business_id,created_at,last_seen,expires_at,ip,ua) VALUES(?,?,?,?,?,?,?,?,?)')
    .bind(await sha256Hex(tok), uid(), userId, businessId || '', now, now, now + ttl, ipOf(request), (request.headers.get('user-agent') || '').slice(0, 200)).run();
  return { tok, ttl };
}

export async function nextNumber(env, businessId, name) {
  const r = await env.DB.prepare('INSERT INTO counters(business_id,name,n) VALUES(?,?,1) ON CONFLICT(business_id,name) DO UPDATE SET n=n+1 RETURNING n').bind(businessId, name).first();
  return r.n;
}
