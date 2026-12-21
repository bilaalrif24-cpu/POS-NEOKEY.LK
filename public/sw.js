/* POS NEOKEY service worker: the app shell works offline (network first, cache fallback). API calls are never cached. */
const C = 'neokey-v2.0.0';
const SHELL = ['/', '/index.html', '/css/tailwind.css', '/css/neokey.css', '/js/brand.js', '/js/core.js', '/js/ui.js', '/js/views.js', '/js/invoice.js', '/js/settings.js', '/js/staff.js', '/js/app.js', '/vendor/jspdf.umd.min.js', '/manifest.webmanifest', '/assets/icon-192.png', '/assets/favicon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request).then((h) => h || (e.request.mode === 'navigate' ? caches.match('/index.html') : undefined))));
});
