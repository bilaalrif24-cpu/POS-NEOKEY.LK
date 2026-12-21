import { JSDOM } from 'jsdom';
import { indexedDB as fidb, IDBKeyRange } from 'fake-indexeddb';
import { check, section, summary, uniq, Client, BASE } from './lib.mjs';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const PW = 'Str0ngPass9', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000, step = 60) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = fn(); if (v) return v; } catch {} await sleep(step); } return null; };

async function openApp({ legacy, offlineAt } = {}) {
  const jar = { c: '' }, net = { up: true };
  const dom = await JSDOM.fromURL(BASE + '/', { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, beforeParse(w) {
    w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} }); w.indexedDB = fidb; w.IDBKeyRange = IDBKeyRange; w.scrollTo = () => {};
    if (legacy) w.localStorage.setItem('bhpos1', JSON.stringify(legacy));
    w.fetch = async (u, o = {}) => { if (!net.up) throw new TypeError('network down'); const h = { ...(o.headers || {}) }; if (jar.c) h.cookie = jar.c; const r = await fetch(new URL(u, BASE), { ...o, headers: h, signal: undefined }); const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; jar.c = v.endsWith('=') ? '' : v; } return r; };
    w.addEventListener('error', (e) => console.log('   [page error]', e.message));
  } });
  const w = dom.window; w.net = net; w.jar = jar;
  await until(() => w.document.querySelector('#li') || w.document.querySelector('#syncb'), 10000);
  return w;
}
const $ = (w, s) => w.document.querySelector(s), ev = (w, code) => w.eval(code);
const fill = (w, id, v) => { $(w, '#' + id).value = v; };
async function register(w, tag) {
  ev(w, "lmode='up';loginView()"); fill(w, 'rb', 'Bilal Graphics ' + tag); fill(w, 'rn', 'Bilal ' + tag); fill(w, 're', `ui_${tag}@test.lk`); fill(w, 'lp', PW); ev(w, 'doAuth()');
  return until(() => $(w, '#syncb'), 8000);
}
const synced = (w, ms = 8000) => until(() => !w.eval('SYNC.q.length') && !w.eval('SYNC.pushing') && /Saved to cloud/.test($(w, '#syncb')?.textContent || ''), ms);

section('UI 1. Login screen & branding');
let w = await openApp();
const txt = w.document.body.textContent;
check('login screen shows POS NEOKEY brand + tagline', /NEOKEY/.test(txt) && /SMART BUSINESS, SIMPLE BILLING/.test(txt));
check('no old BH POS STUDIO branding anywhere in the app', !/BH POS STUDIO|BH GRAPHICS/i.test(w.document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '')));
check('no demo/hardcoded credentials shown', !/Demo@12345|Admin@123/.test(txt));
check('title is POS NEOKEY', /POS NEOKEY/.test(w.document.title));
check('favicon link points to NEOKEY icon', !!w.document.querySelector('link[rel=icon][href*="favicon"]'));
check('wrong password shows an error (no crash)', await (async () => { ev(w, "lmode='in';loginView()"); fill(w, 'li', 'nobody@test.lk'); fill(w, 'lp', 'wrongpass99'); ev(w, 'doAuth()'); return until(() => /Invalid/.test($(w, '#le')?.textContent || ''), 4000); })());

section('UI 2. Register + first sale + invoice number');
const tag = uniq(); check('registration opens the app', !!(await register(w, tag)));
check('dashboard visible with trial chip', /Free trial/.test(w.document.body.textContent) && /Dashboard/.test(w.document.body.textContent));
check('business name taken from registration', ev(w, 'S.set.name') === 'Bilal Graphics ' + tag);
// product + customer through the real forms
ev(w, "prodForm('')"); fill(w, 'pn', 'Premium Logo Design'); fill(w, 'pbuy', '1000'); fill(w, 'psell', '5000'); fill(w, 'pst', '10'); ev(w, "saveProd('')");
ev(w, "prodForm('')"); fill(w, 'pn', 'සිංහල නම'); fill(w, 'psell', '300'); fill(w, 'pst', '5'); ev(w, "saveProd('')");
ev(w, "custForm('')"); fill(w, 'cn', 'Bilaal Ahmed'); fill(w, 'cp', '077 000 0000'); ev(w, "saveCust('',0)");
check('product + Sinhala-named product + customer saved', ev(w, 'S.p.length') === 2 && ev(w, 'S.c.length') === 1);
ev(w, "go('pos')"); const pid = ev(w, 'S.p[0].id'); ev(w, `add('${pid}')`); ev(w, `add('${pid}')`); ev(w, `add('${ev(w, 'S.p[1].id')}')`);
fill(w, 'dv', '500'); ev(w, 'drawTot()'); const tot = ev(w, 'T()');
check('billing maths unchanged: 2×5000+300=10300, discount 500, total 9800', tot.sub === 10300 && tot.dis === 500 && tot.tot === 9800);
fill(w, 'cu', ev(w, 'S.c[0].id')); ev(w, "selC=S.c[0].id"); await ev(w, 'charge()');
const sale = await until(() => ev(w, 'S.s[0]'), 4000); if (!sale) console.log('   DEBUG toast=', $(w, '#toast').textContent, '| cart', ev(w, 'cart.length'), '| sales', ev(w, 'S.s.length'), '| charging', ev(w, 'charging'), '| tot', JSON.stringify(ev(w, 'T()')));
check('sale created with official invoice number INV-00001', sale && sale.no === 'INV-00001', sale && sale.no);
check('stock reduced (10→8) and movement recorded', ev(w, 'S.p[0].st') === 8 && ev(w, 'S.m.length') >= 3);
check('invoice window shows Print / PDF / WhatsApp', /Print/.test($(w, '#modal').textContent) && /PDF/.test($(w, '#modal').textContent) && /WhatsApp/.test($(w, '#modal').textContent));
check('cloud sync completes ("Saved to cloud")', !!(await synced(w)));

section('UI 3. PDF + Print preserved');
const files = []; w.URL.createObjectURL = (b) => { files.push(b); return 'blob:x'; }; w.URL.revokeObjectURL = () => {}; w.HTMLAnchorElement.prototype.click = function () { files[files.length - 1].name = this.download; };
await ev(w, `pdf('${sale.id}')`); await until(() => files.length, 8000);
check('PDF generated and named by invoice number', files.length && files[0].name === 'INV-00001.pdf' && files[0].size > 8000, files[0] && files[0].name + ' ' + files[0].size);
if (files[0]) { fs.writeFileSync('/tmp/ui-inv.pdf', Buffer.from(await files[0].arrayBuffer())); try { execSync('pdftotext /tmp/ui-inv.pdf /tmp/ui-inv.txt'); const t = fs.readFileSync('/tmp/ui-inv.txt', 'utf8'); check('PDF text contains invoice no., customer, totals, "Authorized & Verified"', /INV-00001/.test(t) && /Bilaal Ahmed/.test(t) && /9,800\.00/.test(t) && /Authorized/.test(t), t.slice(0, 200)); check('PDF shows the registered business name (settings reached the cloud)', /Bilal Graphics/.test(fs.readFileSync('/tmp/ui-inv.txt','utf8')));
  check('PDF footer is NEOKEY (not BH GRAPHICS)', /Generated by POS NEOKEY/.test(t) && !/BH GRAPHICS/.test(t)); } catch (e) { check('pdftotext available', false, String(e)); } }
let printed = ''; const origCE = w.document.createElement.bind(w.document);
await ev(w, `prt('${sale.id}')`); const fr = w.document.querySelector('iframe'); printed = fr ? fr.contentDocument.body.innerHTML : '';
check('Print builds the 80 mm receipt (items, totals, footer)', /Premium Logo Design/.test(printed) && /9,800\.00/.test(printed) && /POS NEOKEY/.test(printed) && /width:290px/.test(fr.contentDocument.body.outerHTML));
check('Print never touches the invoice data', ev(w, 'S.s.length') === 1);

section('UI 4. Offline sale, then sync');
w.net.up = false; ev(w, "go('pos')"); ev(w, `add('${pid}')`); await ev(w, 'charge()'); await until(() => ev(w, 'S.s.length') === 2, 6000);
const off = ev(w, 'S.s[1]'); check('offline sale gets a provisional OFL- number and works', off && /^OFL-/.test(off.no), off && off.no);
await ev(w, 'syncNow()'); check('offline status shown with waiting changes', /Offline/.test($(w, '#syncb').textContent) && ev(w, 'SYNC.q.length') > 0);
w.net.up = true; await ev(w, 'syncNow()'); await until(() => /INV-/.test(ev(w, 'S.s[1].no')), 8000);
check('after reconnect the offline invoice is renumbered INV-00002', ev(w, 'S.s[1].no') === 'INV-00002', ev(w, 'S.s[1].no'));
check('queue empties after sync', !!(await synced(w)));

section('UI 5. Second device sees the same data (multi-device sync)');
const w2 = await openApp(); ev(w2, "lmode='in';loginView()"); fill(w2, 'li', `ui_${tag}@test.lk`); fill(w2, 'lp', PW); ev(w2, 'doAuth()'); await until(() => $(w2, '#syncb'), 8000); await until(() => ev(w2, 'S.s.length') === 2, 8000);
check('device 2 got the business name from the cloud', ev(w2, 'S.set.name') === 'Bilal Graphics ' + tag, ev(w2, 'S.set.name'));
check('device 2 loaded 2 products, 2 invoices, stock 7', ev(w2, 'S.p.length') === 2 && ev(w2, 'S.s.length') === 2 && ev(w2, 'S.p.find(p=>p.name=="Premium Logo Design").st') === 7);
ev(w2, "go('pos')"); ev(w2, `add('${pid}')`); await ev(w2, 'charge()'); await synced(w2);
await ev(w, 'syncNow()'); await until(() => ev(w, 'S.s.length') === 3, 8000);
check('a sale on device 2 appears on device 1 with stock 6', ev(w, 'S.s.length') === 3 && ev(w, 'S.p.find(p=>p.name=="Premium Logo Design").st') === 6);
check('invoice numbers never collide across devices', new Set(ev(w, 'S.s.map(x=>x.no)')).size === 3);

section('UI 6. Migration of existing BH POS STUDIO data');
const legacy = { set: { name: 'BH GRAPHICS', addr: 'Kattankudy', phone: '0777696439', tax: 0, foot: 'Thank you for your business!', theme: 'system', wa: '+94 78 789 9945', logo: '' }, p: [{ id: 'lp1', name: 'Business Card Design', bc: '', cat: 'Print', buy: 10, sell: 30, st: 500, low: 50 }], c: [{ id: 'lc1', name: 'Old Customer', phone: '0771234567', bal: 250 }], s: [{ id: 'ls1', no: 'INV-00014', t: '2026-11-01T10:00:00.000Z', cid: 'lc1', items: [{ pid: 'lp1', name: 'Business Card Design', price: 30, cost: 10, q: 100 }], sub: 3000, disc: 0, tax: 0, total: 3000, paid: 2750, bal: 250, m: 'cash', net: 3000, cost: 1000 }], e: [{ id: 'le1', cat: 'Rent', desc: '', a: 1000, d: '2026-11-02' }], m: [{ t: '2026-11-01T10:00:00.000Z', pid: 'lp1', name: 'Business Card Design', k: 'sale', q: -100, note: 'INV-00014' }], n: 14 };
const w3 = await openApp({ legacy }); const t3 = uniq(); await register(w3, t3); await until(() => w3.document.querySelector('#legacy button'), 5000);
check('banner offers to import the old data', /BH POS STUDIO data/.test($(w3, '#legacy').textContent));
await ev(w3, 'importLegacy()'); await until(() => ev(w3, 'S.s.length') === 1, 10000); await synced(w3);
check('products, customers, invoices, expenses and movements imported', ev(w3, 'S.p.length') === 1 && ev(w3, 'S.c[0].bal') === 250 && ev(w3, 'S.s[0].no') === 'INV-00014' && ev(w3, 'S.e.length') === 1 && ev(w3, 'S.m.length') === 1);
check('business settings imported (BH GRAPHICS name & contact)', ev(w3, 'S.set.name') === 'BH GRAPHICS' && ev(w3, 'S.set.phone') === '0777696439');
check('original browser data left untouched', !!w3.localStorage.getItem('bhpos1'));
ev(w3, "go('pos')"); ev(w3, "add('lp1')"); await ev(w3, 'charge()'); await until(() => ev(w3, 'S.s.length') === 2, 6000);
check('numbering continues after the imported invoices (INV-00015)', ev(w3, 'S.s[1].no') === 'INV-00015', ev(w3, 'S.s[1].no'));
check('banner does not return after import', (() => { ev(w3, "go('dash')"); return !/BH POS STUDIO data/.test($(w3, '#legacy')?.textContent || ''); })());

section('UI 7. Roles in the interface & admin panel');
const owner = new Client(); await owner.post('/api/auth/login', { id: `ui_${t3}@test.lk`, password: PW }); // trial => staff allowed
await owner.post('/api/staff', { name: 'Cashier One', username: 'cash' + t3, role: 'cashier', password: PW });
const w4 = await openApp(); ev(w4, "lmode='in';loginView()"); fill(w4, 'li', 'cash' + t3); fill(w4, 'lp', PW); ev(w4, 'doAuth()'); await until(() => $(w4, '#syncb'), 8000);
const nav = ev(w4, 'navFor().map(n=>n[0])'); check('cashier menu has no Settings / Expenses / Reports / Subscription', !nav.includes('set') && !nav.includes('exp') && !nav.includes('rep') && !nav.includes('sub') && nav.includes('pos'), nav.join(','));
check('cashier cannot see Add product button', !/Add product/.test((ev(w4, "go('prod')"), $(w4, '#app').textContent)));
// owner creates accounts through the real Staff page
const w6 = await openApp(); ev(w6, "lmode='in';loginView()"); fill(w6, 'li', `ui_${t3}@test.lk`); fill(w6, 'lp', PW); ev(w6, 'doAuth()'); await until(() => $(w6, '#syncb'), 8000);
ev(w6, "go('staff')"); await until(() => /Create account/.test($(w6, '#app').textContent) && ev(w6, 'STAFF') !== null, 6000);
check('PRO/trial owner sees the Staff & Accounts page', /Accounts for/.test($(w6, '#app').textContent) && /What each role can do/.test($(w6, '#app').textContent));
for (const [n, u, r] of [['Manager Mala', 'mala' + t3, 'manager'], ['Cashier Ravi', 'ravi' + t3, 'cashier'], ['Accountant Anu', 'anu' + t3, 'accountant'], ['Cashier Siva', 'siva' + t3, 'cashier']]) { ev(w6, 'staffForm()'); fill(w6, 'sn1', n); fill(w6, 'su1', u); fill(w6, 'sp1', PW); fill(w6, 'sr1', r); await ev(w6, 'staffSave()'); await until(() => ev(w6, 'STAFF') !== null && ev(w6, 'STAFF').some((x) => x.username === u), 5000); }
check('owner created 4 more accounts from the UI (many accounts)', ev(w6, 'STAFF.length') >= 6, ev(w6, 'STAFF.length'));
check('new accounts can sign in with their roles', await (async () => { const c = new Client(); const r = await c.post('/api/auth/login', { id: 'anu' + t3, password: PW }); return r.status === 200 && r.body.role === 'accountant'; })());
await ev(w6, `staffUpd('${ev(w6, "STAFF.find(x=>x.username=='siva'+'" + t3 + "').id")}')`).catch(() => {});
const w7 = await openApp(); ev(w7, "lmode='in';loginView()"); fill(w7, 'li', 'mala' + t3); fill(w7, 'lp', PW); ev(w7, 'doAuth()'); await until(() => $(w7, '#syncb'), 8000);
check('a manager does not get the Staff menu', !ev(w7, 'navFor().map(n=>n[0])').includes('staff'));
const adm = new Client(); await adm.post('/api/auth/bootstrap-admin', { token: 'testtoken', email: 'root@neokey.lk', name: 'Root', password: PW });
const w5 = await openApp(); ev(w5, "lmode='in';loginView()"); fill(w5, 'li', 'root@neokey.lk'); fill(w5, 'lp', PW); ev(w5, 'doAuth()'); await until(() => /Admin Panel/.test(w5.document.body.textContent), 8000); await until(() => /Businesses/.test(w5.document.body.textContent) && ev(w5, 'ADM'), 8000);
check('platform admin sees the Admin Panel with businesses', /Activate PRO|Businesses/.test(w5.document.body.textContent) && ev(w5, 'ADM.businesses.length') >= 2);
check('regular owner never sees the Admin Panel', !ev(w, 'navFor().map(n=>n[0])').includes('adm'));

section('UI 8. Sign out');
await ev(w, 'logout()'); await until(() => $(w, '#li'), 4000); check('sign out returns to the login screen and clears data', !!$(w, '#li') && ev(w, 'S.p.length') === 0 && ev(w, 'ME') === null);
summary(); process.exit(0);
