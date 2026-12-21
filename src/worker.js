import { HttpError, json, fail } from './lib/http.js';
import { routes as authR } from './routes/auth.js';
import { routes as syncR } from './routes/sync.js';
import { routes as backupR, makeBackup, pruneBackups } from './routes/backup.js';
import { routes as bizR } from './routes/business.js';
import { routes as adminR } from './routes/admin.js';
import { planState, entitlements } from './lib/plan.js';

const table = [...authR, ...syncR, ...backupR, ...bizR, ...adminR].map(([m, path, h]) => ({ m, h, keys: [...path.matchAll(/:(\w+)/g)].map((x) => x[1]), re: new RegExp('^' + path.replace(/:\w+/g, '([^/]+)') + '$') }));

function csrfOk(req, url, env) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  if (req.headers.get('x-nk') !== '1') return false;                 // custom header cannot be sent cross-site without CORS approval
  const o = req.headers.get('origin');
  if (!o) return true;
  try { const h = new URL(o).host; return h === url.host || (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).includes(o); } catch { return false; }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    try {
      if (!csrfOk(req, url, env)) fail(403, 'Blocked request (CSRF protection)');
      const r = table.find((t) => t.m === req.method && t.re.test(url.pathname));
      if (!r) fail(404, 'Not found');
      const mm = url.pathname.match(r.re), params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(mm[i + 1])]));
      const res = await r.h(req, env, params, ctx);
      res.headers.set('x-content-type-options', 'nosniff');
      return res;
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      console.error('API error', e && e.stack || e);
      return json({ error: 'Something went wrong on the server. Please try again.' }, 500);
    }
  },

  // Daily: automatic cloud backups for PRO/trial businesses that changed, plus housekeeping.
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      const now = Date.now(), keep = +env.AUTO_BACKUP_KEEP || 14;
      const bs = (await env.DB.prepare("SELECT * FROM businesses WHERE status='active'").all()).results || [];
      for (const b of bs) {
        if (!entitlements(planState(b, now, env)).features.cloudBackup) continue;
        try {
          const last = await env.DB.prepare("SELECT rev FROM backups WHERE business_id=? AND kind='auto' ORDER BY created_at DESC LIMIT 1").bind(b.id).first();
          const st = await env.DB.prepare('SELECT rev FROM sync_state WHERE business_id=?').bind(b.id).first();
          if (st && st.rev > 0 && (!last || last.rev !== st.rev)) { await makeBackup(env, b.id, 'auto', 'system'); await pruneBackups(env, b.id, 'auto', keep); }
        } catch (e) { console.error('auto backup failed', b.id, e); }
      }
      await env.DB.batch([
        env.DB.prepare('DELETE FROM sessions WHERE expires_at<?').bind(now),
        env.DB.prepare('DELETE FROM login_attempts WHERE t<?').bind(now - 86400_000),
        env.DB.prepare('DELETE FROM import_stage WHERE at<?').bind(now - 86400_000),
        env.DB.prepare('DELETE FROM activity_log WHERE at<?').bind(now - 400 * 86400_000),
      ]);
    })());
  },
};
