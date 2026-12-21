import { body, fail, json, setCookie } from '../lib/http.js';
import { hashPw, verifyPw, uid, sha256Hex } from '../lib/crypto.js';
import { authenticate, createSession, log, SESSION_COOKIE } from '../lib/ctx.js';
import { DAY, planState, entitlements } from '../lib/plan.js';

const WEAK = new Set(['password', '12345678', '123456789', '1234567890', '11111111', 'qwertyui', 'password1', 'abcd1234', 'iloveyou', '00000000']);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/, USER = /^[a-z0-9._-]{3,32}$/;

export function checkPassword(pw, ...banned) {
  if (typeof pw !== 'string' || pw.length < 8) fail(400, 'Use a password with at least 8 characters');
  if (pw.length > 128) fail(400, 'Password is too long');
  if (WEAK.has(pw.toLowerCase()) || /^(\d+|[a-z]+)$/i.test(pw)) fail(400, 'Choose a stronger password: mix letters and numbers');
  const l = pw.toLowerCase(); for (const b of banned) if (b && l.includes(String(b).toLowerCase()) && String(b).length >= 4) fail(400, 'Password must not contain your name, e-mail or username');
}

async function throttle(env, key, { max, windowMs }, now) {
  const r = await env.DB.prepare('SELECT n,t FROM login_attempts WHERE k=?').bind(key).first();
  return r && now - r.t < windowMs && r.n >= max ? Math.ceil((windowMs - (now - r.t)) / 60000) : 0;
}
async function strike(env, key, windowMs, now) {
  await env.DB.prepare('INSERT INTO login_attempts(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ?-t>? THEN 1 ELSE n+1 END, t=CASE WHEN ?-t>? THEN ? ELSE t END')
    .bind(key, now, now, windowMs, now, windowMs, now).run();
}

export async function meData(env, ctx) {
  const bl = await env.DB.prepare('SELECT b.id,b.name,m.role FROM memberships m JOIN businesses b ON b.id=m.business_id WHERE m.user_id=? AND m.status=\'active\' ORDER BY b.created_at').bind(ctx.user.id).all();
  const ps = await env.DB.prepare('SELECT k,v FROM platform_settings').all();
  const an = await env.DB.prepare('SELECT id,title,body,created_at,pinned FROM announcements ORDER BY pinned DESC,created_at DESC LIMIT 5').all();
  const platform = Object.fromEntries((ps.results || []).map((x) => [x.k, x.v]));
  const b = ctx.biz;
  return {
    user: ctx.user, role: ctx.role, branch: ctx.branch, server_time: ctx.now,
    business: b && { id: b.id, name: b.name, plan: b.plan, state: ctx.state, trial_end: b.trial_end, pro_until: b.pro_until, owner: b.owner_id === ctx.user.id },
    businesses: bl.results || [], ent: ctx.ent,
    platform: { community_link: platform.community_link || '', support_wa: platform.support_wa || '', pro_price: platform.pro_price || '', pro_note: platform.pro_note || '', announcements: an.results || [] },
  };
}

export const routes = [
  ['GET', '/api/public', async (req, env) => json({ app: 'POS NEOKEY', tagline: 'SMART BUSINESS, SIMPLE BILLING', registration: env.REGISTRATION_OPEN !== 'false', trial_days: +env.TRIAL_DAYS || 60 })],

  ['POST', '/api/auth/register', async (req, env) => {
    if (env.REGISTRATION_OPEN === 'false') fail(403, 'Registration is closed');
    const b = await body(req, 10_000), now = Date.now();
    const biz = String(b.business || '').trim().slice(0, 80), name = String(b.name || '').trim().slice(0, 80);
    const email = String(b.email || '').trim().toLowerCase(), username = String(b.username || '').trim().toLowerCase() || null;
    if (!biz || !name || !email) fail(400, 'Please fill in business, name and email');
    if (!EMAIL.test(email)) fail(400, 'Enter a valid email address');
    if (username && !USER.test(username)) fail(400, 'Username: 3-32 letters, numbers, dot, dash or underscore');
    checkPassword(b.password, email.split('@')[0], username, name);
    const ip = req.headers.get('cf-connecting-ip') || '0';
    const wait = await throttle(env, 'reg|' + ip, { max: 10, windowMs: 3600_000 }, now); if (wait) fail(429, `Too many sign-ups from this network. Try again in ${wait} min.`);
    const dup = await env.DB.prepare('SELECT 1 FROM users WHERE email=? OR (username IS NOT NULL AND username=?)').bind(email, username).first();
    if (dup) fail(409, 'That email or username is already registered');
    await strike(env, 'reg|' + ip, 3600_000, now);
    const uidv = uid(), bid = uid(), days = +env.TRIAL_DAYS || 60;
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users(id,email,username,name,pw,created_at,last_login) VALUES(?,?,?,?,?,?,?)').bind(uidv, email, username, name, await hashPw(b.password), now, now),
      env.DB.prepare('INSERT INTO businesses(id,name,owner_id,plan,trial_end,created_at) VALUES(?,?,?,?,?,?)').bind(bid, biz, uidv, 'free', now + days * DAY, now),
      env.DB.prepare('INSERT INTO memberships(user_id,business_id,role) VALUES(?,?,?)').bind(uidv, bid, 'owner'),
      env.DB.prepare('INSERT INTO sync_state(business_id,rev,epoch) VALUES(?,0,1)').bind(bid),
    ]);
    const { tok, ttl } = await createSession(env, req, uidv, bid, true);
    const ctx = await authenticate(new Request(req.url, { headers: { cookie: `${SESSION_COOKIE}=${tok}` } }), env);
    await log(env, ctx, 'auth.register', email);
    return json(await meData(env, ctx), 201, { 'set-cookie': setCookie(SESSION_COOKIE, tok, { maxAge: ttl / 1000, secure: new URL(req.url).protocol === 'https:' }) });
  }],

  ['POST', '/api/auth/login', async (req, env) => {
    const b = await body(req, 5_000), now = Date.now(), id = String(b.id || '').trim().toLowerCase(), pw = String(b.password || '');
    if (!id || !pw) fail(400, 'Enter your email/username and password');
    const ip = req.headers.get('cf-connecting-ip') || '0', k1 = 'u|' + id, k2 = 'ip|' + ip;
    const w = Math.max(await throttle(env, k1, { max: 5, windowMs: 900_000 }, now), await throttle(env, k2, { max: 40, windowMs: 900_000 }, now));
    if (w) fail(429, `Too many failed attempts. Try again in ${w} minute${w > 1 ? 's' : ''}.`, 'locked');
    const u = await env.DB.prepare('SELECT * FROM users WHERE email=? OR username=?').bind(id, id).first();
    const ok = u ? await verifyPw(pw, u.pw) : (await hashPw(pw), false); // constant-ish time for unknown users
    if (!ok) { await strike(env, k1, 900_000, now); await strike(env, k2, 900_000, now); await log(env, null, 'auth.login_failed', id, { ip }); fail(401, 'Invalid email/username or password'); }
    if (u.status !== 'active') fail(403, 'This account has been suspended. Contact support.', 'suspended');
    await env.DB.batch([env.DB.prepare('DELETE FROM login_attempts WHERE k=?').bind(k1), env.DB.prepare('UPDATE users SET last_login=? WHERE id=?').bind(now, u.id)]);
    const m = await env.DB.prepare("SELECT m.business_id,b.plan,b.trial_end,b.pro_until,b.status FROM memberships m JOIN businesses b ON b.id=m.business_id WHERE m.user_id=? AND m.status='active' ORDER BY b.created_at LIMIT 1").bind(u.id).first();
    if (!m && !u.is_admin) fail(403, 'This account is not linked to any business.');
    const bid = m ? m.business_id : '';
    if (m && !entitlements(planState(m, now, env)).full) // FREE plan: one signed-in device at a time
      await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run();
    const { tok, ttl } = await createSession(env, req, u.id, bid, b.remember !== false);
    const ctx = await authenticate(new Request(req.url, { headers: { cookie: `${SESSION_COOKIE}=${tok}` } }), env, { business: false });
    await log(env, ctx, 'auth.login', id);
    return json(await meData(env, ctx), 200, { 'set-cookie': setCookie(SESSION_COOKIE, tok, { maxAge: ttl / 1000, secure: new URL(req.url).protocol === 'https:' }) });
  }],

  ['POST', '/api/auth/logout', async (req, env) => {
    try { const c = await authenticate(req, env, { business: false }); await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(c.tokenHash).run(); await log(env, c, 'auth.logout'); } catch { /* already signed out */ }
    return json({ ok: true }, 200, { 'set-cookie': setCookie(SESSION_COOKIE, '', { maxAge: 0, secure: new URL(req.url).protocol === 'https:' }) });
  }],

  ['GET', '/api/auth/me', async (req, env) => json(await meData(env, await authenticate(req, env, { business: false })))],

  ['POST', '/api/auth/switch', async (req, env) => {
    const c = await authenticate(req, env, { business: false }), b = await body(req, 1000);
    const m = await env.DB.prepare("SELECT 1 FROM memberships WHERE user_id=? AND business_id=? AND status='active'").bind(c.user.id, String(b.business_id || '')).first();
    if (!m) fail(403, 'You do not have access to that business');
    await env.DB.prepare('UPDATE sessions SET business_id=? WHERE id=?').bind(b.business_id, c.tokenHash).run();
    return json(await meData(env, await authenticate(req, env, { business: false })));
  }],

  ['POST', '/api/auth/password', async (req, env) => {
    const c = await authenticate(req, env, { business: false }), b = await body(req, 2000);
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(c.user.id).first();
    if (!(await verifyPw(String(b.current || ''), u.pw))) fail(400, 'Your current password is not correct');
    checkPassword(b.password, u.email?.split('@')[0], u.username, u.name);
    await env.DB.batch([env.DB.prepare('UPDATE users SET pw=? WHERE id=?').bind(await hashPw(b.password), u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').bind(u.id, c.tokenHash)]);
    await log(env, c, 'auth.password_changed');
    return json({ ok: true });
  }],

  ['GET', '/api/auth/sessions', async (req, env) => {
    const c = await authenticate(req, env, { business: false });
    const r = await env.DB.prepare('SELECT sid,created_at,last_seen,ip,ua FROM sessions WHERE user_id=? AND expires_at>? ORDER BY last_seen DESC').bind(c.user.id, c.now).all();
    return json({ current: c.sid, sessions: r.results || [] });
  }],
  ['DELETE', '/api/auth/sessions/:sid', async (req, env, p) => {
    const c = await authenticate(req, env, { business: false });
    await env.DB.prepare('DELETE FROM sessions WHERE sid=? AND user_id=?').bind(p.sid, c.user.id).run();
    await log(env, c, 'auth.session_revoked');
    return json({ ok: true });
  }],

  ['POST', '/api/auth/bootstrap-admin', async (req, env) => {
    const b = await body(req, 3000);
    if (!env.ADMIN_BOOTSTRAP_TOKEN) fail(404, 'Not found');
    if (String(b.token || '') !== env.ADMIN_BOOTSTRAP_TOKEN) { await strike(env, 'boot|' + (req.headers.get('cf-connecting-ip') || '0'), 3600_000, Date.now()); fail(403, 'Invalid setup token'); }
    if (await env.DB.prepare('SELECT 1 FROM users WHERE is_admin=1').first()) fail(409, 'A platform administrator already exists');
    const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim();
    if (!EMAIL.test(email) || !name) fail(400, 'Name and valid email required');
    checkPassword(b.password, email.split('@')[0], name);
    const id = uid(); await env.DB.prepare('INSERT INTO users(id,email,username,name,pw,is_admin,created_at) VALUES(?,?,?,?,?,1,?)').bind(id, email, null, name, await hashPw(b.password), Date.now()).run();
    await log(env, null, 'admin.bootstrap', email, { user_id: id, actor: name });
    return json({ ok: true, message: 'Platform administrator created. Remove the ADMIN_BOOTSTRAP_TOKEN secret now.' }, 201);
  }],
];
