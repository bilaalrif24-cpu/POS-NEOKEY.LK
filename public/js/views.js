/* POS NEOKEY business views: dashboard, POS billing, products, inventory, customers, expenses, reports */
'use strict';
const canProd = () => isMgr() || role() == 'accountant';

/* ---------- SVG charts ---------- */
function barChart(days) {
  const W = 560, H = 170, mx = Math.max(1, ...days.map((d) => Math.max(d.a, d.b))), n = days.length, bw = Math.min(16, (W - 20) / n / 2.6), step = (W - 20) / n;
  const grid = [0, 1, 2, 3].map((i) => { const y = 8 + (H - 8) * (i / 3); return `<line x1="10" x2="${W}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".1"/>`; }).join('');
  const bars = days.map((d, i) => { const x = 10 + step * i + step / 2, h1 = (d.a / mx) * (H - 8), h2 = (Math.max(d.b, 0) / mx) * (H - 8); return `<g><title>${esc(d.t || d.l)}: ${f(d.a)} sales / ${f(d.b)} profit</title><rect x="${x - bw - 1}" y="${H - h1}" width="${bw}" height="${Math.max(h1, 0)}" rx="3" fill="#2F7BFF"/><rect x="${x + 1}" y="${H - h2}" width="${bw}" height="${Math.max(h2, 0)}" rx="3" fill="#22D3EE"/><text x="${x}" y="${H + 14}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">${esc(d.l)}</text></g>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H + 20}" class="w-full h-auto" role="img" aria-label="Sales and profit chart">${grid}${bars}</svg><div class="flex gap-4 text-xs opacity-70 mt-1"><span><i class="inline-block w-2.5 h-2.5 rounded-sm bg-[#2F7BFF] mr-1"></i>Net sales</span><span><i class="inline-block w-2.5 h-2.5 rounded-sm bg-[#22D3EE] mr-1"></i>Gross profit</span></div>`;
}
function donut(parts) {
  const tot = parts.reduce((a, p) => a + p.v, 0); if (!tot) return '<p class="text-sm opacity-70">No data yet.</p>';
  let a0 = -Math.PI / 2; const R = 52, r = 32, cx = 60, cy = 60;
  const arcs = parts.filter((p) => p.v > 0).map((p) => { const a1 = a0 + (p.v / tot) * Math.PI * 2 - 0.0001, big = a1 - a0 > Math.PI ? 1 : 0, P = (rad, ang) => `${cx + rad * Math.cos(ang)} ${cy + rad * Math.sin(ang)}`; const d = `M${P(R, a0)} A${R} ${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z`; a0 = a1 + 0.0001; return `<path d="${d}" fill="${p.c}"><title>${esc(p.l)}: ${f(p.v)}</title></path>`; }).join('');
  return `<div class="flex items-center gap-4"><svg viewBox="0 0 120 120" class="w-28 h-28 shrink-0">${arcs}</svg><div class="text-sm space-y-1">${parts.filter((p) => p.v > 0).map((p) => `<div class="flex items-center gap-2"><i class="inline-block w-2.5 h-2.5 rounded-sm" style="background:${p.c}"></i>${esc(p.l)} <b>${Math.round((p.v / tot) * 100)}%</b></div>`).join('')}</div></div>`;
}
const hbars = (rows) => { const mx = Math.max(1, ...rows.map((r) => r.v)); return rows.map((r) => `<div class="mb-2"><div class="flex justify-between text-sm"><span class="truncate pr-2">${esc(r.l)}</span><b>${f(r.v)}</b></div><div class="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style="width:${(r.v / mx) * 100}%"></div></div></div>`).join('') || '<p class="text-sm opacity-70">No sales yet.</p>'; };

/* ---------- helpers used by reports/dashboard ---------- */
const liveSales = () => S.s.filter((x) => !x.void);
const retNet = (arr) => r2(arr.reduce((a, x) => a + (x.net || 0), 0)), retCost = (arr) => r2(arr.reduce((a, x) => a + (x.cost || 0), 0));
const gross = (ss, rr = []) => r2(ss.reduce((a, x) => a + x.net - x.cost, 0) - (retNet(rr) - retCost(rr)));

V.dash = () => {
  const t = ld(new Date()), live = liveSales(), ts = live.filter((x) => ld(x.t) == t), pr = (a) => r2(a.reduce((s, x) => s + x.net - x.cost, 0));
  const low = S.p.filter((p) => p.st <= p.low).length, mo = t.slice(0, 7), ms = live.filter((x) => ld(x.t).startsWith(mo));
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = ld(d), a = live.filter((x) => ld(x.t) == k); return { l: d.getDate(), t: k, a: a.reduce((s, x) => s + x.net, 0), b: pr(a) }; });
  const pay = { cash: 0, card: 0, bank: 0, credit: 0 }; ms.forEach((s) => { pay[s.m] = (pay[s.m] || 0) + s.total; });
  const tp = {}; ms.forEach((s) => s.items.forEach((i) => { tp[i.name] = (tp[i.name] || 0) + i.q * i.price; }));
  const top = Object.entries(tp).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l, v]) => ({ l, v }));
  const outst = r2(S.c.reduce((s, c) => s + Math.max(c.bal || 0, 0), 0)), tgt = +S.set.tgt || 0, msales = ms.reduce((s, x) => s + x.net, 0);
  const exp = S.p.filter((p) => p.exp), today = ld(new Date()), in30 = ld(new Date(Date.now() + 30 * DAY));
  const expired = exp.filter((p) => p.st > 0 && p.exp < today), soon = exp.filter((p) => p.st > 0 && p.exp >= today && p.exp <= in30), oos = S.p.filter((p) => p.st <= 0);
  const alerts = [low && `<span class="pill bg-amber-500/15 text-amber-600">${ico('warn')} ${low} low stock</span>`, oos.length && `<span class="pill bg-red-500/15 text-red-500">${ico('warn')} ${oos.length} out of stock</span>`, expired.length && `<span class="pill bg-red-500/15 text-red-500">${ico('warn')} ${expired.length} expired</span>`, soon.length && `<span class="pill bg-amber-500/15 text-amber-600">${ico('bell')} ${soon.length} expiring in 30 days</span>`, outst > 0 && `<span class="pill bg-sky-500/15 text-sky-500">${ico('cust')} ${f(outst)} outstanding</span>`].filter(Boolean);
  return `${alerts.length ? `<div class="flex flex-wrap gap-2 mb-3">${alerts.join('')}</div>` : ''}<div id="legacy"></div>
<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">${stat('Today’s sales', f(ts.reduce((s, x) => s + x.total, 0)))}${stat('Today’s profit', f(pr(ts)), 'text-emerald-600')}${stat('Monthly sales', f(ms.reduce((s, x) => s + x.total, 0)))}${stat('Total sales', f(live.reduce((s, x) => s + x.total, 0)))}${stat('Total profit', f(pr(live)), 'text-emerald-600')}${stat('Total expenses', f(S.e.reduce((s, x) => s + x.a, 0)))}${stat('Outstanding payments', f(outst), outst ? 'text-amber-600' : '')}${stat('Low-stock products', low, low ? 'text-amber-600' : '')}${stat('Customers', S.c.length)}${stat('Products', S.p.length)}${stat('Sales today', ts.length)}${stat('Stock value (cost)', f(S.p.reduce((s, p) => s + p.st * p.buy, 0)))}</div>
${tgt ? `<div class="g mt-3"><div class="flex justify-between text-sm mb-1"><b class="inline-flex items-center gap-1.5">${ico('target')} Monthly sales target</b><span>${f(msales)} / ${f(tgt)} · ${Math.min(999, Math.round((msales / tgt) * 100))}%</span></div><div class="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style="width:${Math.min(100, (msales / tgt) * 100)}%"></div></div></div>` : ''}
<div class="grid lg:grid-cols-3 gap-3 mt-3"><div class="g lg:col-span-2"><div class="font-semibold mb-2">Sales & profit analytics — last 7 days</div>${barChart(days)}</div><div class="g"><div class="font-semibold mb-2">Payment methods (this month)</div>${donut([{ l: 'Cash', v: pay.cash, c: '#2F7BFF' }, { l: 'Card', v: pay.card, c: '#22D3EE' }, { l: 'Bank transfer', v: pay.bank, c: '#7C5CFF' }, { l: 'Credit', v: pay.credit, c: '#F59E0B' }])}</div></div>
<div class="grid lg:grid-cols-2 gap-3 mt-3"><div class="g"><div class="font-semibold mb-2">Top products (this month)</div>${hbars(top)}</div><div class="g"><div class="font-semibold mb-2">Recent transactions</div>${S.s.length ? S.s.slice(-6).reverse().map((s) => `<button class="w-full flex justify-between py-2 text-sm text-left" onclick="inv('${s.id}')"><span>${esc(s.no)} ${s.void ? '<span class="pill bg-red-500/15 text-red-500">VOID</span>' : ''}<span class="block text-xs opacity-60">${new Date(s.t).toLocaleString('en-LK')}</span></span><b class="${s.void ? 'line-through opacity-50' : ''}">${f(s.total)}</b></button>`).join('') : '<p class="text-sm opacity-70">No sales yet. Open POS Billing to make your first sale.</p>'}</div></div>`;
};

/* ---------- POS billing (billing calculation unchanged) ---------- */
V.pos = () => `<div class="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_24rem] gap-4"><section class="min-w-0"><div class="flex gap-2"><input id="q" class="i" placeholder="Search products, or scan a barcode and press Enter" oninput="grid()" onkeydown="if(event.key=='Enter')scan(this)" autofocus><button class="b2" onclick="camScan()" title="Scan with camera">${ico('search')}</button></div><div id="grid" class="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3"></div></section>
<section class="g space-y-2 h-fit min-w-0"><div class="font-semibold">Cart</div><div id="lines"></div>
<div class="flex gap-2"><select id="dt" class="i !w-auto" onchange="drawTot()"><option value="a">Discount ${esc(S.set.cur || 'LKR')}</option><option value="p">Discount %</option></select><input id="dv" class="i" type="number" step="any" placeholder="0" oninput="drawTot()"></div>${typeof posExtras == 'function' ? posExtras() : ''}<div id="tot"></div>
<select id="pm" class="i" onchange="$('#pd').value='';drawTot()"><option value="cash">Cash</option><option value="card">Card</option><option value="bank">Bank transfer</option><option value="credit">Credit</option></select>
<input id="pd" class="i" type="number" step="any" placeholder="Amount received (blank = full)" oninput="drawTot()">
<div class="flex gap-2"><select id="cu" class="i" onchange="selC=this.value;drawTot()"><option value="">Walk-in customer</option>${S.c.map((c) => `<option value="${c.id}" ${c.id == selC ? 'selected' : ''}>${esc(c.name)}${c.phone ? ' · ' + esc(c.phone) : ''}</option>`).join('')}</select><button class="b2" onclick="custForm('',1)" aria-label="Add customer">${ico('plus')}</button></div>
<button class="b w-full !py-3 text-base" id="chg" onclick="charge()">${T_('CHARGE')}</button></section></div>`;
function grid() {
  const q = ($('#q')?.value || '').trim().toLowerCase(), l = S.p.filter((p) => !q || p.name.toLowerCase().includes(q) || (p.bc || '').toLowerCase() == q || (p.cat || '').toLowerCase().includes(q)).slice(0, 60);
  $('#grid').innerHTML = l.length ? l.map((p) => `<button class="g !p-3 text-left disabled:opacity-50" ${p.st <= 0 ? 'disabled' : ''} onclick="add('${p.id}')"><div class="text-sm font-semibold line-clamp-2">${esc(p.name)}</div><div class="text-sm text-royal">${f(unitPrice(p))}</div><div class="text-xs opacity-60">${p.st <= 0 ? 'Out of stock' : 'Stock ' + p.st}</div></button>`).join('') : `<div class="col-span-full text-sm opacity-70 text-center py-6">${S.p.length ? 'No matching products.' : 'No products yet — add some in Products.'}</div>`;
}
const unitPrice = (p) => ((typeof priceMode !== 'undefined' && priceMode == 'wh' && p.wh > 0) ? p.wh : p.sell);
function scan(i) { const v = i.value.trim(), p = S.p.find((x) => x.bc && x.bc == v); if (p) { add(p.id); i.value = ''; grid(); } else if (v) toast('No product with that barcode'); }
async function camScan() {
  if (!('BarcodeDetector' in window)) return toast('Camera scanning is not supported in this browser — use a USB/Bluetooth barcode scanner or type the code.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), v = document.createElement('video'); v.srcObject = stream; v.setAttribute('playsinline', ''); await v.play();
    M(`<h3 class="font-bold text-lg mb-2">Scan barcode</h3><div id="cv" class="rounded-xl overflow-hidden"></div><button class="b2 w-full mt-3" onclick="camStop()">Close</button>`); $('#cv').appendChild(v); v.className = 'w-full'; window._cam = { stream, on: 1 };
    const det = new BarcodeDetector(); const loop = async () => { if (!window._cam || !window._cam.on) return; try { const r = await det.detect(v); if (r.length) { const p = S.p.find((x) => x.bc && x.bc == r[0].rawValue); if (p) { add(p.id); toast('Added ' + p.name); } else toast('Unknown barcode ' + r[0].rawValue, true); camStop(); return; } } catch {} setTimeout(loop, 250); }; loop();
  } catch { toast('Camera not available or permission denied', true); }
}
function camStop() { if (window._cam) { window._cam.on = 0; window._cam.stream.getTracks().forEach((t) => t.stop()); window._cam = null; } M(); }
function add(pid) { const p = S.p.find((x) => x.id == pid), l = cart.find((x) => x.pid == pid); if ((l ? l.q : 0) + 1 > p.st) return toast('Only ' + p.st + ' in stock'); l ? l.q++ : cart.push({ pid, name: p.name, price: unitPrice(p), cost: p.buy, q: 1 }); drawCart(); }
function qty(i, d) { const l = cart[i], p = S.p.find((x) => x.id == l.pid), n = l.q + d; if (n <= 0) cart.splice(i, 1); else if (n > p.st) return toast('Only ' + p.st + ' in stock'); else l.q = n; drawCart(); }
function drawCart() { $('#lines').innerHTML = cart.length ? cart.map((l, i) => `<div class="flex items-center gap-2 py-1"><div class="flex-1 min-w-0"><div class="text-sm truncate">${esc(l.name)}</div><div class="text-xs opacity-60">${f(l.price)}</div></div><button class="b2 !px-2 !py-0.5" onclick="qty(${i},-1)" aria-label="Less">−</button><b class="w-6 text-center text-sm">${l.q}</b><button class="b2 !px-2 !py-0.5" onclick="qty(${i},1)" aria-label="More">＋</button><div class="w-24 text-right text-sm font-semibold">${f(l.q * l.price)}</div></div>`).join('') : '<p class="text-sm opacity-70 text-center py-3">Cart is empty. Tap a product or scan a barcode.</p>'; drawTot(); }
function T() { // billing calculation: identical to the original system (extra discounts only apply when coupons/loyalty are used)
  const sub = r2(cart.reduce((a, l) => a + l.q * l.price, 0)), dv = +$('#dv').value || 0, ex = typeof extraDisc == 'function' ? extraDisc(sub) : 0;
  const dis = r2(Math.min(Math.max($('#dt').value == 'p' ? (sub * dv) / 100 : dv, 0) + ex, sub)), tx = r2(((sub - dis) * S.set.tax) / 100), tot = r2(sub - dis + tx), pv = $('#pd').value, pd = pv === '' ? ($('#pm').value == 'credit' ? 0 : tot) : +pv || 0, paid = Math.min(pd, tot);
  return { sub, dis, tx, tot, paid, chg: r2(Math.max(pd - tot, 0)), bal: r2(tot - paid) };
}
function drawTot() { const t = T(); $('#tot').innerHTML = `<div class="border-t border-black/10 dark:border-white/10 pt-2 text-sm space-y-1"><div class="flex justify-between"><span>Subtotal</span><span>${f(t.sub)}</span></div>${t.dis ? `<div class="flex justify-between"><span>Discount</span><span>-${f(t.dis)}</span></div>` : ''}${t.tx ? `<div class="flex justify-between"><span>Tax (${S.set.tax}%)</span><span>${f(t.tx)}</span></div>` : ''}<div class="flex justify-between text-lg font-bold"><span>Total</span><span>${f(t.tot)}</span></div>${t.chg ? `<div class="flex justify-between text-emerald-600 font-semibold"><span>Change</span><span>${f(t.chg)}</span></div>` : ''}${t.bal && cart.length ? `<div class="flex justify-between text-amber-600 font-semibold"><span>On credit</span><span>${f(t.bal)}</span></div>` : ''}</div>`; }
let charging = false;
async function charge() {
  if (charging) return; if (!cart.length) return toast('Cart is empty');
  const t = T(), cu = $('#cu').value, pm = $('#pm').value; if (t.bal > 0.004 && !cu) return toast('Select a customer for credit or part-payment');
  charging = true; const btn = $('#chg'); if (btn) btn.disabled = true;
  try {
    const no = await nextNo('inv');
    const s = { id: uid(), no, t: new Date().toISOString(), cid: cu, items: cart.map((l) => ({ ...l })), sub: t.sub, disc: t.dis, tax: t.tx, total: t.tot, paid: t.paid, bal: t.bal, m: pm, net: r2(t.sub - t.dis), cost: r2(cart.reduce((a, l) => a + l.q * l.cost, 0)), by: ME.user.name };
    if (typeof saleExtras == 'function') saleExtras(s, t);
    cart.forEach((l) => { const p = S.p.find((x) => x.id == l.pid); p.st = r2(p.st - l.q); S.m.push(mv(p, 'sale', -l.q, s.no)); });
    if (cu && t.bal > 0) { const c = S.c.find((x) => x.id == cu); c.bal = r2(c.bal + t.bal); }
    S.s.push(s); cart = []; selC = ''; if (typeof afterSale == 'function') afterSale(s); save(); render(); inv(s.id);
  } catch (e) { toast(e.status == 402 ? 'Your subscription has expired' : e.message, true); }
  finally { charging = false; }
}

/* ---------- products ---------- */
V.prod = () => `<div class="flex flex-wrap gap-2 mb-3">${canProd() ? `<button class="b" onclick="prodForm('')">${ico('plus')} Add product</button>` : ''}<button class="b2" onclick="expProd()">${ico('download')} Export CSV</button>${canProd() ? `<label class="b2 cursor-pointer">Import CSV<input type="file" accept=".csv,text/csv" hidden onchange="impProd(this)"></label>` : ''}${typeof marginCalc == 'function' ? `<button class="b2" onclick="marginCalc()">${ico('calc')} Margin calculator</button>` : ''}</div>
${canProd() ? '<p class="text-xs opacity-60 mb-3">CSV columns: name, barcode, category, buy, sell, stock, low (optional: wholesale, expiry)</p>' : ''}${S.p.length ? S.p.map((p) => `<div class="g flex items-center gap-2 mb-2 !p-3"><div class="flex-1 min-w-0"><div class="font-semibold truncate">${esc(p.name)}</div><div class="text-xs opacity-60 truncate">${[p.cat, p.bc].filter(Boolean).map(esc).join(' · ') || '—'}${p.exp ? ` · exp ${esc(p.exp)}` : ''}</div></div><div class="text-right text-sm"><b>${f(p.sell)}</b>${p.buy > 0 ? `<div class="text-[10px] opacity-50">margin ${Math.round(((p.sell - p.buy) / (p.sell || 1)) * 100)}%</div>` : ''}<div class="text-xs ${p.st <= p.low ? 'text-amber-600' : 'opacity-60'}">Stock ${p.st}</div></div>${canProd() ? `<button class="px-2" onclick="prodForm('${p.id}')" aria-label="Edit">${ico('edit')}</button>` : ''}${isMgr() ? delBtn('p' + p.id, `S.p=S.p.filter(x=>x.id!='${p.id}')`) : ''}</div>`).join('') : empty('No products yet. Add one or import a CSV.')}`;
const catOptions = () => `<datalist id="catl">${[...new Set([...S.p.map((p) => p.cat), ...S.cat.filter((c) => c.type == 'product').map((c) => c.name)].filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`;
function prodForm(pid) {
  const p = S.p.find((x) => x.id == pid) || {};
  M(`<h3 class="font-bold text-lg">${pid ? 'Edit' : 'Add'} product</h3>${fld('pn', 'Name *', p.name)}${fld('pb', 'Barcode', p.bc)}<label class="block text-xs mt-2">Category<input id="pc" list="catl" class="i mt-1" value="${esc(p.cat || '')}"></label>${catOptions()}<div class="grid grid-cols-2 gap-2">${fld('pbuy', 'Purchase price', p.buy ?? 0, 'number')}${fld('psell', 'Retail (selling) price', p.sell ?? 0, 'number')}${fld('pwh', 'Wholesale price', p.wh ?? 0, 'number')}${fld('plow', 'Low-stock level', p.low ?? 5, 'number')}${pid ? '' : fld('pst', 'Opening stock', 0, 'number')}${fld('pex', 'Expiry date (optional)', p.exp || '', 'date')}</div>${btns(`saveProd('${pid}')`, 'Save')}`);
}
function saveProd(pid) {
  const v = (k) => $('#' + k).value.trim(), n = (k) => +v(k) || 0; if (!v('pn')) return err('Name is required'); const bc = v('pb'); if (bc && S.p.some((x) => x.bc == bc && x.id != pid)) return err('That barcode is already used');
  let p = S.p.find((x) => x.id == pid), isNew = !p; if (isNew) { p = { id: uid(), st: 0 }; S.p.push(p); }
  Object.assign(p, { name: v('pn'), bc, cat: v('pc'), buy: n('pbuy'), sell: n('psell'), wh: n('pwh'), low: n('plow'), exp: v('pex') });
  if (isNew && n('pst') > 0) { p.st = n('pst'); S.m.push(mv(p, 'in', p.st, 'Opening stock')); }
  save(); M(); render();
}

/* ---------- inventory ---------- */
V.inv = () => {
  const ps = [...S.p].sort((a, b) => (a.st <= a.low ? 0 : 1) - (b.st <= b.low ? 0 : 1) || a.name.localeCompare(b.name)), can = canProd();
  return `<div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">${stat('Stock value at cost', f(S.p.reduce((s, p) => s + p.st * p.buy, 0)))}${stat('Stock value at retail', f(S.p.reduce((s, p) => s + p.st * p.sell, 0)))}${stat('Low stock', S.p.filter((p) => p.st > 0 && p.st <= p.low).length, 'text-amber-600')}${stat('Out of stock', S.p.filter((p) => p.st <= 0).length, 'text-red-500')}</div>
${ps.length ? ps.map((p) => `<div class="g flex flex-wrap items-center gap-2 mb-2 !p-3"><div class="flex-1 min-w-[8rem]"><div class="font-semibold truncate">${esc(p.name)}</div><div class="text-xs ${p.st <= p.low ? 'text-amber-600' : 'opacity-60'}">${p.st <= 0 ? '⚠ Out of stock' : p.st <= p.low ? '⚠ Low stock' : ''} Stock ${p.st} · alert at ${p.low}${p.exp ? ' · exp ' + esc(p.exp) : ''}</div></div>${can ? `<button class="b2" onclick="stockForm('${p.id}','in')">${ico('plus')} Purchase</button><button class="b2" onclick="stockForm('${p.id}','out')">Out</button><button class="b2" onclick="stockForm('${p.id}','adj')">Count</button>` : ''}</div>`).join('') : empty('Add products first.')}
<div class="g mt-4"><div class="font-semibold mb-2">Inventory history</div>${S.m.length ? [...S.m].slice(-25).reverse().map((m) => `<div class="flex justify-between text-sm py-1"><span>${esc(m.name)}<span class="block text-xs opacity-60">${esc(m.k)} · ${esc(m.note)} · ${new Date(m.t).toLocaleDateString('en-LK')}</span></span><b class="${m.q < 0 ? 'text-red-500' : 'text-emerald-600'}">${m.q > 0 ? '+' : ''}${m.q}</b></div>`).join('') : '<p class="text-sm opacity-70">No movements yet.</p>'}</div>`;
};
function stockForm(pid, k) {
  const p = S.p.find((x) => x.id == pid);
  M(`<h3 class="font-bold text-lg">${{ in: 'Purchase / stock in', out: 'Stock out', adj: 'Stock count' }[k]} — ${esc(p.name)}</h3><p class="text-sm opacity-70">In stock: ${p.st}</p>${fld('sq', k == 'adj' ? 'Counted quantity' : 'Quantity', k == 'adj' ? p.st : '', 'number')}${k == 'in' ? fld('sc', 'Unit cost (updates buy price)', p.buy, 'number') + fld('ss', 'Supplier / reference') : fld('ss', 'Reason')}${btns(`saveStock('${pid}','${k}')`, 'Save')}`);
}
function saveStock(pid, k) {
  const p = S.p.find((x) => x.id == pid), q = +$('#sq').value; if (isNaN(q) || q < 0 || (k != 'adj' && q <= 0)) return err('Enter a valid quantity');
  const d = k == 'in' ? q : k == 'out' ? -q : r2(q - p.st); if (!d) return err('No change to record'); if (p.st + d < 0) return err('Not enough stock');
  p.st = r2(p.st + d); if (k == 'in' && $('#sc').value !== '') p.buy = +$('#sc').value || p.buy; S.m.push(mv(p, k == 'in' ? 'purchase' : k, d, $('#ss').value || '')); save(); M(); render();
}

/* ---------- customers ---------- */
V.cust = () => `<div class="g mb-3 flex justify-between items-center gap-2"><div><div class="text-xs opacity-60">Total outstanding</div><div class="text-xl font-bold text-amber-600">${f(S.c.reduce((s, c) => s + Math.max(c.bal, 0), 0))}</div></div><button class="b" onclick="custForm('')">${ico('plus')} Add customer</button></div>
${S.c.length ? S.c.map((c) => { const n = S.s.filter((s) => s.cid == c.id && !s.void); return `<div class="g flex flex-wrap items-center gap-2 mb-2 !p-3"><div class="flex-1 min-w-[9rem]"><div class="font-semibold truncate">${esc(c.name)}</div><div class="text-xs opacity-60">${esc(c.phone || 'No phone')} · ${n.length} purchases · ${f(n.reduce((s, x) => s + x.total, 0))}${c.pts ? ` · ${c.pts} pts` : ''}</div></div><b class="${c.bal > 0 ? 'text-amber-600' : 'opacity-60'}">${f(c.bal)}</b>${c.bal > 0 ? `<button class="b2" onclick="payForm('${c.id}')">Receive</button>` : ''}${typeof custExtras == 'function' ? custExtras(c) : ''}<button class="px-1" onclick="custForm('${c.id}')" aria-label="Edit">${ico('edit')}</button>${isMgr() ? delBtn('c' + c.id, `S.c=S.c.filter(x=>x.id!='${c.id}')`) : ''}</div>`; }).join('') : empty('No customers yet.')}`;
function custForm(cid, fromPos) { const c = S.c.find((x) => x.id == cid) || {}; M(`<h3 class="font-bold text-lg">${cid ? 'Edit' : 'Add'} customer</h3>${fld('cn', 'Name *', c.name)}${fld('cp', 'Phone (for WhatsApp)', c.phone)}${fld('cad', 'Address', c.addr)}${btns(`saveCust('${cid}',${fromPos ? 1 : 0})`, 'Save')}`); }
function saveCust(cid, fp) { const n = $('#cn').value.trim(); if (!n) return err('Name is required'); let c = S.c.find((x) => x.id == cid); if (!c) { c = { id: uid(), bal: 0 }; S.c.push(c); } c.name = n; c.phone = $('#cp').value.trim(); c.addr = $('#cad').value.trim(); if (fp) selC = c.id; save(); M(); render(); }
function payForm(cid) { const c = S.c.find((x) => x.id == cid); M(`<h3 class="font-bold text-lg">Receive payment — ${esc(c.name)}</h3><p class="text-sm opacity-70">Owes ${f(c.bal)}</p>${fld('pa', 'Amount', c.bal, 'number')}${sel('pmth', 'Received by', [['cash', 'Cash'], ['card', 'Card'], ['bank', 'Bank transfer']])}${btns(`savePay('${cid}')`, 'Record payment')}`); }
function savePay(cid) { const c = S.c.find((x) => x.id == cid), a = +$('#pa').value; if (!(a > 0)) return err('Enter an amount'); if (a > c.bal) return err('That is more than the balance'); c.bal = r2(c.bal - a); S.lt.push({ id: uid(), t: new Date().toISOString(), cid, k: 'payment', a, m: $('#pmth').value, by: ME.user.name }); save(); M(); render(); toast('Payment recorded'); }

/* ---------- expenses ---------- */
V.exp = () => {
  const mo = ld(new Date()).slice(0, 7), list = [...S.e].sort((a, b) => b.d.localeCompare(a.d)), cats = [...new Set([...S.e.map((e) => e.cat), ...S.cat.filter((c) => c.type == 'expense').map((c) => c.name)])].filter(Boolean);
  const bycat = {}; S.e.filter((e) => e.d.startsWith(mo)).forEach((e) => { bycat[e.cat] = (bycat[e.cat] || 0) + e.a; });
  return `<div class="g mb-3"><div class="grid grid-cols-2 gap-2"><input id="ec" list="ecl" class="i" placeholder="Category (rent, salaries…)"><datalist id="ecl">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist><input id="ea" class="i" type="number" step="any" placeholder="Amount ${esc(S.set.cur || 'LKR')}"><input id="ed" class="i" placeholder="Description"><input id="edt" class="i" type="date" value="${ld(new Date())}"></div><button class="b mt-2" onclick="addExp()">${ico('plus')} Add expense</button></div>
<div class="grid grid-cols-2 gap-3 mb-3">${stat('This month', f(S.e.filter((e) => e.d.startsWith(mo)).reduce((s, e) => s + e.a, 0)))}${stat('Daily average (month)', f(S.e.filter((e) => e.d.startsWith(mo)).reduce((s, e) => s + e.a, 0) / Math.max(1, new Date().getDate())))}</div>
${Object.keys(bycat).length ? `<div class="g mb-3"><div class="font-semibold mb-2">This month by category</div>${hbars(Object.entries(bycat).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })))}</div>` : ''}
${list.length ? list.slice(0, 80).map((e) => `<div class="g flex items-center gap-2 mb-2 !p-3"><div class="flex-1 min-w-0"><div class="font-semibold">${esc(e.cat)}</div><div class="text-xs opacity-60">${e.d}${e.desc ? ' · ' + esc(e.desc) : ''}</div></div><b>${f(e.a)}</b>${isMgr() ? delBtn('e' + e.id, `S.e=S.e.filter(x=>x.id!='${e.id}')`) : ''}</div>`).join('') : empty('No expenses recorded.')}`;
};
function addExp() { const a = +$('#ea').value, cat = $('#ec').value.trim(); if (!cat || !(a > 0)) return toast('Enter a category and an amount'); S.e.push({ id: uid(), cat, desc: $('#ed').value.trim(), a: r2(a), d: $('#edt').value || ld(new Date()), by: ME.user.name }); save(); render(); }

/* ---------- reports ---------- */
V.rep = () => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - (+rg - 1)); const t0 = rg == 'all' ? 0 : +d0, ss = liveSales().filter((x) => +new Date(x.t) >= t0), ee = S.e.filter((e) => rg == 'all' || e.d >= ld(d0)), rr = S.sr.filter((x) => +new Date(x.t) >= t0);
  const net = r2(ss.reduce((s, x) => s + x.net, 0) - retNet(rr)), cogs = r2(ss.reduce((s, x) => s + x.cost, 0) - retCost(rr)), ex = r2(ee.reduce((s, e) => s + e.a, 0)), tp = {};
  ss.forEach((s) => s.items.forEach((i) => { const o = tp[i.name] || (tp[i.name] = { q: 0, r: 0, c: 0 }); o.q += i.q; o.r += i.q * i.price; o.c += i.q * i.cost; }));
  return `<div class="flex flex-wrap gap-2 mb-3">${[['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All time']].map(([k, l]) => `<button class="${rg == k ? 'b' : 'b2'}" onclick="rg='${k}';render()">${l}</button>`).join('')}<button class="b2 ml-auto" onclick="expSales()">${ico('download')} Export sales CSV</button></div>
<div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">${stat('Invoices', ss.length)}${stat('Sales (net of discount)', f(net))}${stat('Gross profit', f(net - cogs), 'text-emerald-600')}${stat('Net profit (after expenses)', f(net - cogs - ex), net - cogs - ex < 0 ? 'text-red-500' : 'text-emerald-600')}</div>
<div class="g mb-3"><div class="font-semibold mb-2">Profit & loss</div>${[['Sales (before tax)', net], ['Cost of goods sold', -cogs], ['Gross profit', net - cogs], ['Expenses', -ex], ['NET PROFIT', net - cogs - ex]].map(([l, v]) => `<div class="flex justify-between text-sm py-1"><span>${l}</span><b>${f(v)}</b></div>`).join('')}</div>
<div class="g mb-3"><div class="font-semibold mb-2">Product performance</div>${Object.entries(tp).sort((a, b) => b[1].r - a[1].r).slice(0, 15).map(([n, o]) => `<div class="flex justify-between text-sm py-1"><span>${esc(n)} × ${o.q}</span><span>${f(o.r)} <span class="opacity-60">(${f(o.r - o.c)})</span></span></div>`).join('') || '<p class="text-sm opacity-70">No sales in this period.</p>'}</div>
${typeof reportExtras == 'function' ? reportExtras(ss, ee, t0) : ''}
<div class="g"><div class="font-semibold mb-2">Sales</div>${ss.length ? [...ss].reverse().slice(0, 80).map((s) => `<button class="w-full flex justify-between text-sm py-1.5 text-left" onclick="inv('${s.id}')"><span>${esc(s.no)}<span class="block text-xs opacity-60">${new Date(s.t).toLocaleString('en-LK')}</span></span><span>${f(s.total)}${s.bal > 0 ? `<span class="block text-xs text-amber-600">due ${f(s.bal)}</span>` : ''}</span></button>`).join('') : '<p class="text-sm opacity-70">No sales in this period.</p>'}</div>`;
};

/* ---------- import / export ---------- */
function parseCsv(t) { const rows = []; let r = [], c = '', q = 0; t = t.replace(/^\uFEFF/, ''); const end = () => { r.push(c); c = ''; if (r.some((x) => x.trim())) rows.push(r); r = []; }; for (let i = 0; i < t.length; i++) { const h = t[i]; if (q) { if (h == '"') { if (t[i + 1] == '"') { c += '"'; i++; } else q = 0; } else c += h; } else if (h == '"') q = 1; else if (h == ',') { r.push(c); c = ''; } else if (h == '\n' || h == '\r') { if (h == '\r' && t[i + 1] == '\n') i++; end(); } else c += h; } end(); return rows; }
function expProd() { dl('products.csv', csv([['name', 'barcode', 'category', 'buy', 'sell', 'stock', 'low', 'wholesale', 'expiry'], ...S.p.map((p) => [p.name, p.bc || '', p.cat || '', p.buy, p.sell, p.st, p.low, p.wh || 0, p.exp || ''])])); }
async function impProd(inp) {
  const file = inp.files[0]; if (!file) return; const rows = parseCsv(await file.text()), h = (rows.shift() || []).map((x) => x.trim().toLowerCase()), g = (r, k) => (r[h.indexOf(k)] || '').trim(); if (!h.includes('name')) return toast('The CSV needs a “name” column'); let a = 0, u = 0;
  rows.forEach((r) => { const name = g(r, 'name'); if (!name) return; const bc = g(r, 'barcode'); let p = bc && S.p.find((x) => x.bc == bc), isNew = !p; if (isNew) { p = { id: uid(), st: 0 }; S.p.push(p); } Object.assign(p, { name, bc, cat: g(r, 'category'), buy: +g(r, 'buy') || 0, sell: +g(r, 'sell') || 0, wh: +g(r, 'wholesale') || 0, exp: g(r, 'expiry'), low: g(r, 'low') === '' ? 5 : +g(r, 'low') || 0 }); if (isNew) { const st = +g(r, 'stock') || 0; if (st > 0) { p.st = st; S.m.push(mv(p, 'in', st, 'Opening stock')); } a++; } else u++; });
  save(); render(); toast(`Imported ${a} new, ${u} updated`);
}
function expSales() { dl('sales.csv', csv([['invoice', 'date', 'customer', 'total', 'paid', 'balance', 'method', 'status'], ...S.s.map((s) => [s.no, s.t, (S.c.find((c) => c.id == s.cid) || {}).name || 'Walk-in', s.total, s.paid, s.bal, s.m, s.void ? 'CANCELLED' : 'ok'])])); }
