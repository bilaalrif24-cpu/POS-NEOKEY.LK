/* POS NEOKEY UI shell: i18n, navigation, modal helpers, shared widgets */
'use strict';
const I18N = {
  en: {},
  si: { Dashboard: 'උපකරණ පුවරුව', 'POS Billing': 'බිල්පත් කිරීම', Products: 'නිෂ්පාදන', Inventory: 'තොග', Customers: 'ගනුදෙනුකරුවන්', Expenses: 'වියදම්', Reports: 'වාර්තා', Settings: 'සැකසුම්', Subscription: 'දායකත්වය', Suppliers: 'සැපයුම්කරුවන්', Purchases: 'මිලදී ගැනීම්', 'Cash Drawer': 'මුදල් පෙට්ටිය', WhatsApp: 'වට්ස්ඇප්', Staff: 'කාර්ය මණ්ඩලය', 'Audit Log': 'විගණන ලොගය', 'Admin Panel': 'පරිපාලක', 'Sign out': 'ඉවත් වන්න', CHARGE: 'ගෙවීම', 'Total sales': 'මුළු විකුණුම්' },
  ta: { Dashboard: 'டாஷ்போர்டு', 'POS Billing': 'பில்லிங்', Products: 'பொருட்கள்', Inventory: 'இருப்பு', Customers: 'வாடிக்கையாளர்கள்', Expenses: 'செலவுகள்', Reports: 'அறிக்கைகள்', Settings: 'அமைப்புகள்', Subscription: 'சந்தா', Suppliers: 'விநியோகஸ்தர்கள்', Purchases: 'கொள்முதல்', 'Cash Drawer': 'பணப் பெட்டி', WhatsApp: 'வாட்ஸ்அப்', Staff: 'ஊழியர்கள்', 'Audit Log': 'தணிக்கைப் பதிவு', 'Admin Panel': 'நிர்வாகம்', 'Sign out': 'வெளியேறு', CHARGE: 'கட்டணம்', 'Total sales': 'மொத்த விற்பனை' },
};
const T_ = (k) => (I18N[S.set.lang] || {})[k] || k;

let tab = 'dash', cart = [], selC = '', rg = '7', arm = null, af = 'all';
const ALL_R = ['owner', 'manager', 'cashier', 'accountant'], MGR = ['owner', 'manager'];
const NAV = [
  ['dash', 'Dashboard', 'dash', ALL_R], ['pos', 'POS Billing', 'pos', ['owner', 'manager', 'cashier']],
  ['prod', 'Products', 'prod', ALL_R], ['inv', 'Inventory', 'inv', ALL_R], ['cust', 'Customers', 'cust', ALL_R],
  ['exp', 'Expenses', 'exp', ['owner', 'manager', 'accountant']], ['rep', 'Reports', 'rep', ['owner', 'manager', 'accountant']],
  ['staff', 'Staff', 'staff', ['owner']], ['set', 'Settings', 'set', MGR], ['sub', 'Subscription', 'sub', ['owner']], ['adm', 'Admin Panel', 'adm', [], 'admin'],
];
const navFor = () => NAV.filter((n) => (n[4] === 'admin' ? ME && ME.user.isAdmin : ME && ME.business && n[3].includes(role())));
const go = (t) => { tab = t; render(); scrollTo(0, 0); };
const M = (h) => { $('#modal').innerHTML = h ? `<div class="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 fadein" onclick="if(event.target==this)M()"><div class="g !bg-white dark:!bg-[#0A1535] w-full sm:max-w-md max-h-[90vh] overflow-y-auto">${h}</div></div>` : ''; };
const fld = (i, l, v = '', t = 'text', extra = '') => `<label class="block text-xs mt-2">${l}<input id="${i}" class="i mt-1" type="${t}" ${t == 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(v)}" ${extra}></label>`;
const sel = (i, l, opts, v = '') => `<label class="block text-xs mt-2">${l}<select id="${i}" class="i mt-1">${opts.map(([k, t]) => `<option value="${esc(k)}" ${k == v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const err = (m) => { const e = $('#me'); if (e) e.textContent = m; };
const btns = (ok, lbl) => `<div id="me" class="text-red-500 text-sm mt-2"></div><div class="flex gap-2 mt-3"><button class="b flex-1" onclick="${ok}">${lbl}</button><button class="b2" onclick="M()">Cancel</button></div>`;
const confirmDel = (k, fn) => { if (arm == k) { arm = null; fn(); save(); render(); } else { arm = k; render(); setTimeout(() => { if (arm == k) { arm = null; render(); } }, 3000); } };
const delBtn = (k, fn) => `<button class="text-red-500 text-sm px-2" onclick="confirmDel('${k}',()=>{${fn}})" aria-label="Delete">${arm == k ? 'Sure?' : ico('trash')}</button>`;
const empty = (m) => `<div class="g text-center text-sm opacity-70 py-8">${m}</div>`;
const stat = (l, v, c = '') => `<div class="g"><div class="text-xs opacity-60">${l}</div><div class="text-lg font-bold ${c}">${v}</div></div>`;
const infoBox = (l, v, c = '') => `<div class="rounded-xl bg-black/5 dark:bg-white/5 p-3"><div class="text-xs opacity-60">${l}</div><div class="font-bold ${c}">${v}</div></div>`;
const proLock = (name) => `<div class="g text-center py-10"><div class="mx-auto mb-3 h-14 w-14 rounded-2xl bg-blue-500/15 flex items-center justify-center text-blue-500 text-2xl">${ico('lock')}</div><div class="font-bold text-lg">${name} is a PRO feature</div><p class="text-sm opacity-70 mt-1">Upgrade to POS NEOKEY PRO to unlock it. Your data stays safe.</p>${role() == 'owner' ? `<button class="b mt-4" onclick="go('sub')">${ico('sub')} See PRO plan</button>` : '<p class="text-xs opacity-60 mt-3">Ask the business owner to upgrade.</p>'}</div>`;
function refreshView() { const typing = document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName); if (!$('#modal').firstChild && !typing && ME) render(); else setStatus(); }

const V = {}; // views, filled by views.js / purchases.js / advanced.js ...

function chipText() {
  const b = ME.business; if (!b) return 'Platform admin';
  const d = (t) => Math.max(0, Math.ceil((t - Date.now()) / DAY));
  return { trial: `Free trial · ${d(b.trial_end)} days left`, pro: 'PRO', free: 'FREE plan', expired: 'Expired', suspended: 'Suspended' }[b.state] || '';
}
function render() {
  theme();
  if (!ME) return loginView();
  const st = planState();
  if (ME.business && (st == 'expired' || st == 'suspended') && !ME.user.isAdmin) return blocked(st);
  let nav = navFor(); if (!nav.some((n) => n[0] == tab)) tab = nav[0] ? nav[0][0] : 'dash';
  const cur = nav.find((n) => n[0] == tab) || nav[0];
  const bn = ME.business ? S.set.name || ME.business.name : 'POS NEOKEY';
  const lk = (n) => (n[0] == 'adm' || !ME.business ? false : false);
  $('#app').innerHTML = `<div class="md:flex min-h-screen"><aside class="hidden md:flex w-64 shrink-0 flex-col gap-1 p-4 sticky top-0 h-screen overflow-y-auto"><div class="pb-4">${brandBlock(42, 'text-lg')}<div class="nk-tag mt-2">SMART BUSINESS, SIMPLE BILLING</div></div>
${ME.business && S.set.logo ? `<div class="flex items-center gap-2 px-2 pb-3">${bizLogo(30)}<span class="text-sm font-semibold truncate">${esc(bn)}</span></div>` : ME.business ? `<div class="px-3 pb-3 text-sm font-semibold truncate opacity-90">${esc(bn)}</div>` : ''}
${nav.map((n) => `<button onclick="go('${n[0]}')" class="navb ${tab == n[0] ? 'on' : ''}">${ico(n[2])}<span>${T_(n[1])}</span></button>`).join('')}
<div class="mt-auto pt-4 text-[10px] opacity-50">POS NEOKEY v2.0</div></aside>
<main class="flex-1 min-w-0 p-4 pb-24 md:pb-6 max-w-6xl w-full mx-auto">
<div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-3"><div class="flex items-center gap-2 md:hidden">${markSVG(30)}<button class="font-extrabold text-left truncate max-w-[10rem]" ${isMgr() ? 'onclick="nameForm()"' : ''}>${esc(bn)}</button></div><div class="hidden md:block"></div>
<span class="flex flex-wrap items-center gap-2"><span id="syncb">${ME.business ? syncBadge() : ''}</span><button class="pill chip-blue" onclick="${role() == 'owner' ? "go('sub')" : ''}">${chipText()}</button><button class="b2 !py-1 !px-2" onclick="toggleTheme()" title="Light / dark" aria-label="Toggle theme">${document.documentElement.classList.contains('dark') ? '☀' : '☾'}</button><span class="opacity-60 hidden sm:inline">${esc(ME.user.name)} · ${esc(role() || 'admin')}</span><button class="b2 !py-1 !px-3" onclick="logout()" aria-label="Sign out">${ico('logout')}<span class="hidden sm:inline">${T_('Sign out')}</span></button></span></div>
<h1 class="text-xl font-bold mb-3 hidden md:block">${T_(cur[1])}${ME.business ? ` <span class="text-sm font-normal opacity-60">· ${esc(bn)}</span>` : ''}</h1>
<div class="fadein">${(V[tab] || V.dash)()}</div></main>
<nav class="md:hidden fixed bottom-0 inset-x-0 z-40 flex overflow-x-auto border-t border-black/10 bg-white/95 dark:bg-[#0A1535]/95 dark:border-white/10 backdrop-blur" style="padding-bottom:env(safe-area-inset-bottom,0px)">${nav.map((n) => `<button onclick="go('${n[0]}')" class="flex-1 min-w-[4.6rem] py-2 text-[10px] flex flex-col items-center gap-0.5 ${tab == n[0] ? 'text-royal font-bold' : 'opacity-70'}">${ico(n[2], '!w-5 !h-5')}${T_(n[1]).split(' ')[0]}</button>`).join('')}</nav></div>`;
  if (tab == 'pos') { grid(); drawCart(); }
  if (typeof afterRender === 'function') afterRender();
}
function toggleTheme() { S.set.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark'; if (ME && ME.business && isMgr()) save(); else { theme(); } render(); }
const bizLogo = (z) => (S.set.logo ? `<img src="${S.set.logo}" alt="" class="shrink-0 rounded-lg object-contain" style="width:${z}px;height:${z}px">` : '');

/* ================= sign in / register ================= */
let lmode = 'in', BGB = '<div class="fixed -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/35 blur-[120px] pointer-events-none"></div><div class="fixed -bottom-40 -right-32 h-96 w-96 rounded-full bg-cyan-500/20 blur-[120px] pointer-events-none"></div>';
function loginView() {
  stopSync(); document.documentElement.classList.add('dark'); $('#modal').innerHTML = ''; const up = lmode == 'up';
  $('#app').innerHTML = `${BGB}<div class="min-h-screen flex items-center justify-center p-4 relative"><div class="w-full max-w-md space-y-5 fadein"><div class="flex flex-col items-center gap-3 text-center">${markSVG(76)}${wordmark('text-3xl')}<div class="nk-tag">SMART BUSINESS, SIMPLE BILLING</div></div>
<form class="g !p-6 !rounded-3xl space-y-3" onsubmit="event.preventDefault();doAuth()" novalidate><div class="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1 text-sm font-semibold"><button type="button" class="rounded-lg py-2 ${!up ? 'bg-royal text-white' : 'opacity-70'}" onclick="lmode='in';loginView()">Sign in</button><button type="button" class="rounded-lg py-2 ${up ? 'bg-royal text-white' : 'opacity-70'}" onclick="lmode='up';loginView()">Start free trial</button></div>
${up ? `<input id="rb" class="i" placeholder="Business name" autocomplete="organization"><input id="rn" class="i" placeholder="Your full name" autocomplete="name"><input id="ru" class="i" placeholder="Username (optional)" autocomplete="username"><input id="re" class="i" type="email" placeholder="Email" autocomplete="email">` : `<input id="li" class="i" placeholder="Email or username" autocomplete="username" autofocus>`}
<input id="lp" class="i" type="password" placeholder="${up ? 'Password (min 8 characters, letters + numbers)' : 'Password'}" autocomplete="${up ? 'new-password' : 'current-password'}">
${up ? '' : '<label class="flex items-center gap-2 text-sm opacity-80"><input id="lr" type="checkbox" checked>Keep me signed in on this device</label>'}
<div id="le" class="text-sm text-red-400" role="alert"></div><button class="b w-full !py-3" id="lb">${up ? 'START 60-DAY FREE TRIAL' : 'SIGN IN'}</button>${up ? '<p class="text-center text-xs opacity-60">All features free for 60 days. No card needed.</p>' : '<p class="text-center text-xs opacity-60">Forgot your password? Staff: ask your business owner. Owners: contact POS NEOKEY support.</p>'}</form>
<p class="text-center text-xs opacity-50">Your business data is stored securely in the cloud and works offline.</p></div></div>`;
}
const le = (m) => { const e = $('#le'); if (e) e.textContent = m; };
async function doAuth() {
  const v = (k) => (($('#' + k) || {}).value || '').trim(), b = $('#lb'); b.disabled = true;
  try {
    let me;
    if (lmode == 'in') { if (!v('li') || !$('#lp').value) throw new Error('Enter your email/username and password'); me = await API.post('/api/auth/login', { id: v('li'), password: $('#lp').value, remember: $('#lr').checked }); }
    else me = await API.post('/api/auth/register', { business: v('rb'), name: v('rn'), username: v('ru'), email: v('re'), password: $('#lp').value });
    await startSession(me, lmode == 'up');
  } catch (e) { le(e.status === 0 ? 'Cannot reach the server. Check your internet connection.' : e.message); b.disabled = false; }
}
async function startSession(me, fresh) {
  ME = me; KV.set('me', me); stopSync(); if (typeof STAFF !== 'undefined') STAFF = null;
  if (me.business) {
    const c = await KV.get('cache:' + me.business.id);
    S = emptyS(); SYNC.q = []; SYNC.epoch = 0; SYNC.rev = 0; SYNC.hasSet = false;
    if (c && c.S) { S = { ...emptyS(), ...c.S, set: { ...D0.set, ...(c.S.set || {}) } }; SYNC.q = c.q || []; SYNC.epoch = c.epoch || 0; SYNC.rev = c.rev || 0; SYNC.hasSet = !!c.hasSet; }
    else if (fresh) S.set.name = me.business.name;
    snapshot(); SYNC.status = 'idle'; SYNC.err = ''; startSync();
  } else { S = emptyS(); }
  tab = me.business ? 'dash' : 'adm'; render();
  if (me.business) { await syncNow(); if (fresh && !S.set.name) { S.set.name = me.business.name; } if (S.set.name == D0.set.name || !S.set.name) { S.set.name = me.business.name; save(); } render(); if (typeof offerLegacy == 'function') offerLegacy(); }
}
async function logout(force) {
  if (!force && ME && ME.business && SYNC.q.length) { try { await flush(); } catch {} if (SYNC.q.length && !confirm(`${SYNC.q.length} change(s) have not synced yet (you may be offline). If you sign out now they stay saved on this device but will not reach the cloud until you sign in again. Sign out anyway?`)) return; }
  try { await API.post('/api/auth/logout'); } catch {}
  stopSync(); await KV.del('me'); ME = null; S = emptyS(); lmode = 'in'; render();
}
function blocked(st) {
  document.documentElement.classList.add('dark'); const s = st == 'suspended';
  $('#app').innerHTML = `${BGB}<div class="relative max-w-4xl mx-auto p-4 sm:p-8 space-y-5"><div class="flex items-center justify-between">${brandBlock(36, 'text-base')}<button class="b2" onclick="logout()">${T_('Sign out')}</button></div>
<div class="g !rounded-3xl text-center !p-8"><div class="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/20 text-3xl text-blue-400">${ico('lock')}</div><h1 class="text-2xl sm:text-3xl font-extrabold">${s ? 'Your business account has been suspended.' : ME.business.plan == 'pro' ? 'Your PRO subscription has expired.' : 'Your free trial has expired.'}</h1><p class="mt-2 opacity-80">${s ? 'Please contact POS NEOKEY support to reactivate it.' : 'Upgrade to POS NEOKEY PRO to continue.'}</p><p class="mt-2 text-xs opacity-60">Your data is safe and will be waiting when you upgrade.</p><button class="b2 mt-4" onclick="recheck()">I already upgraded — check again</button></div>${s ? '' : V.sub()}</div>`;
}
async function recheck() { try { ME = await API.get('/api/auth/me'); KV.set('me', ME); render(); toast('Status updated'); } catch (e) { toast(e.message, true); } }

/* ================= subscription ================= */
const FEAT_FREE = ['Basic billing (POS, invoices, print & PDF)', 'Basic inventory & products', 'Basic customer management', 'Basic sales reports', 'Cloud storage on 1 device'];
const FEAT_PRO = ['REMOVE APP BRANDING — white-label invoices', 'Custom business logo, footer & premium invoice templates', 'Advanced analytics & reports, export everything', 'Cloud backup & one-click restore', 'Multi-device synchronization', 'WhatsApp business tools & community', 'Advanced inventory: suppliers, purchases, returns, expiry alerts', 'Employee management, roles & multiple cashiers', 'Multiple branches & multi-business', 'Customer loyalty points & discount coupons', 'Audit logs, cash drawer & daily closing', 'Priority support & premium dashboard themes'];
const planCard = (n, pr, feat, cur, acc, btn) => `<div class="g relative ${acc ? '!border-blue-500' : ''}">${cur ? '<span class="absolute right-3 top-3 text-[10px] font-bold uppercase bg-royal text-white rounded-full px-2 py-0.5">Your plan</span>' : ''}<div class="text-lg font-extrabold">${acc ? ico('sub') + ' ' : ''}${n}</div><div class="text-sm opacity-60">${pr}</div><ul class="my-3 space-y-1.5 text-sm">${feat.map((x) => `<li class="flex gap-2"><span class="text-emerald-500">${ico('check')}</span><span>${x}</span></li>`).join('')}</ul>${btn || ''}</div>`;
let UPREQ = [];
V.sub = () => {
  const b = ME.business, st = b.state, left = st == 'trial' ? Math.max(0, Math.ceil((b.trial_end - Date.now()) / DAY)) : st == 'pro' && b.pro_until ? Math.max(0, Math.ceil((b.pro_until - Date.now()) / DAY)) : null, pend = UPREQ.some((r) => r.status == 'pending');
  if (!V.sub.loaded) { V.sub.loaded = 1; API.get('/api/upgrade').then((r) => { UPREQ = r.requests; if (tab == 'sub' || planState() == 'expired') render(); }).catch(() => {}); }
  const pf = ME.platform || {};
  return `<div class="space-y-4"><div class="g"><div class="font-bold text-lg mb-3">Subscription status</div><div class="grid grid-cols-2 lg:grid-cols-3 gap-3">${infoBox('Current plan', b.plan == 'pro' ? 'PRO' : 'FREE', 'text-blue-500')}${infoBox('Status', { trial: 'Active — free trial (all features)', pro: 'Active — PRO', free: 'FREE plan (basic features)', expired: 'Expired', suspended: 'Suspended' }[st], st == 'expired' || st == 'suspended' ? 'text-red-500' : 'text-emerald-500')}${infoBox('Remaining', st == 'pro' && left === null ? 'No expiry' : left === null ? '—' : left + ' days')}${infoBox('Trial ends', dt(b.trial_end))}${infoBox('PRO until', b.plan == 'pro' ? (b.pro_until ? dt(b.pro_until) : 'No expiry') : '—')}${infoBox('Devices', feat('multiDevice') ? 'Multi-device' : '1 device')}</div>${st == 'trial' ? `<div class="mt-3"><div class="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"><div class="h-full bg-gradient-to-r from-blue-600 to-cyan-400" style="width:${Math.min(100, ((60 - left) / 60) * 100)}%"></div></div><div class="text-xs opacity-60 mt-1">${left} days left — every feature is unlocked during the trial.</div></div>` : ''}${role() == 'owner' ? '<button class="b2 mt-3" onclick="recheck()">Restore / refresh subscription</button>' : ''}</div>
${(pf.announcements || []).length ? `<div class="g"><div class="font-semibold mb-2">${ico('bell')} News</div>${pf.announcements.map((a) => `<div class="text-sm py-1"><b>${esc(a.title)}</b><div class="opacity-70">${esc(a.body)}</div></div>`).join('')}</div>` : ''}
<div class="grid md:grid-cols-2 gap-3">${planCard('FREE', 'After your 60-day trial', FEAT_FREE, b.plan == 'free')}${planCard('PRO', pf.pro_price || 'Contact us for pricing', FEAT_PRO, b.plan == 'pro', 1, st == 'pro' ? '<div class="text-center text-sm font-semibold text-emerald-500">You are on PRO</div>' : role() != 'owner' ? '<div class="text-xs opacity-60">Ask the business owner to upgrade.</div>' : pend ? '<div class="text-center text-sm font-semibold text-amber-500">Upgrade request pending approval</div>' : `<button class="b w-full !py-3" onclick="upForm()">${ico('sub')} Upgrade to PRO</button>`)}</div>
${UPREQ.length ? `<div class="g"><div class="font-semibold mb-2">Upgrade requests</div>${UPREQ.slice(0, 5).map((r) => `<div class="flex justify-between text-sm py-1"><span>${dt(r.created_at)} · ref ${esc(r.ref)}</span><b class="capitalize ${r.status == 'approved' ? 'text-emerald-500' : r.status == 'rejected' ? 'text-red-500' : 'text-amber-500'}">${r.status}</b></div>`).join('')}</div>` : ''}</div>`;
};
function upForm() { M(`<h3 class="font-bold text-lg">Upgrade to PRO</h3><p class="text-sm opacity-70 mt-1">PRO is activated only after your payment is verified by POS NEOKEY. Pay, then enter your payment reference.${ME.platform.pro_note ? '<br><br>' + esc(ME.platform.pro_note) : ''}</p>${fld('rf', 'Payment reference (slip / receipt no.)')}${btns('subReq()', 'Submit upgrade request')}`); }
async function subReq() {
  const ref = $('#rf').value.trim(); try { await API.post('/api/upgrade', { ref }); UPREQ = (await API.get('/api/upgrade')).requests; } catch (e) { return err(e.message); }
  const wa = (ME.platform.support_wa || '').replace(/\D/g, '');
  M(`<h3 class="font-bold text-lg text-emerald-500">Request sent</h3><p class="text-sm mt-2">An administrator will verify your payment and activate PRO. ${wa ? 'Send your slip on WhatsApp to speed it up.' : ''}</p>${wa ? `<a class="b mt-3 w-full" target="_blank" rel="noreferrer" href="https://wa.me/${wa}?text=${encodeURIComponent('Hello POS NEOKEY, I want to upgrade ' + ME.business.name + ' to PRO. Payment reference: ' + ref)}">Send payment slip on WhatsApp</a>` : ''}<button class="b2 w-full mt-2" onclick="M();render()">Close</button>`);
}

/* ================= platform admin panel ================= */
let ADM = null, admTab = 'biz';
async function admLoad() { try { ADM = await API.get('/api/admin/overview'); render(); } catch (e) { toast(e.message, true); } }
V.adm = () => {
  if (!ADM) { admLoad(); return '<div class="g text-center py-10 opacity-70">Loading…</div>'; }
  const A = ADM, pr = A.requests.filter((r) => r.status == 'pending'), us = A.businesses.filter((x) => af == 'all' || x.state == af);
  const tabs = [['biz', 'Businesses'], ['set', 'Platform settings'], ['news', 'Announcements'], ['log', 'Activity']];
  const chip = (s) => `<span class="rounded-full px-3 py-1 text-xs font-bold uppercase h-fit ${{ trial: 'bg-sky-500/15 text-sky-500', pro: 'bg-blue-500/20 text-blue-400', free: 'bg-slate-500/20 text-slate-400', expired: 'bg-red-500/15 text-red-500', suspended: 'bg-amber-500/15 text-amber-500' }[s]}">${s == 'trial' ? 'Free trial' : s}</span>`;
  return `<div class="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-3">${[['Businesses', A.counts.businesses], ['Trial', A.counts.trial], ['PRO', A.counts.pro], ['FREE', A.counts.free], ['Expired', A.counts.expired], ['Suspended', A.counts.suspended]].map(([l, v]) => stat(l, v)).join('')}</div>
<div class="flex flex-wrap gap-2 mb-3">${tabs.map(([k, l]) => `<button class="${admTab == k ? 'b' : 'b2'}" onclick="admTab='${k}';${k == 'log' ? 'admLog()' : 'render()'}">${l}</button>`).join('')}<button class="b2 ml-auto" onclick="admLoad()">${ico('sync')} Refresh</button></div>
${admTab == 'set' ? admSettings() : admTab == 'news' ? admNews() : admTab == 'log' ? admLogView() : `${pr.length ? `<div class="g mb-3 !border-amber-500/50"><div class="font-semibold mb-2">Upgrade requests awaiting approval (${pr.length})</div>${pr.map((r) => `<div class="flex flex-wrap items-center gap-2 py-1.5 text-sm"><div class="flex-1 min-w-0"><b>${esc(r.bname)}</b> <span class="opacity-60">${esc(r.email)} · ref ${esc(r.ref || '—')} · ${dt(r.created_at)}</span></div><button class="b !py-1" onclick="admReq('${r.id}',1)">Approve</button><button class="b2 !py-1" onclick="admReq('${r.id}',0)">Reject</button></div>`).join('')}</div>` : ''}
<div class="flex flex-wrap gap-2 mb-3">${['all', 'trial', 'pro', 'free', 'expired', 'suspended'].map((k) => `<button class="${af == k ? 'b' : 'b2'} capitalize" onclick="af='${k}';render()">${k}</button>`).join('')}</div>
${us.map((u) => { const left = u.state == 'trial' ? Math.max(0, Math.ceil((u.trial_end - A.now) / DAY)) : '—'; return `<div class="g mb-2 space-y-2"><div class="flex flex-wrap justify-between gap-2"><div class="min-w-0"><div class="font-bold truncate">${esc(u.name)}</div><div class="text-xs opacity-60 truncate">${esc(u.owner_name)} · ${esc(u.owner_email)} · ${u.recs} records</div></div>${chip(u.state)}</div>
<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm"><div><div class="text-xs opacity-60">Registered</div>${dt(u.created_at)}</div><div><div class="text-xs opacity-60">Plan</div>${u.plan.toUpperCase()}</div><div><div class="text-xs opacity-60">Trial ends</div>${dt(u.trial_end)}</div><div><div class="text-xs opacity-60">${u.plan == 'pro' ? 'PRO until' : 'Days left'}</div>${u.plan == 'pro' ? (u.pro_until ? dt(u.pro_until) : 'No expiry') : left}</div></div>
<div class="flex flex-wrap gap-2">${u.plan == 'free' ? `<button class="b !py-1" onclick="admPro('${u.id}')">Activate PRO</button>` : `<button class="b2 !py-1" onclick="admAct('${u.id}','free')">Set back to FREE</button>`}<button class="b2 !py-1" onclick="admExt('${u.id}')">Extend trial</button><button class="b2 !py-1" onclick="admDates('${u.id}')">Change dates</button>${u.status == 'active' ? `<button class="b2 !py-1 text-red-500" onclick="admAct('${u.id}','suspend')">Suspend</button>` : `<button class="b !py-1" onclick="admAct('${u.id}','activate')">Reactivate</button>`}</div></div>`; }).join('') || empty('No businesses match.')}`}`;
};
const lcl = (t) => { if (!t) return ''; const x = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`; };
async function admDo(path, body, msg) { try { await API.post(path, body); M(); await admLoad(); toast(msg || 'Done'); } catch (e) { err(e.message); toast(e.message, true); } }
const admAct = (id, action) => admDo('/api/admin/business/' + id, { action });
const admReq = (id, ok) => admDo('/api/admin/request/' + id, { decision: ok ? 'approve' : 'reject', days: ok ? +prompt('PRO days (leave 0 for no expiry)', '30') || 0 : 0 });
const bz = (id) => ADM.businesses.find((x) => x.id == id);
const admPro = (id) => M(`<h3 class="font-bold text-lg">Activate PRO — ${esc(bz(id).name)}</h3>${fld('pdays', 'PRO days (leave empty for no expiry)', '', 'number')}${btns(`admDo('/api/admin/business/${id}',{action:'pro',days:+$('#pdays').value||0},'PRO activated')`, 'Activate')}`);
const admExt = (id) => M(`<h3 class="font-bold text-lg">Extend trial — ${esc(bz(id).name)}</h3>${fld('xd', 'Days to add', '30', 'number')}${btns(`admDo('/api/admin/business/${id}',{action:'extend',days:+$('#xd').value||0},'Trial extended')`, 'Extend')}`);
const admDates = (id) => { const u = bz(id); M(`<h3 class="font-bold text-lg">Change dates — ${esc(u.name)}</h3>${fld('d1', 'Trial expiry', lcl(u.trial_end), 'datetime-local')}${fld('d2', 'PRO expiry (empty = no expiry)', lcl(u.pro_until), 'datetime-local')}${btns(`admDo('/api/admin/business/${id}',{action:'dates',trial_end:$('#d1').value?+new Date($('#d1').value):0,pro_until:$('#d2').value?+new Date($('#d2').value):0},'Dates updated')`, 'Save')}`); };
const admSettings = () => { const s = ADM.settings || {}; return `<div class="g max-w-xl">${fld('as1', 'NEOKEY BUSINESS COMMUNITY — WhatsApp invitation link', s.community_link || '')}${fld('as2', 'Support WhatsApp number (with country code)', s.support_wa || '')}${fld('as3', 'PRO price text (shown on the upgrade page)', s.pro_price || '')}${fld('as4', 'Payment instructions (shown in the upgrade form)', s.pro_note || '')}<div id="me" class="text-red-500 text-sm mt-2"></div><button class="b mt-3" onclick="admDo('/api/admin/settings',{community_link:$('#as1').value,support_wa:$('#as2').value,pro_price:$('#as3').value,pro_note:$('#as4').value},'Settings saved')">Save settings</button></div>`; };
const admNews = () => `<div class="g max-w-xl mb-3">${fld('an1', 'Title')}<label class="block text-xs mt-2">Message<textarea id="an2" class="i mt-1" rows="3"></textarea></label><div id="me" class="text-red-500 text-sm mt-2"></div><button class="b mt-3" onclick="admDo('/api/admin/announcements',{title:$('#an1').value,body:$('#an2').value},'Announcement published')">Publish</button></div>${ADM.announcements.map((a) => `<div class="g mb-2 flex gap-2"><div class="flex-1"><b>${esc(a.title)}</b><div class="text-sm opacity-70">${esc(a.body)}</div><div class="text-xs opacity-50">${dt(a.created_at)}</div></div><button class="text-red-500 px-2" onclick="admDo('/api/admin/announcements',{delete:'${a.id}'},'Removed')">${ico('trash')}</button></div>`).join('') || empty('No announcements.')}`;
let ADLOG = null; async function admLog() { try { ADLOG = (await API.get('/api/admin/activity')).log; } catch (e) { toast(e.message, true); } render(); }
const admLogView = () => ADLOG ? `<div class="g"><div class="font-semibold mb-2">Platform activity (latest 300)</div><div class="text-xs space-y-1 max-h-[60vh] overflow-y-auto">${ADLOG.map((l) => `<div class="flex gap-2 border-b border-black/5 dark:border-white/5 py-1"><span class="opacity-50 w-36 shrink-0">${new Date(l.at).toLocaleString('en-LK')}</span><b class="w-40 shrink-0 truncate">${esc(l.action)}</b><span class="truncate">${esc(l.actor || '')} ${esc(l.detail || '')}</span></div>`).join('')}</div></div>` : '<div class="g text-center py-8 opacity-70">Loading…</div>';
