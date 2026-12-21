/* POS NEOKEY boot */
'use strict';
/* Never show a blank screen: if the app cannot start, say why. (Inline styles on purpose: the stylesheet may be the thing that failed.) */
function fatal(title, lines, demo) {
  const a = document.getElementById('app'); if (!a || a.dataset.fatal) return; a.dataset.fatal = 1; const sp = document.getElementById('splash'); if (sp) sp.remove();
  document.documentElement.style.background = '#050B1F';
  a.innerHTML = `<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,Segoe UI,Arial,sans-serif;background:radial-gradient(700px 400px at 50% 0,#12306e,#050B1F 70%);color:#E6EDFF"><div style="max-width:520px;width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:26px"><div style="font-weight:900;letter-spacing:.16em;color:#7DB2FF;font-size:22px">POS NEOKEY</div><h1 style="font-size:20px;margin:14px 0 8px">${title}</h1>${lines.map((l) => `<p style="font-size:14px;line-height:1.5;opacity:.85;margin:8px 0">${l}</p>`).join('')}<button onclick="location.reload()" style="margin-top:14px;background:#2F7BFF;color:#fff;border:0;border-radius:12px;padding:10px 18px;font-weight:700;cursor:pointer">Reload</button></div></div>`;
}
if (location.protocol === 'file:') {
  fatal('This app needs to run from a web address', ['You opened the file straight from your computer, so it cannot reach its server (sign-in, database and sync).', '<b>To use it:</b> deploy it to Cloudflare (steps are in <b>SETUP.md</b> in the zip), then open the address Cloudflare gives you, for example <b>https://pos-neokey.your-name.workers.dev</b>.', 'To just look around first, use the interactive demo link.']);
} else {
  addEventListener('error', (e) => { if (!document.querySelector('#app').firstChild) fatal('POS NEOKEY could not start', ['Something went wrong while loading: ' + String((e.error && e.error.message) || e.message || 'unknown error').replace(/</g, '&lt;'), 'Try Reload. If it keeps happening, make sure the whole <b>public</b> folder was uploaded.']); });
  setTimeout(() => { if (!document.querySelector('#app').firstChild) fatal('POS NEOKEY is taking too long to start', ['The app files may not have loaded. Check your internet connection and press Reload.', 'If you deployed it yourself, make sure the whole <b>public</b> folder is included.']); }, 9000);
(async function boot() {
  const t0 = Date.now(), sp = $('#splash');
  sp.innerHTML = `${markSVG(92)}${wordmark('text-4xl')}<div class="tag nk-tag">SMART BUSINESS, SIMPLE BILLING</div><div class="bar"><b></b></div>`;
  let me = null;
  try { me = await API.get('/api/auth/me'); }
  catch (e) { if (e.status === 0) { me = await KV.get('me'); } } // offline start: use the cached sign-in
  const wait = 1300 - (Date.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  try { if (me) await startSession(me); else loginView(); } catch (e) { console.error(e); loginView(); }
  sp.style.opacity = 0; setTimeout(() => sp.remove(), 500);
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
})();
}
