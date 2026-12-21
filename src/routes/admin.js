import { body, fail, json } from '../lib/http.js';
import { authenticate, requireAdmin, log } from '../lib/ctx.js';
import { hashPw, uid } from '../lib/crypto.js';
import { checkPassword } from './auth.js';
import { DAY, planState } from '../lib/plan.js';

const adm = async (req, env) => { const c = await authenticate(req, env, { business: false }); requireAdmin(c); return c; };

export const routes = [
  ['GET', '/api/admin/overview', async (req, env) => {
    const c = await adm(req, env), now = Date.now();
    const bs = (await env.DB.prepare('SELECT b.*,u.name owner_name,u.email owner_email,u.status ustatus,u.last_login,(SELECT COUNT(*) FROM records r WHERE r.business_id=b.id AND r.deleted=0) recs FROM businesses b JOIN users u ON u.id=b.owner_id ORDER BY b.created_at DESC LIMIT 500').all()).results || [];
    const rq = (await env.DB.prepare("SELECT q.id,q.ref,q.status,q.created_at,q.business_id,b.name bname,u.email FROM upgrade_requests q JOIN businesses b ON b.id=q.business_id JOIN users u ON u.id=q.user_id ORDER BY (q.status='pending') DESC,q.created_at DESC LIMIT 100").all()).results || [];
    const list = bs.map((b) => ({ ...b, state: planState(b, now, env) }));
    const cnt = (s) => list.filter((x) => x.state === s).length;
    const ps = Object.fromEntries(((await env.DB.prepare('SELECT k,v FROM platform_settings').all()).results || []).map((x) => [x.k, x.v]));
    const an = (await env.DB.prepare('SELECT id,title,body,created_at,pinned FROM announcements ORDER BY created_at DESC LIMIT 20').all()).results || [];
    return json({ counts: { businesses: list.length, trial: cnt('trial'), pro: cnt('pro'), free: cnt('free'), expired: cnt('expired'), suspended: cnt('suspended') }, businesses: list, requests: rq, settings: ps, announcements: an, now });
  }],
  ['POST', '/api/admin/business/:id', async (req, env, p) => {
    const c = await adm(req, env), b = await body(req, 2000), now = Date.now();
    const biz = await env.DB.prepare('SELECT * FROM businesses WHERE id=?').bind(p.id).first(); if (!biz) fail(404, 'Business not found');
    const d = +b.days || 0, act = b.action;
    if (act === 'pro') await env.DB.prepare("UPDATE businesses SET plan='pro',pro_until=? WHERE id=?").bind(d > 0 ? now + d * DAY : null, p.id).run();
    else if (act === 'free') await env.DB.prepare("UPDATE businesses SET plan='free',pro_until=NULL WHERE id=?").bind(p.id).run();
    else if (act === 'extend') await env.DB.prepare('UPDATE businesses SET trial_end=? WHERE id=?').bind(Math.max(biz.trial_end, now) + Math.max(1, d) * DAY, p.id).run();
    else if (act === 'dates') await env.DB.prepare('UPDATE businesses SET trial_end=?,pro_until=? WHERE id=?').bind(b.trial_end ? +b.trial_end : biz.trial_end, b.pro_until ? +b.pro_until : null, p.id).run();
    else if (act === 'suspend' || act === 'activate') await env.DB.prepare('UPDATE businesses SET status=? WHERE id=?').bind(act === 'suspend' ? 'suspended' : 'active', p.id).run();
    else fail(400, 'Unknown action');
    await log(env, c, 'admin.business.' + act, `${biz.name}${d ? ' ' + d + 'd' : ''}`, { business_id: p.id }); return json({ ok: true });
  }],
  ['POST', '/api/admin/request/:id', async (req, env, p) => {
    const c = await adm(req, env), b = await body(req, 1000), now = Date.now();
    const q = await env.DB.prepare('SELECT * FROM upgrade_requests WHERE id=?').bind(p.id).first(); if (!q) fail(404, 'Request not found'); if (q.status !== 'pending') fail(409, 'Already decided');
    const ok = b.decision === 'approve', d = +b.days || 0;
    const st = [env.DB.prepare('UPDATE upgrade_requests SET status=?,decided_at=?,decided_by=?,note=? WHERE id=?').bind(ok ? 'approved' : 'rejected', now, c.user.id, String(b.note || '').slice(0, 200), p.id)];
    if (ok) st.push(env.DB.prepare("UPDATE businesses SET plan='pro',pro_until=? WHERE id=?").bind(d > 0 ? now + d * DAY : null, q.business_id));
    await env.DB.batch(st); await log(env, c, 'admin.request.' + (ok ? 'approve' : 'reject'), q.ref, { business_id: q.business_id }); return json({ ok: true });
  }],
  ['POST', '/api/admin/user/:id', async (req, env, p) => {
    const c = await adm(req, env), b = await body(req, 2000);
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(p.id).first(); if (!u) fail(404, 'User not found'); if (u.is_admin && u.id !== c.user.id && b.action !== 'noop') fail(403, 'Administrators cannot be modified here');
    if (b.action === 'suspend' || b.action === 'activate') { if (u.id === c.user.id) fail(400, 'You cannot suspend yourself'); await env.DB.batch([env.DB.prepare('UPDATE users SET status=? WHERE id=?').bind(b.action === 'suspend' ? 'suspended' : 'active', u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND ?=\'suspend\'').bind(u.id, b.action)]); }
    else if (b.action === 'reset') { checkPassword(b.password, u.username, u.name); await env.DB.batch([env.DB.prepare('UPDATE users SET pw=? WHERE id=?').bind(await hashPw(b.password), u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)]); }
    else fail(400, 'Unknown action');
    await log(env, c, 'admin.user.' + b.action, u.email || u.username); return json({ ok: true });
  }],
  ['POST', '/api/admin/settings', async (req, env) => {
    const c = await adm(req, env), b = await body(req, 4000);
    for (const k of ['community_link', 'support_wa', 'pro_price', 'pro_note']) if (k in b) {
      const v = String(b[k] ?? '').trim().slice(0, 300);
      if (k === 'community_link' && v && !/^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\//i.test(v)) fail(400, 'Community link must be a WhatsApp invitation link (https://chat.whatsapp.com/...)');
      await env.DB.prepare('INSERT INTO platform_settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, v).run();
    }
    await log(env, c, 'admin.settings', Object.keys(b).join(',')); return json({ ok: true });
  }],
  ['POST', '/api/admin/announcements', async (req, env) => {
    const c = await adm(req, env), b = await body(req, 3000);
    if (b.delete) { await env.DB.prepare('DELETE FROM announcements WHERE id=?').bind(String(b.delete)).run(); return json({ ok: true }); }
    const t = String(b.title || '').trim().slice(0, 120), t2 = String(b.body || '').trim().slice(0, 1000); if (!t || !t2) fail(400, 'Title and message required');
    await env.DB.prepare('INSERT INTO announcements(id,title,body,created_at,pinned) VALUES(?,?,?,?,?)').bind(uid(), t, t2, Date.now(), b.pinned ? 1 : 0).run();
    await log(env, c, 'admin.announcement', t); return json({ ok: true }, 201);
  }],
  ['GET', '/api/admin/activity', async (req, env) => {
    await adm(req, env);
    return json({ log: (await env.DB.prepare('SELECT business_id,actor,action,detail,ip,at FROM activity_log ORDER BY id DESC LIMIT 300').all()).results || [] });
  }],
];
