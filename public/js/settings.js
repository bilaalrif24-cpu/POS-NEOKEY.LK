/* POS NEOKEY settings, backup/restore, security, PRO branding and migration from BH POS STUDIO */
'use strict';
const sf = (i, l, v, t) => fld(i, l, v ?? '', t);
V.set = () => {
  const s = S.set, pro = feat('whiteLabel'), tplOk = feat('invoiceTemplates');
  return `<div class="g max-w-2xl"><div class="font-semibold mb-1">Business profile</div><div class="grid sm:grid-cols-2 gap-x-3">${sf('sn', 'Business name', s.name)}${sf('sa', 'Address', s.addr)}${sf('sp', 'Phone', s.phone)}${sf('sw', 'WhatsApp number (shown on receipts)', s.wa)}${sf('se', 'Email', s.email)}${sf('sweb', 'Website', s.web)}${sf('st', 'Tax % (0 for none)', s.tax, 'number')}${sel('scur', 'Currency', [['LKR', 'LKR — Sri Lankan Rupee'], ['USD', 'USD'], ['EUR', 'EUR'], ['GBP', 'GBP'], ['INR', 'INR'], ['AED', 'AED'], ['SGD', 'SGD'], ['AUD', 'AUD']], s.cur || 'LKR')}</div>${sf('sf', 'Receipt footer', s.foot)}
<div class="grid sm:grid-cols-2 gap-x-3">${sel('spap', 'Receipt printer paper', [['80', 'Thermal 80 mm (default)'], ['58', 'Thermal 58 mm']], s.paper || '80')}${sf('stgt', 'Monthly sales target (0 = off)', s.tgt || 0, 'number')}</div>
<button class="b mt-3" onclick="saveSet()">Save settings</button></div>
<div class="g max-w-2xl mt-3"><div class="font-semibold mb-2">Business logo</div><div class="flex items-center gap-3">${S.set.logo ? bizLogo(64) : '<div class="h-16 w-16 rounded-lg bg-black/5 dark:bg-white/10 flex items-center justify-center text-xs opacity-60">No logo</div>'}<label class="b2 cursor-pointer">Choose logo<input type="file" accept="image/*" hidden onchange="setLogo(this)"></label>${S.set.logo ? `<button class="text-red-500 text-sm" onclick="S.set.logo='';save();render()">Remove</button>` : ''}</div><p class="text-xs opacity-60 mt-2">Shown on receipts, invoices and the header. POS NEOKEY stays as the software brand.</p></div>
<div class="g max-w-2xl mt-3"><div class="font-semibold mb-2">Theme & language</div><div class="flex gap-2">${['system', 'light', 'dark'].map((t) => `<button class="${s.theme == t ? 'b' : 'b2'} flex-1 capitalize" onclick="S.set.theme='${t}';save();render()">${t}</button>`).join('')}</div><div class="flex gap-2 mt-2">${[['en', 'English'], ['si', 'සිංහල'], ['ta', 'தமிழ்']].map(([k, l]) => `<button class="${(s.lang || 'en') == k ? 'b' : 'b2'} flex-1" onclick="S.set.lang='${k}';save();render()">${l}</button>`).join('')}</div><p class="text-xs opacity-60 mt-2">Menus and main buttons are translated. Invoices support Sinhala and Tamil product names.</p></div>
<div class="g max-w-2xl mt-3 ${pro ? '' : 'opacity-90'}"><div class="font-semibold mb-1">${ico('sub')} Invoice branding <span class="pill chip-blue">PRO</span></div>${pro ? `<label class="flex items-center gap-2 text-sm mt-2"><input type="checkbox" ${s.wl ? 'checked' : ''} onchange="S.set.wl=this.checked;save();render()"> <b>Remove POS NEOKEY branding</b> from invoices, PDFs and receipts (white-label)</label>${s.wl ? sf('sftx', 'Custom invoice footer text (replaces the NEOKEY line)', s.ftx) : ''}${sel('stpl', 'Invoice colour template', [['blue', 'Royal blue (default)'], ['teal', 'Teal'], ['crimson', 'Crimson'], ['graphite', 'Graphite']], s.tpl || 'blue')}${sf('sacc', 'Custom accent colour (optional, e.g. #0B7A75)', s.acc)}<button class="b mt-3" onclick="saveBrand()">Save invoice branding</button><p class="text-xs opacity-60 mt-2">The application itself keeps the POS NEOKEY brand.</p>` : `<p class="text-sm opacity-70 mt-1">White-label invoices, custom footer and premium templates are included in PRO.</p>${role() == 'owner' ? `<button class="b mt-3" onclick="go('sub')">See PRO plan</button>` : ''}`}</div>
<div class="g max-w-2xl mt-3"><div class="font-semibold mb-1">${ico('cloud')} Backup & restore</div><p class="text-xs opacity-70 mb-2">Your data is stored securely in the cloud and cached on this device. A backup file is an extra safety copy you keep yourself.</p><div class="flex flex-wrap gap-2"><button class="b" onclick="downloadBackup()">${ico('download')} Download backup</button>${role() == 'owner' ? `<label class="b2 cursor-pointer">Restore file<input type="file" accept=".json,application/json" hidden onchange="restore(this)"></label><button class="b2 text-red-500" onclick="eraseForm()">Erase all data</button>` : ''}</div><p class="text-xs opacity-60 mt-2">Restore accepts POS NEOKEY backups and backups from the old BH POS STUDIO.</p></div>
<div id="cloudbk"></div>
<div class="g max-w-2xl mt-3"><div class="font-semibold mb-2">${ico('lock')} Security</div><div class="flex flex-wrap gap-2"><button class="b2" onclick="pwForm()">Change password</button><button class="b2" onclick="devices()">Signed-in devices</button></div></div>
${isMgr() ? `<div class="g max-w-2xl mt-3 flex items-center gap-4">${markSVG(52)}<div>${wordmark('text-lg')}<div class="nk-tag mt-1">SMART BUSINESS, SIMPLE BILLING</div><div class="text-xs opacity-60 mt-1">Version 2.0</div></div></div>` : ''}`;
};
function afterRender() { if (tab == 'set') cloudBackups(); if (tab == 'dash') legacyBanner(); }
function saveSet() {
  const t = +$('#st').value, v = (k) => $('#' + k).value.trim(); if (!v('sn')) return toast('Business name is required'); if (isNaN(t) || t < 0 || t > 100) return toast('Tax must be 0–100');
  Object.assign(S.set, { name: v('sn'), addr: v('sa'), phone: v('sp'), wa: v('sw'), email: v('se'), web: v('sweb'), tax: t, foot: v('sf'), cur: $('#scur').value, paper: $('#spap').value, tgt: Math.max(0, +v('stgt') || 0) });
  save(); render(); toast('Settings saved');
}
function saveBrand() { const a = $('#sacc').value.trim(); if (a && !hexRgb(a)) return toast('Accent colour must look like #0B7A75', true); Object.assign(S.set, { tpl: $('#stpl').value, acc: a, ftx: ($('#sftx') || {}).value ? $('#sftx').value.trim() : S.set.ftx || '' }); save(); render(); toast('Invoice branding saved'); }
function nameForm() { M(`<h3 class="font-bold text-lg">Business name</h3><p class="text-xs opacity-70">Shown in the header, on receipts and on invoices. You can change it any time.</p>${fld('bn', 'Business name', S.set.name)}${btns('saveName()', 'Save')}`); setTimeout(() => { const i = $('#bn'); i && i.select(); }, 50); }
function saveName() { const n = $('#bn').value.trim(); if (!n) return err('Business name is required'); S.set.name = n; save(); M(); render(); toast('Business name updated'); }
async function setLogo(inp) { const file = inp.files[0]; if (!file) return; try { const b = await createImageBitmap(file), k = Math.min(1, 240 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); S.set.logo = c.toDataURL('image/png'); save(); render(); toast('Logo updated'); } catch { toast('Could not read that image'); } }

/* ---------- backup / restore ---------- */
function localRecords() { const out = []; for (const c of COLS) for (const x of S[c]) out.push({ col: c, id: x.id, data: x }); out.push({ col: 'set', id: 'main', data: { ...S.set, id: 'main' } }); return out; }
const downloadBackup = () => dl('neokey-backup-' + ld(new Date()) + '.json', JSON.stringify({ app: 'POS NEOKEY', v: 2, exported_at: Date.now(), business: S.set.name, records: localRecords() }));
function legacyToRecords(o) { // old BH POS STUDIO format: {p,c,s,e,m,n,set}
  const out = []; for (const c of ['p', 'c', 's', 'e', 'm']) (o[c] || []).forEach((x) => { const d = { ...x }; if (!d.id) d.id = uid(); out.push({ col: c, id: d.id, data: d }); });
  out.push({ col: 'set', id: 'main', data: { ...D0.set, ...(o.set || {}), id: 'main' } }); return out;
}
async function uploadRecords(recs) {
  const uploadId = uid().replace(/[^a-f0-9]/g, '0').padEnd(16, '0').slice(0, 16); let part = [], len = 0, seq = 0;
  const send = async () => { if (!part.length && seq) return; await API.post('/api/sync/import/part', { upload_id: uploadId, seq, records: part }); seq++; part = []; len = 0; };
  for (const r of recs) { const l = JSON.stringify(r).length; if (len + l > 320000 && part.length) await send(); part.push(r); len += l; }
  await send(); return API.post('/api/sync/import/commit', { upload_id: uploadId, parts: seq });
}
async function restore(inp) {
  const file = inp.files[0]; inp.value = ''; if (!file) return; let recs, label;
  try { const o = JSON.parse(await file.text()); if (Array.isArray(o.records)) { recs = o.records; label = 'POS NEOKEY backup'; } else if (Array.isArray(o.p) && Array.isArray(o.s)) { recs = legacyToRecords(o); label = 'BH POS STUDIO backup'; } else throw 0; } catch { return toast('That is not a valid backup file', true); }
  const n = recs.filter((r) => r.col == 'p').length, m = recs.filter((r) => r.col == 's').length;
  M(`<h3 class="font-bold text-lg text-red-500">Restore this backup?</h3><p class="text-sm mt-2">${label}: ${n} products, ${m} invoices. This <b>replaces all current data</b> of this business on every device.</p><div id="me" class="text-red-500 text-sm mt-2"></div><div class="flex gap-2 mt-3"><button class="b flex-1" id="rb1" onclick="doRestore()">Yes, replace my data</button><button class="b2" onclick="M()">Cancel</button></div>`); window._rst = recs;
}
async function doRestore() {
  const b = $('#rb1'); b.disabled = true; b.textContent = 'Restoring…';
  try { await uploadRecords(window._rst); window._rst = null; SYNC.q = []; await pull(true); M(); render(); toast('Backup restored'); } catch (e) { err(e.message); b.disabled = false; b.textContent = 'Yes, replace my data'; }
}
function eraseForm() { M(`<h3 class="font-bold text-lg text-red-500">Erase ALL data?</h3><p class="text-sm mt-2">All products, customers, invoices and expenses of this business will be deleted on every device. Download a backup first. Type <b>ERASE</b> to confirm.</p>${fld('ec', 'Confirmation')}<div id="me" class="text-red-500 text-sm mt-2"></div><div class="flex gap-2 mt-3"><button class="b flex-1 !bg-red-600" onclick="doErase()">Erase everything</button><button class="b2" onclick="M()">Cancel</button></div>`); }
async function doErase() { if ($('#ec').value.trim() != 'ERASE') return err('Type ERASE to confirm'); try { await uploadRecords([{ col: 'set', id: 'main', data: { ...D0.set, name: S.set.name, id: 'main' } }]); SYNC.q = []; await pull(true); M(); render(); toast('All data erased'); } catch (e) { err(e.message); } }

/* ---------- cloud backups (PRO) ---------- */
async function cloudBackups() {
  const el = $('#cloudbk'); if (!el || !isMgr()) return;
  if (!feat('cloudBackup')) { el.innerHTML = `<div class="g max-w-2xl mt-3"><div class="font-semibold">${ico('cloud')} Cloud backup <span class="pill chip-blue">PRO</span></div><p class="text-sm opacity-70 mt-1">Automatic daily cloud backups with one-click restore are included in PRO.</p></div>`; return; }
  try {
    const r = await API.get('/api/backups');
    el.innerHTML = `<div class="g max-w-2xl mt-3"><div class="flex justify-between items-center mb-2"><div class="font-semibold">${ico('cloud')} Cloud backups <span class="pill bg-emerald-500/15 text-emerald-600">Automatic daily</span></div><button class="b" onclick="mkBackup()">Back up now</button></div>${r.backups.length ? r.backups.slice(0, 10).map((b) => `<div class="flex items-center gap-2 py-1.5 text-sm"><div class="flex-1"><b>${new Date(b.created_at).toLocaleString('en-LK')}</b><span class="block text-xs opacity-60">${b.kind == 'auto' ? 'Automatic' : 'Manual'} · ${b.records} records · ${Math.round(b.bytes / 1024)} KB</span></div><button class="b2 !py-1" onclick="dlBackup('${b.id}')">${ico('download')}</button>${role() == 'owner' ? `<button class="b2 !py-1" onclick="rstBackup('${b.id}')">Restore</button>` : ''}<button class="text-red-500 px-1" onclick="delBackup('${b.id}')">${ico('trash')}</button></div>`).join('') : '<p class="text-sm opacity-70">No cloud backups yet. The first automatic backup runs tonight.</p>'}</div>`;
  } catch (e) { el.innerHTML = ''; }
}
async function mkBackup() { try { await flush(); await API.post('/api/backups'); toast('Cloud backup created'); cloudBackups(); } catch (e) { toast(e.message, true); } }
async function dlBackup(id) { try { const j = await API.get(`/api/backups/${id}/download`); dl('neokey-cloud-backup-' + ld(j.exported_at) + '.json', JSON.stringify(j)); } catch (e) { toast(e.message, true); } }
const delBackup = async (id) => { if (!confirm('Delete this cloud backup?')) return; try { await API.del('/api/backups/' + id); cloudBackups(); } catch (e) { toast(e.message, true); } };
function rstBackup(id) { M(`<h3 class="font-bold text-lg text-red-500">Restore this cloud backup?</h3><p class="text-sm mt-2">All current data is replaced by this backup on every device. A safety copy of the current data is saved first.</p><div id="me" class="text-red-500 text-sm mt-2"></div><div class="flex gap-2 mt-3"><button class="b flex-1" onclick="doRstBackup('${id}')">Restore</button><button class="b2" onclick="M()">Cancel</button></div>`); }
async function doRstBackup(id) { try { await flush(); await API.post(`/api/backups/${id}/restore`); SYNC.q = []; await pull(true); M(); render(); toast('Backup restored'); } catch (e) { err(e.message); } }

/* ---------- security ---------- */
function pwForm() { M(`<h3 class="font-bold text-lg">Change password</h3><label class="block text-xs mt-2">Current password<input id="pw0" type="password" class="i mt-1" autocomplete="current-password"></label><label class="block text-xs mt-2">New password<input id="pw1" type="password" class="i mt-1" autocomplete="new-password"></label>${btns('savePw()', 'Change password')}<p class="text-xs opacity-60 mt-2">Other devices will be signed out.</p>`); }
async function savePw() { try { await API.post('/api/auth/password', { current: $('#pw0').value, password: $('#pw1').value }); M(); toast('Password changed'); } catch (e) { err(e.message); } }
async function devices() {
  try { const r = await API.get('/api/auth/sessions'); M(`<h3 class="font-bold text-lg">Signed-in devices</h3><div class="mt-2 space-y-2">${r.sessions.map((s) => `<div class="flex items-center gap-2 text-sm"><div class="flex-1 min-w-0"><b class="block truncate">${esc((s.ua || 'Unknown device').slice(0, 60))}</b><span class="text-xs opacity-60">${esc(s.ip || '')} · last active ${new Date(s.last_seen).toLocaleString('en-LK')}</span></div>${s.sid == r.current ? '<span class="pill bg-emerald-500/15 text-emerald-600">This device</span>' : `<button class="b2 !py-1" onclick="revokeDev('${s.sid}')">Sign out</button>`}</div>`).join('')}</div><button class="b2 w-full mt-3" onclick="M()">Close</button>`); } catch (e) { toast(e.message, true); }
}
async function revokeDev(sid) { try { await API.del('/api/auth/sessions/' + sid); devices(); } catch (e) { toast(e.message, true); } }

/* ---------- migration from BH POS STUDIO (data kept in this browser under the key "bhpos1") ---------- */
function legacyData() { try { const o = JSON.parse(localStorage.getItem('bhpos1')); return o && (o.p?.length || o.s?.length || o.c?.length) ? o : null; } catch { return null; } }
const legacyDone = () => { try { return localStorage.getItem('nk_legacy_done_' + (ME && ME.business ? ME.business.id : '')) == '1'; } catch { return true; } };
function legacyBanner() {
  const el = $('#legacy'); if (!el || !ME || !ME.business || !isMgr() || legacyDone()) return; const o = legacyData(); if (!o) return; if (S.p.length || S.s.length || S.c.length) return;
  el.innerHTML = `<div class="g mb-3 !border-blue-500/60"><div class="font-bold">${ico('sync')} We found your BH POS STUDIO data on this device</div><p class="text-sm opacity-80 mt-1">${(o.p || []).length} products · ${(o.c || []).length} customers · ${(o.s || []).length} invoices · ${(o.e || []).length} expenses. Import it into POS NEOKEY to keep working with your data in the cloud. Your original data stays untouched on this device.</p><div class="flex gap-2 mt-3"><button class="b" onclick="importLegacy()">Import my data now</button><button class="b2" onclick="dismissLegacy()">Not now</button></div></div>`;
}
const dismissLegacy = () => { try { localStorage.setItem('nk_legacy_done_' + ME.business.id, '1'); } catch {} $('#legacy').innerHTML = ''; };
async function importLegacy() {
  const o = legacyData(); if (!o) return; $('#legacy').innerHTML = '<div class="g mb-3 text-sm">Importing… please keep this page open.</div>';
  try {
    const recs = legacyToRecords(o), name = recs.find((r) => r.col == 'set').data; if (!name.name || name.name == 'My Business') name.name = ME.business.name;
    await uploadRecords(recs); SYNC.q = []; await pull(true);
    const n = Math.max(+o.n || 0, ...(o.s || []).map((x) => parseInt(String(x.no).replace(/\D/g, ''), 10) || 0)); if (n > 0) await API.post('/api/numbers/seed', { name: 'inv', n });
    try { localStorage.setItem('nk_legacy_done_' + ME.business.id, '1'); } catch {} render(); toast('Your data was imported');
  } catch (e) { $('#legacy').innerHTML = ''; toast('Import failed: ' + e.message, true); legacyBanner(); }
}
